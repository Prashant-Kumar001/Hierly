import mongoose from "mongoose";
import Application from "../models/Application.js";
import Company from "../models/Company.js";
import Job from "../models/Job.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { resumePath, storeResume } from "../services/resumes.js";
import { emails } from "../utils/email.js";
import {
  canManageJob,
  escapeRegex,
  getManagedJob,
  pageMeta,
  paginate,
  toList,
} from "../services/access.js";
import { notify, notifyMany } from "../services/notify.js";
import { wants } from "../services/prefs.js";
import User from "../models/User.js";

const OID = (id) => new mongoose.Types.ObjectId(id);

// Allowed ATS transitions
const TRANSITIONS = {
  applied: ["viewed", "shortlisted", "rejected"],
  viewed: ["shortlisted", "rejected"],
  shortlisted: ["interview_scheduled", "rejected"],
  interview_scheduled: ["interview_scheduled", "hired", "rejected"], // same status = reschedule
  rejected: ["shortlisted"],
  hired: [],
};
const LABEL = {
  viewed: "was viewed",
  shortlisted: "was shortlisted",
  interview_scheduled: "has an interview scheduled",
  rejected: "was not selected",
  hired: "was accepted. Congratulations!",
};

const loadApplicationForRecruiter = async (id, user, withNotes = true) => {
  const app = await Application.findById(id).select(
    withNotes ? "+recruiterNotes" : "",
  );
  if (!app) throw ApiError.notFound("Application not found");
  const job = await Job.findById(app.job).select(
    "title company postedBy openings status",
  );
  if (!job || !canManageJob(user, job))
    throw ApiError.forbidden("You cannot manage this application");
  return { app, job };
};

export const applyToJob = asyncHandler(async (req, res) => {
  const job = await Job.findById(req.params.jobId).populate(
    "company",
    "name owner isVerified",
  );
  if (!job || job.status !== "active" || !job.company?.isVerified)
    throw ApiError.notFound("This job is not accepting applications");
  if (job.deadline < new Date())
    throw ApiError.badRequest(
      "The application deadline has passed",
      "DEADLINE_PASSED",
    );
  if (await Application.exists({ job: job._id, applicant: req.user._id }))
    throw ApiError.conflict(
      "You have already applied to this job",
      "ALREADY_APPLIED",
    );

  // screening questions: only accept answers to the job's own questions; enforce required ones
  const answers = (job.screeningQuestions || []).map((q) => ({
    question: q.question,
    answer:
      req.body.answers.find((a) => a.question === q.question)?.answer || "",
  }));
  const missing = (job.screeningQuestions || []).find(
    (q, i) => q.required && !answers[i].answer,
  );
  if (missing)
    throw ApiError.badRequest(
      `Please answer: "${missing.question}"`,
      "ANSWER_REQUIRED",
    );

  let resumeUrl = req.user.profile?.resumeUrl;
  if (req.file)
    resumeUrl = resumePath((await storeResume(req.user, req.file))._id);
  if (!resumeUrl)
    throw ApiError.badRequest(
      "Upload a PDF resume or add one to your profile first",
      "NO_RESUME",
    );

  const app = await Application.create({
    job: job._id,
    applicant: req.user._id,
    coverLetter: req.body.coverLetter,
    resumeUrl,
    answers,
    statusHistory: [{ status: "applied", updatedAt: new Date() }],
  });
  await notifyMany([job.postedBy, job.company.owner], {
    sender: req.user._id,
    type: "new_applicant",
    message: `${req.user.fullName} applied for ${job.title}`,
    link: `/recruiter/jobs/${job._id}/applicants`,
  });
  User.find({
    _id: { $in: [job.postedBy, job.company.owner] },
    "preferences.emailNewApplicants": true,
  })
    .select("fullName email")
    .then((rs) =>
      rs.forEach((r) =>
        emails.newApplicant(r.email, r.fullName, {
          applicant: req.user.fullName,
          jobTitle: job.title,
          jobId: job._id,
        }),
      ),
    )
    .catch(() => {});
  res
    .status(201)
    .json({
      success: true,
      message: "Application submitted",
      data: { application: app },
    });
});

export const myApplications = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const { page, limit, skip } = paginate(req.query);
  const filter = { applicant: req.user._id, ...(status && { status }) };
  const [applications, total] = await Promise.all([
    Application.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate({
        path: "job",
        select: "title location workMode jobType status deadline company",
        populate: { path: "company", select: "name logoUrl" },
      }),
    Application.countDocuments(filter),
  ]);
  res.json({
    success: true,
    data: { applications, pagination: pageMeta(page, limit, total) },
  });
});

export const withdrawApplication = asyncHandler(async (req, res) => {
  const app = await Application.findOne({
    _id: req.params.id,
    applicant: req.user._id,
  });
  if (!app) throw ApiError.notFound("Application not found");
  if (!["applied", "viewed"].includes(app.status))
    throw ApiError.badRequest(
      "You can only withdraw before shortlisting",
      "CANNOT_WITHDRAW",
    );
  await app.deleteOne();
  res.json({ success: true, message: "Application withdrawn" });
});

// Recruiter: list applicants for a job (filter by status, experience level, skill tags)
export const jobApplicants = asyncHandler(async (req, res) => {
  const job = await getManagedJob(
    req.params.jobId,
    req.user,
    "title company status openings",
  );
  const { status, experienceLevel, skills, q } = req.query;
  const { page, limit, skip } = paginate(req.query);

  const expRange = {
    Fresher: { $lt: 1 },
    "1-3 yrs": { $gte: 1, $lt: 3 },
    "3-5 yrs": { $gte: 3, $lt: 5 },
    "5+ yrs": { $gte: 5 },
  }[experienceLevel];
  const skillList = toList(skills);
  const post = {};
  if (expRange) post["applicant.profile.totalExperienceYears"] = expRange;
  if (skillList.length)
    post["applicant.profile.skills"] = {
      $in: skillList.map((s) => new RegExp(`^${escapeRegex(s)}$`, "i")),
    };
  if (q)
    post.$or = [
      { "applicant.fullName": { $regex: escapeRegex(q), $options: "i" } },
      { "applicant.email": { $regex: escapeRegex(q), $options: "i" } },
    ];

  const [result] = await Application.aggregate([
    { $match: { job: job._id, ...(status && { status }) } },
    {
      $lookup: {
        from: "users",
        localField: "applicant",
        foreignField: "_id",
        as: "applicant",
        pipeline: [
          {
            $project: {
              fullName: 1,
              email: 1,
              "profile.headline": 1,
              "profile.skills": 1,
              "profile.totalExperienceYears": 1,
              "profile.avatarUrl": 1,
              "profile.location": 1,
              "profile.experience": 1,
              "profile.education": 1,
              "profile.socialLinks": 1,
            },
          },
        ],
      },
    },
    { $unwind: "$applicant" },
    ...(Object.keys(post).length ? [{ $match: post }] : []),
    { $sort: { createdAt: -1 } },
    {
      $facet: {
        data: [{ $skip: skip }, { $limit: limit }],
        total: [{ $count: "count" }],
      },
    },
  ]);

  // pipeline counts for the filter chips (ignores the status filter itself)
  const counts = await Application.aggregate([
    { $match: { job: job._id } },
    { $group: { _id: "$status", n: { $sum: 1 } } },
  ]);
  res.json({
    success: true,
    data: {
      job,
      applications: result.data,
      pagination: pageMeta(page, limit, result.total[0]?.count || 0),
      statusCounts: Object.fromEntries(counts.map((c) => [c._id, c.n])),
    },
  });
});

export const getApplication = asyncHandler(async (req, res) => {
  const app = await Application.findById(req.params.id)
    .select("+recruiterNotes")
    .populate({
      path: "job",
      select: "title company postedBy",
      populate: { path: "company", select: "name logoUrl" },
    })
    .populate("applicant", "fullName email profile");
  if (!app) throw ApiError.notFound("Application not found");

  const isApplicant = String(app.applicant._id) === String(req.user._id);
  const isManager = !isApplicant && canManageJob(req.user, app.job);
  if (!isApplicant && !isManager) throw ApiError.forbidden();

  if (isManager && app.status === "applied") {
    app.status = "viewed";
    app.statusHistory.push({ status: "viewed" });
    await app.save();
    await notify({
      recipient: app.applicant._id,
      sender: req.user._id,
      type: "application_update",
      message: `Your application for ${app.job.title} ${LABEL.viewed}`,
      link: "/applications",
    });
  }
  const out = app.toJSON();
  if (isApplicant) delete out.recruiterNotes; // private to recruiters
  res.json({ success: true, data: { application: out } });
});

export const updateStatus = asyncHandler(async (req, res) => {
  const { status, interviewDetails } = req.body;
  const { app, job } = await loadApplicationForRecruiter(
    req.params.id,
    req.user,
  );
  if (!TRANSITIONS[app.status].includes(status))
    throw ApiError.badRequest(
      `Cannot move an application from "${app.status}" to "${status}"`,
      "INVALID_TRANSITION",
    );

  app.status = status;
  app.statusHistory.push({ status, updatedAt: new Date() });
  if (status === "interview_scheduled") app.interviewDetails = interviewDetails;
  await app.save();

  const [applicant, company] = await Promise.all([
    mongoose
      .model("User")
      .findById(app.applicant)
      .select("fullName email preferences"),
    Company.findById(job.company).select("name"),
  ]);
  const ctx = { jobTitle: job.title, companyName: company.name };
  const isInterview = status === "interview_scheduled";
  await notify({
    recipient: app.applicant,
    sender: req.user._id,
    type: isInterview ? "interview" : "application_update",
    message: isInterview
      ? `Interview for ${job.title} at ${company.name}: ${new Date(interviewDetails.date).toDateString()}, ${interviewDetails.time}`
      : `Your application for ${job.title} ${LABEL[status] || `is now ${status}`}`,
    link: "/applications",
  });
  if (isInterview && wants(applicant, "emailInterviews"))
    emails.interview(applicant.email, applicant.fullName, {
      ...ctx,
      ...interviewDetails,
    });
  else if (
    !isInterview &&
    wants(applicant, "emailApplicationUpdates") &&
    ["shortlisted", "rejected", "hired"].includes(status)
  )
    emails.statusUpdate(applicant.email, applicant.fullName, {
      ...ctx,
      status,
    });

  // auto-close the job once every opening is filled
  if (status === "hired") {
    const hired = await Application.countDocuments({
      job: job._id,
      status: "hired",
    });
    if (hired >= job.openings && job.status === "active")
      await Job.updateOne({ _id: job._id }, { status: "closed" });
  }
  res.json({
    success: true,
    message: `Marked as ${status.replace("_", " ")}`,
    data: { application: app },
  });
});

export const updateNotes = asyncHandler(async (req, res) => {
  const { app } = await loadApplicationForRecruiter(req.params.id, req.user);
  const doc = await Application.findById(app._id).select(
    "+rating +recruiterNotes",
  );
  if (req.body.recruiterNotes !== undefined)
    doc.recruiterNotes = req.body.recruiterNotes;
  if (req.body.rating !== undefined) doc.rating = req.body.rating;
  await doc.save();
  res.json({
    success: true,
    message: "Saved",
    data: { recruiterNotes: doc.recruiterNotes, rating: doc.rating },
  });
});

// ---- Bulk status change (viewed / shortlisted / rejected only) ----
export const bulkStatus = asyncHandler(async (req, res) => {
  const { ids, status } = req.body;
  const apps = await Application.find({ _id: { $in: ids } });
  const jobs = new Map(
    (
      await Job.find({
        _id: { $in: [...new Set(apps.map((a) => String(a.job)))] },
      }).select("title company postedBy")
    ).map((j) => [String(j._id), j]),
  );
  let updated = 0,
    skipped = 0;
  for (const app of apps) {
    const job = jobs.get(String(app.job));
    if (
      !job ||
      !canManageJob(req.user, job) ||
      !TRANSITIONS[app.status].includes(status)
    ) {
      skipped += 1;
      continue;
    }
    app.status = status;
    app.statusHistory.push({ status, updatedAt: new Date() });
    await app.save();
    updated += 1;
    await notify({
      recipient: app.applicant,
      sender: req.user._id,
      type: "application_update",
      message: `Your application for ${job.title} ${LABEL[status]}`,
      link: "/applications",
    });
  }
  skipped += ids.length - apps.length;
  res.json({
    success: true,
    message: `${updated} updated${skipped ? `, ${skipped} skipped` : ""}`,
    data: { updated, skipped },
  });
});

// ---- CSV export of a job's applicants ----
const csvCell = (v) => {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // neutralise spreadsheet formula injection
  return `"${s.replace(/"/g, '""')}"`;
};
export const exportApplicants = asyncHandler(async (req, res) => {
  const job = await getManagedJob(req.params.jobId, req.user, "title company");
  const apps = await Application.find({
    job: job._id,
    ...(req.query.status && { status: req.query.status }),
  })
    .select("+rating +recruiterNotes")
    .sort({ createdAt: -1 })
    .populate(
      "applicant",
      "fullName email profile.headline profile.skills profile.totalExperienceYears profile.location",
    )
    .lean();
  const head = [
    "Name",
    "Email",
    "Headline",
    "Location",
    "Experience (yrs)",
    "Skills",
    "Status",
    "Rating",
    "Applied on",
    "Resume URL",
    "Notes",
  ];
  const rows = apps.map((a) => [
    a.applicant?.fullName,
    a.applicant?.email,
    a.applicant?.profile?.headline,
    a.applicant?.profile?.location,
    a.applicant?.profile?.totalExperienceYears,
    (a.applicant?.profile?.skills || []).join("; "),
    a.status,
    a.rating || "",
    new Date(a.createdAt).toISOString().slice(0, 10),
    a.resumeUrl?.startsWith("/")
      ? `${req.protocol}://${req.get("host")}/api/v1${a.resumeUrl}`
      : a.resumeUrl,
    a.recruiterNotes,
  ]);
  const csv = [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="applicants-${job.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.csv"`,
  );
  res.send(`\uFEFF${csv}`);
});

// ---- Upcoming interviews (candidate: own; recruiter: company-wide) ----
export const upcomingInterviews = asyncHandler(async (req, res) => {
  const from = new Date(Date.now() - 864e5);
  let filter = {
    status: "interview_scheduled",
    "interviewDetails.date": { $gte: from },
  };
  if (req.user.role === "jobseeker") filter.applicant = req.user._id;
  else {
    if (!req.user.company)
      return res.json({ success: true, data: { interviews: [] } });
    const jobIds = await Job.find({ company: req.user.company }).distinct(
      "_id",
    );
    filter.job = { $in: jobIds };
  }
  const interviews = await Application.find(filter)
    .sort({ "interviewDetails.date": 1 })
    .limit(100)
    .populate({
      path: "job",
      select: "title company",
      populate: { path: "company", select: "name" },
    })
    .populate("applicant", "fullName email");
  res.json({ success: true, data: { interviews } });
});
