import { Router } from "express";
import * as c from "../controllers/auth.controller.js";
import { protect } from "../middleware/auth.js";
import { authLimiter, otpLimiter } from "../middleware/rateLimit.js";
import { validate } from "../middleware/validate.js";
import { auth as v, idParam } from "../validators/index.js";

const r = Router();
r.post("/signup", authLimiter, validate({ body: v.signup }), c.signup);
r.post(
  "/verify-email",
  authLimiter,
  validate({ body: v.verifyEmail }),
  c.verifyEmail,
);
r.post("/resend-otp", otpLimiter, validate({ body: v.email }), c.resendOtp);
r.post("/login", authLimiter, validate({ body: v.login }), c.login);
r.post("/refresh", c.refresh);
r.post("/logout", c.logout);
r.post(
  "/forgot-password",
  otpLimiter,
  validate({ body: v.email }),
  c.forgotPassword,
);
r.post(
  "/reset-password/:token",
  authLimiter,
  validate({ body: v.resetPassword }),
  c.resetPassword,
);
r.post(
  "/change-password",
  protect,
  validate({ body: v.changePassword }),
  c.changePassword,
);
r.post("/logout-all", protect, c.logoutAll);
r.get("/sessions", protect, c.listSessions);
r.post("/sessions/revoke-others", protect, c.revokeOtherSessions);
r.delete(
  "/sessions/:id",
  protect,
  validate({ params: idParam }),
  c.revokeSession,
);
r.get("/me", protect, c.me);
export default r;
