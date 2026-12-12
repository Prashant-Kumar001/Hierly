import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import User from "../models/User.js";
import Session from "../models/Session.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const extractToken = (req) =>
  req.cookies?.accessToken ||
  (req.headers.authorization?.startsWith("Bearer ")
    ? req.headers.authorization.slice(7)
    : null);

const resolveUser = async (token) => {
  let payload;
  try {
    payload = jwt.verify(token, env.JWT_ACCESS_SECRET);
  } catch (err) {
    if (err.name === "TokenExpiredError")
      throw ApiError.unauthorized("Access token expired", "TOKEN_EXPIRED");
    throw ApiError.unauthorized("Invalid token", "TOKEN_INVALID");
  }
  if (!payload.sid)
    throw ApiError.unauthorized("Please log in again", "SESSION_REVOKED");
  const [user, session] = await Promise.all([
    User.findById(payload.id),
    Session.exists({ _id: payload.sid, user: payload.id }),
  ]);
  if (!user)
    throw ApiError.unauthorized("User no longer exists", "TOKEN_INVALID");
  if (user.isBlocked)
    throw ApiError.forbidden(
      "Your account has been blocked",
      "ACCOUNT_BLOCKED",
    );
  if (!session)
    throw ApiError.unauthorized(
      "This device was signed out",
      "SESSION_REVOKED",
    ); // revoked from another device
  user.sid = payload.sid; // not persisted; lets controllers know which session this request belongs to
  return user;
};

export const protect = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token)
    throw ApiError.unauthorized("Please log in to continue", "NO_TOKEN");
  req.user = await resolveUser(token);
  req.sid = req.user.sid;
  next();
});

// Attaches req.user when a valid token exists, never fails (used by public endpoints)
export const optionalAuth = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (token) {
    try {
      req.user = await resolveUser(token);
    } catch {
      /* treat as guest */
    }
  }
  next();
});
