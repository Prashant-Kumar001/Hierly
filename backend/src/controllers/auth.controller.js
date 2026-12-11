import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import User from "../models/User.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { emails } from "../utils/email.js";
import {
  clearAuthCookies,
  generateOtp,
  hashToken,
  randomToken,
  setAuthCookies,
  signAccessToken,
  signRefreshToken,
} from "../utils/token.js";

const OTP_TTL = 10 * 60 * 1000;
const OTP_COOLDOWN = 60 * 1000;

const issueSession = async (user, res) => {
  const access = signAccessToken(user);
  const refresh = signRefreshToken(user);
  await User.updateOne(
    { _id: user._id },
    {
      $push: { refreshTokens: { $each: [hashToken(refresh)], $slice: -5 } },
      $set: { lastLoginAt: new Date() },
    },
  );
  setAuthCookies(res, access, refresh);
};

const publicUser = (id) =>
  User.findById(id).populate("company", "name logoUrl isVerified");

const startOtp = async (user) => {
  const otp = generateOtp();
  user.emailOtp = {
    codeHash: hashToken(otp),
    expiresAt: new Date(Date.now() + OTP_TTL),
    attempts: 0,
    sentAt: new Date(),
  };
  await user.save();
  await emails.otp(user.email, user.fullName, otp);
};

export const signup = asyncHandler(async (req, res) => {
  const { fullName, email, password, role } = req.body;
  let user = await User.findOne({ email }).select("+emailOtp");
  if (user?.isVerified)
    throw ApiError.conflict(
      "An account with this email already exists",
      "EMAIL_TAKEN",
    );
  if (user) {
    Object.assign(user, { fullName, password, role });
  } // unverified re-signup: refresh details
  else user = new User({ fullName, email, password, role });
  await startOtp(user);
  res.status(201).json({
    success: true,
    message: "Account created. Enter the code we emailed you to verify.",
    data: { email },
  });
});

export const verifyEmail = asyncHandler(async (req, res) => {
  const { email, otp } = req.body;
  const user = await User.findOne({ email }).select("+emailOtp");
  const rec = user?.emailOtp;
  if (!user || !rec?.codeHash)
    throw ApiError.badRequest("Invalid or expired code", "OTP_INVALID");
  if (rec.attempts >= 5)
    throw new ApiError(
      429,
      "Too many wrong attempts. Request a new code.",
      "OTP_LOCKED",
    );
  if (rec.expiresAt < new Date())
    throw ApiError.badRequest(
      "Code expired. Request a new one.",
      "OTP_EXPIRED",
    );
  if (rec.codeHash !== hashToken(otp)) {
    user.emailOtp.attempts += 1;
    await user.save();
    throw ApiError.badRequest("Incorrect code", "OTP_INVALID");
  }
  user.isVerified = true;
  user.emailOtp = undefined;
  await user.save();
  await issueSession(user, res);
  res.json({
    success: true,
    message: "Email verified",
    data: { user: await publicUser(user._id) },
  });
});

export const resendOtp = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email }).select(
    "+emailOtp",
  );
  if (user && !user.isVerified) {
    if (
      user.emailOtp?.sentAt &&
      Date.now() - user.emailOtp.sentAt.getTime() < OTP_COOLDOWN
    )
      throw new ApiError(
        429,
        "Please wait a minute before requesting another code",
        "OTP_COOLDOWN",
      );
    await startOtp(user);
  }
  res.json({
    success: true,
    message:
      "If the account exists and is unverified, a new code has been sent.",
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select("+password");
  if (!user || !(await user.comparePassword(password)))
    throw ApiError.unauthorized(
      "Invalid email or password",
      "INVALID_CREDENTIALS",
    );
  if (user.isBlocked)
    throw ApiError.forbidden(
      "Your account has been blocked. Contact support.",
      "ACCOUNT_BLOCKED",
    );
  if (!user.isVerified)
    throw ApiError.forbidden(
      "Please verify your email first",
      "EMAIL_NOT_VERIFIED",
    );
  await issueSession(user, res);
  res.json({ success: true, data: { user: await publicUser(user._id) } });
});

// Refresh-token rotation with reuse detection
export const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken;
  if (!token) throw ApiError.unauthorized("No refresh token", "NO_REFRESH");
  let payload;
  try {
    payload = jwt.verify(token, env.JWT_REFRESH_SECRET);
  } catch {
    clearAuthCookies(res);
    throw ApiError.unauthorized(
      "Session expired, please log in again",
      "REFRESH_INVALID",
    );
  }

  const user = await User.findById(payload.id).select("+refreshTokens");
  if (!user || user.isBlocked) {
    clearAuthCookies(res);
    throw ApiError.unauthorized("Session invalid", "REFRESH_INVALID");
  }

  const hashed = hashToken(token);
  if (!user.refreshTokens.includes(hashed)) {
    // token reuse => assume theft, revoke every session
    user.refreshTokens = [];
    await user.save();
    clearAuthCookies(res);
    throw ApiError.unauthorized(
      "Session invalid, please log in again",
      "REFRESH_REUSED",
    );
  }
  await User.updateOne({ _id: user._id }, { $pull: { refreshTokens: hashed } });
  await issueSession(user, res);
  res.json({ success: true, data: { user: await publicUser(user._id) } });
});

export const logout = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken;
  if (token) {
    try {
      const { id } = jwt.verify(token, env.JWT_REFRESH_SECRET);
      await User.updateOne(
        { _id: id },
        { $pull: { refreshTokens: hashToken(token) } },
      );
    } catch {
      /* ignore */
    }
  }
  clearAuthCookies(res);
  res.json({ success: true, message: "Logged out" });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email });

  if (!user || user.isBlocked) {
    return res.json({
      success: true,
      message:
        "If an account exists for that email, a reset link has been sent.",
      code: "RESET_LINK_SENT",
    });
  }

  if (user && user.isVerified && !user.isBlocked) {
    const token = randomToken();
    user.passwordReset = {
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    };
    await user.save();
    await emails.resetPassword(
      user.email,
      user.fullName,
      `${env.CLIENT_URL}/reset-password/${token}`,
    );
  }
  res.json({
    success: true,
    message: "If an account exists for that email, a reset link has been sent.",
    code: "RESET_LINK_SENT",
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({
    "passwordReset.tokenHash": hashToken(req.params.token),
    "passwordReset.expiresAt": { $gt: new Date() },
  }).select("+passwordReset +refreshTokens");
  if (!user)
    throw ApiError.badRequest(
      "Reset link is invalid or has expired",
      "RESET_INVALID",
    );
  user.password = req.body.password;
  user.passwordReset = undefined;
  user.refreshTokens = [];
  await user.save();
  clearAuthCookies(res);
  res.json({ success: true, message: "Password updated. You can log in now." });
});

export const changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select(
    "+password +refreshTokens",
  );
  if (!(await user.comparePassword(req.body.currentPassword)))
    throw ApiError.badRequest(
      "Current password is incorrect",
      "WRONG_PASSWORD",
    );
  user.password = req.body.newPassword;
  user.refreshTokens = [];
  await user.save();
  await issueSession(user, res); // keep this device logged in, revoke the rest
  res.json({ success: true, message: "Password changed" });
});

export const me = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { user: await publicUser(req.user._id) } });
});

export const logoutAll = asyncHandler(async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $set: { refreshTokens: [] } });
  clearAuthCookies(res);
  res.json({ success: true, message: "Logged out of all devices" });
});
