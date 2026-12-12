import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import User from "../models/User.js";
import Session from "../models/Session.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { parseUA } from "../utils/device.js";
import { emails } from "../utils/email.js";
import {
  clearAuthCookies,
  generateOtp,
  hashToken,
  randomToken,
  refreshTtlMs,
  setAuthCookies,
  signAccessToken,
  signRefreshToken,
} from "../utils/token.js";
import { disconnectSession, disconnectUser } from "../sockets/index.js";

const OTP_TTL = 10 * 60 * 1000;
const OTP_COOLDOWN = 60 * 1000;
const MAX_SESSIONS = 10;
const ROTATION_GRACE_MS = 60 * 1000; // parallel tabs may present the previous refresh token right after a rotation

const publicUser = (id) =>
  User.findById(id).populate("company", "name logoUrl isVerified");

// ---- sessions -----------------------------------------------------------------------------------------
const startSession = async (user, req, res) => {
  const ua = req.get("user-agent") || "";
  const session = await Session.create({
    user: user._id,
    tokenHash: "pending",
    userAgent: ua.slice(0, 300),
    ...parseUA(ua),
    ip: req.ip,
    expiresAt: new Date(Date.now() + refreshTtlMs),
  });
  const refresh = signRefreshToken(user, session._id);
  session.tokenHash = hashToken(refresh);
  await session.save();
  setAuthCookies(res, signAccessToken(user, session._id), refresh);
  User.updateOne({ _id: user._id }, { lastLoginAt: new Date() }).catch(
    () => {},
  );

  // keep the list tidy: drop the oldest sessions beyond the cap
  const extra = await Session.find({ user: user._id })
    .sort({ lastUsedAt: -1 })
    .skip(MAX_SESSIONS)
    .select("_id");
  if (extra.length) {
    await Session.deleteMany({ _id: { $in: extra.map((s) => s._id) } });
    extra.forEach((s) => disconnectSession(s._id));
  }
  return session;
};

const endSessions = async (filter) => {
  const sessions = await Session.find(filter).select("_id");
  if (!sessions.length) return 0;
  await Session.deleteMany({ _id: { $in: sessions.map((s) => s._id) } });
  sessions.forEach((s) => disconnectSession(s._id));
  return sessions.length;
};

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

// ---- signup / verify / login --------------------------------------------------------------------------
export const signup = asyncHandler(async (req, res) => {
  const { fullName, email, password, role } = req.body;
  let user = await User.findOne({ email }).select("+emailOtp");
  if (user?.isVerified)
    throw ApiError.conflict(
      "An account with this email already exists",
      "EMAIL_TAKEN",
    );
  if (user)
    Object.assign(user, { fullName, password, role }); // unverified re-signup: refresh details
  else user = new User({ fullName, email, password, role });
  await startOtp(user);
  res
    .status(201)
    .json({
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
  await startSession(user, req, res);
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
  await startSession(user, req, res);
  res.json({ success: true, data: { user: await publicUser(user._id) } });
});

// ---- refresh (rotation + reuse detection) -------------------------------------------------------------
export const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken;
  if (!token) throw ApiError.unauthorized("No refresh token", "NO_REFRESH");
  const fail = (
    msg = "Session expired, please log in again",
    code = "REFRESH_INVALID",
  ) => {
    clearAuthCookies(res);
    return ApiError.unauthorized(msg, code);
  };

  let payload;
  try {
    payload = jwt.verify(token, env.JWT_REFRESH_SECRET);
  } catch {
    throw fail();
  }
  if (!payload.sid) throw fail();

  const session = await Session.findOne({ _id: payload.sid, user: payload.id });
  if (!session) throw fail("This device was signed out", "SESSION_REVOKED");

  const hashed = hashToken(token);
  const isCurrent = session.tokenHash === hashed;
  const isRecentPrev =
    session.prevTokenHash === hashed &&
    session.rotatedAt &&
    Date.now() - session.rotatedAt.getTime() < ROTATION_GRACE_MS;
  if (!isCurrent && !isRecentPrev) {
    // an old token was replayed: assume theft and end every session
    await endSessions({ user: payload.id });
    throw fail("Session invalid, please log in again", "REFRESH_REUSED");
  }

  const user = await User.findById(payload.id);
  if (!user || user.isBlocked) {
    await session.deleteOne();
    throw fail("Session invalid", "REFRESH_INVALID");
  }

  const next = signRefreshToken(user, session._id);
  Object.assign(session, {
    prevTokenHash: session.tokenHash,
    rotatedAt: new Date(),
    tokenHash: hashToken(next),
    lastUsedAt: new Date(),
    ip: req.ip,
    expiresAt: new Date(Date.now() + refreshTtlMs),
  });
  await session.save();
  setAuthCookies(res, signAccessToken(user, session._id), next);
  res.json({ success: true, data: { user: await publicUser(user._id) } });
});

export const logout = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken;
  if (token) {
    try {
      const { sid, id } = jwt.verify(token, env.JWT_REFRESH_SECRET);
      if (sid) {
        await Session.deleteOne({ _id: sid, user: id });
        disconnectSession(sid);
      }
    } catch {
      /* already invalid */
    }
  }
  clearAuthCookies(res);
  res.json({ success: true, message: "Logged out" });
});

// ---- password flows -----------------------------------------------------------------------------------
export const forgotPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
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
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({
    "passwordReset.tokenHash": hashToken(req.params.token),
    "passwordReset.expiresAt": { $gt: new Date() },
  }).select("+passwordReset");
  if (!user)
    throw ApiError.badRequest(
      "Reset link is invalid or has expired",
      "RESET_INVALID",
    );
  user.password = req.body.password;
  user.passwordReset = undefined;
  await user.save();
  await endSessions({ user: user._id }); // a reset signs out every device
  clearAuthCookies(res);
  res.json({ success: true, message: "Password updated. You can log in now." });
});

export const changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select("+password");
  if (!(await user.comparePassword(req.body.currentPassword)))
    throw ApiError.badRequest(
      "Current password is incorrect",
      "WRONG_PASSWORD",
    );
  user.password = req.body.newPassword;
  await user.save();
  const ended = await endSessions({ user: user._id, _id: { $ne: req.sid } }); // keep this device, sign out the rest
  res.json({
    success: true,
    message: ended
      ? `Password changed. ${ended} other device${ended > 1 ? "s were" : " was"} signed out.`
      : "Password changed",
  });
});

export const me = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { user: await publicUser(req.user._id) } });
});

// ---- device management --------------------------------------------------------------------------------
export const listSessions = asyncHandler(async (req, res) => {
  const sessions = await Session.find({ user: req.user._id })
    .sort({ lastUsedAt: -1 })
    .select("-tokenHash -prevTokenHash -userAgent")
    .lean();
  res.json({
    success: true,
    data: {
      sessions: sessions.map((s) => ({
        ...s,
        current: String(s._id) === String(req.sid),
      })),
    },
  });
});

export const revokeSession = asyncHandler(async (req, res) => {
  const session = await Session.findOneAndDelete({
    _id: req.params.id,
    user: req.user._id,
  });
  if (!session) throw ApiError.notFound("Session not found");
  disconnectSession(session._id);
  const current = String(session._id) === String(req.sid);
  if (current) clearAuthCookies(res);
  res.json({
    success: true,
    message: current ? "Signed out of this device" : "Device signed out",
    data: { current },
  });
});

export const revokeOtherSessions = asyncHandler(async (req, res) => {
  const ended = await endSessions({
    user: req.user._id,
    _id: { $ne: req.sid },
  });
  res.json({
    success: true,
    message: ended
      ? `Signed out of ${ended} other device${ended > 1 ? "s" : ""}`
      : "No other devices were signed in",
    data: { ended },
  });
});

export const logoutAll = asyncHandler(async (req, res) => {
  await endSessions({ user: req.user._id });
  disconnectUser(req.user._id);
  clearAuthCookies(res);
  res.json({ success: true, message: "Logged out of all devices" });
});
