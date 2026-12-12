import Application from "../models/Application.js";
import Job from "../models/Job.js";
import Resume from "../models/Resume.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { resumePath } from "../services/resumes.js";

// Who may read a resume: its owner, admins, and recruiters of a company the candidate applied to with it
const canRead = async (user, resume) => {
  if (user.role === "admin" || String(resume.owner) === String(user._id))
    return true;
  if (user.role !== "recruiter" || !user.company) return false;
  const jobIds = await Application.find({
    resumeUrl: resumePath(resume._id),
  }).distinct("job");
  return !!(
    jobIds.length &&
    (await Job.exists({ _id: { $in: jobIds }, company: user.company }))
  );
};

export const getResume = asyncHandler(async (req, res) => {
  const resume = await Resume.findById(req.params.id).select("+data");
  if (!resume || !(await canRead(req.user, resume)))
    throw ApiError.notFound("Resume not found"); // 404 either way: do not reveal existence
  const disposition = req.query.download ? "attachment" : "inline";
  res.set({
    "Content-Type": "application/pdf",
    "Content-Length": resume.data.length,
    "Content-Disposition": `${disposition}; filename*=UTF-8''${encodeURIComponent(resume.filename)}`,
    "Cache-Control": "private, max-age=300",
    "X-Content-Type-Options": "nosniff",
  });
  res.send(resume.data);
});
