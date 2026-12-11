import { Router } from "express";
import * as c from "../controllers/user.controller.js";
import { protect } from "../middleware/auth.js";
import { authorize } from "../middleware/role.js";
import { uploadImage, uploadResume } from "../middleware/upload.js";
import { validate } from "../middleware/validate.js";
import { account, user as v } from "../validators/index.js";

const r = Router();
r.use(protect);
r.put("/profile", validate({ body: v.profile }), c.updateProfile);
r.post("/avatar", uploadImage.single("avatar"), c.uploadAvatar);
r.post(
  "/resume",
  authorize("jobseeker"),
  uploadResume.single("resume"),
  c.uploadResume,
);
r.delete("/resume", authorize("jobseeker"), c.deleteResume);
r.put(
  "/job-alerts",
  authorize("jobseeker"),
  validate({ body: v.alerts }),
  c.updateJobAlerts,
);
r.put(
  "/preferences",
  validate({ body: account.preferences }),
  c.updatePreferences,
);
r.get("/export", c.exportMyData);
r.delete("/me", validate({ body: account.deleteAccount }), c.deleteMyAccount);
export default r;
