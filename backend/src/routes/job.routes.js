import { Router } from "express";
import * as c from "../controllers/job.controller.js";
import { optionalAuth, protect } from "../middleware/auth.js";
import { authorize, requireCompany } from "../middleware/role.js";
import { validate } from "../middleware/validate.js";
import { idParam, insights, job as v } from "../validators/index.js";

const r = Router();
const recruiter = [protect, authorize("recruiter", "admin"), requireCompany];

r.get("/", optionalAuth, validate({ query: v.search }), c.searchJobs);

// static paths must come before "/:id"
r.get("/stats/overview", c.overviewStats);
r.get("/insights/salary", validate({ query: insights }), c.salaryInsights);
r.get("/recommended", protect, authorize("jobseeker"), c.recommendedJobs);
r.get("/saved/me", protect, authorize("jobseeker"), c.savedJobs);
r.get("/mine/list", ...recruiter, validate({ query: v.mine }), c.myJobs);
r.post("/", ...recruiter, validate({ body: v.create }), c.createJob);

r.post(
  "/:id/duplicate",
  ...recruiter,
  validate({ params: idParam }),
  c.duplicateJob,
);
r.get(
  "/:id/edit",
  ...recruiter,
  validate({ params: idParam }),
  c.getJobForEdit,
);
r.get("/:id/related", validate({ params: idParam }), c.relatedJobs);
r.post(
  "/:id/save",
  protect,
  authorize("jobseeker"),
  validate({ params: idParam }),
  c.toggleSave,
);
r.post(
  "/:id/report",
  protect,
  authorize("jobseeker"),
  validate({ params: idParam, body: v.report }),
  c.reportJob,
);
r.patch(
  "/:id/status",
  ...recruiter,
  validate({ params: idParam, body: v.status }),
  c.setJobStatus,
);
r.get("/:id", optionalAuth, validate({ params: idParam }), c.getJob);
r.put(
  "/:id",
  ...recruiter,
  validate({ params: idParam, body: v.update }),
  c.updateJob,
);
r.delete("/:id", ...recruiter, validate({ params: idParam }), c.deleteJob);
export default r;
