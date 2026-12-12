import jwt from "jsonwebtoken";
import crypto from "crypto";
import { env } from "../config/env.js";

const ms = (str) => {
  const n = parseInt(str, 10);
  const unit = str.replace(/\d/g, "");
  return n * ({ s: 1e3, m: 6e4, h: 36e5, d: 864e5 }[unit] || 1e3);
};

export const refreshTtlMs = ms(env.JWT_REFRESH_EXPIRES);
export const signAccessToken = (user, sid) =>
  jwt.sign(
    { id: String(user._id), role: user.role, sid: String(sid) },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES },
  );
export const signRefreshToken = (user, sid) =>
  jwt.sign(
    { id: String(user._id), sid: String(sid), jti: crypto.randomUUID() },
    env.JWT_REFRESH_SECRET,
    { expiresIn: env.JWT_REFRESH_EXPIRES },
  );

export const hashToken = (t) =>
  crypto.createHash("sha256").update(t).digest("hex");
export const randomToken = () => crypto.randomBytes(32).toString("hex");
export const generateOtp = () => String(crypto.randomInt(100000, 1000000));

const base = () => ({
  httpOnly: true,
  secure: env.isProd || env.COOKIE_SAMESITE === "none",
  sameSite: env.COOKIE_SAMESITE,
});

export const setAuthCookies = (res, access, refresh) => {
  res.cookie("accessToken", access, {
    ...base(),
    maxAge: ms(env.JWT_ACCESS_EXPIRES),
    path: "/",
  });
  res.cookie("refreshToken", refresh, {
    ...base(),
    maxAge: ms(env.JWT_REFRESH_EXPIRES),
    path: "/api/v1/auth",
  });
};
export const clearAuthCookies = (res) => {
  res.clearCookie("accessToken", { ...base(), path: "/" });
  res.clearCookie("refreshToken", { ...base(), path: "/api/v1/auth" });
};
