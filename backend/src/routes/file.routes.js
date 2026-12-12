import { Router } from "express";
import { getResume } from "../controllers/file.controller.js";
import { protect } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { idParam } from "../validators/index.js";

const r = Router();
r.get("/resumes/:id", protect, validate({ params: idParam }), getResume);
export default r;
