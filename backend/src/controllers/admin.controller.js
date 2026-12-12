import Application from "../models/Application.js";
import Company from "../models/Company.js";
import Job from "../models/Job.js";
import User from "../models/User.js";
import Notification from "../models/Notification.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { emails } from "../utils/email.js";
import { escapeRegex, pageMeta, paginate } from "../services/access.js";
import { notify } from "../services/notify.js";
import AuditLog from "../models/AuditLog.js";
import { audit } from "../services/audit.js";
import { disconnectUser, emitToUser } from "../sockets/index.js";
import Session from "../models/Session.js";

export const stats = asyncHandler(async (_req, res) => {
  const since = new Date(Date.now() - 30 * 864e5);
  const [roles, jobStatus, companies, applications, flagged, signups] =
    await Promise.all([
      User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
      Job.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Company.aggregate([
        { $group: { _id: "$isVerified", count: { $sum: 1 } } },
      ]),
      Application.countDocuments(),
      Job.countDocuments({ isFlagged: true }),
      User.aggregate([
        { $match: { createdAt: { $gte: since } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);
  const pick = (arr, key) => arr.find((x) => x._id === key)?.count || 0;
  res.json({
    success: true,
    data: {
      users: {
        jobseekers: pick(roles, "jobseeker"),
        recruiters: pick(roles, "recruiter"),
        admins: pick(roles, "admin"),
        blocked: await User.countDocuments({ isBlocked: true }),
      },
      jobs: {
        active: pick(jobStatus, "active"),
        closed: pick(jobStatus, "closed"),
        draft: pick(jobStatus, "draft"),
        flagged,
      },
      companies: {
        verified: pick(companies, true),
        pending: pick(companies, false),
      },
      applications,
      signupsOverTime: signups.map((s) => ({ date: s._id, count: s.count })),
    },
  });
});

export const listCompanies = asyncHandler(async (req, res) => {
  const { verified, q } = req.query;
  const { page, limit, skip } = paginate(req.query);
  const filter = {
    ...(verified && { isVerified: verified === "true" }),
    ...(q && { name: { $regex: escapeRegex(q), $options: "i" } }),
  };
  const [companies, total] = await Promise.all([
    Company.find(filter)
      .sort({ isVerified: 1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("owner", "fullName email"),
    Company.countDocuments(filter),
  ]);
  res.json({
    success: true,
    data: { companies, pagination: pageMeta(page, limit, total) },
  });
});

export const verifyCompany = asyncHandler(async (req, res) => {
  const company = await Company.findById(req.params.id).populate(
    "owner",
    "fullName email",
  );
  if (!company) throw ApiError.notFound("Company not found");
  company.isVerified = req.body.approved;
  await company.save();
  if (!company.isVerified)
    await Job.updateMany(
      { company: company._id, status: "active" },
      { status: "draft" },
    ); // unpublish when revoked
  await notify({
    recipient: company.owner._id,
    sender: req.user._id,
    type: "system",
    link: "/recruiter/company",
    message: company.isVerified
      ? `${company.name} is verified. You can publish jobs now.`
      : `Verification for ${company.name} was revoked`,
  });
  emails.companyReview(company.owner.email, company.owner.fullName, {
    companyName: company.name,
    approved: company.isVerified,
  });
  audit(
    req,
    company.isVerified ? "company.verify" : "company.revoke",
    "company",
    company._id,
    `${company.isVerified ? "Verified" : "Revoked"} ${company.name}`,
  );
  res.json({
    success: true,
    message: company.isVerified ? "Company verified" : "Verification revoked",
    data: { company },
  });
});

export const listUsers = asyncHandler(async (req, res) => {
  const { q, role, blocked } = req.query;
  const { page, limit, skip } = paginate(req.query);
  const filter = {
    ...(role && { role }),
    ...(blocked && { isBlocked: blocked === "true" }),
    ...(q && {
      $or: [
        { fullName: { $regex: escapeRegex(q), $options: "i" } },
        { email: { $regex: escapeRegex(q), $options: "i" } },
      ],
    }),
  };
  const [users, total] = await Promise.all([
    User.find(filter)
      .select(
        "fullName email role isVerified isBlocked createdAt lastLoginAt company",
      )
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("company", "name"),
    User.countDocuments(filter),
  ]);
  res.json({
    success: true,
    data: { users, pagination: pageMeta(page, limit, total) },
  });
});

export const setUserBlocked = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound("User not found");
  if (user.role === "admin")
    throw ApiError.forbidden("Admin accounts cannot be blocked");
  user.isBlocked = req.body.blocked;
  await user.save();
  if (user.isBlocked) {
    await Session.deleteMany({ user: user._id });
    disconnectUser(user._id);
  } // sign them out everywhere, now
  audit(
    req,
    user.isBlocked ? "user.block" : "user.unblock",
    "user",
    user._id,
    `${user.isBlocked ? "Blocked" : "Unblocked"} ${user.email}`,
  );
  res.json({
    success: true,
    message: user.isBlocked ? "User blocked" : "User unblocked",
    data: { user: { _id: user._id, isBlocked: user.isBlocked } },
  });
});

export const listJobs = asyncHandler(async (req, res) => {
  const { flagged, status, q } = req.query;
  const { page, limit, skip } = paginate(req.query);
  const filter = {
    ...(flagged && { isFlagged: flagged === "true" }),
    ...(status && { status }),
    ...(q && { title: { $regex: escapeRegex(q), $options: "i" } }),
  };
  const [jobs, total] = await Promise.all([
    Job.find(filter)
      .select(
        "+reports title status isFlagged reportsCount viewsCount createdAt company postedBy",
      )
      .sort({ isFlagged: -1, reportsCount: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("company", "name isVerified")
      .populate("postedBy", "fullName email"),
    Job.countDocuments(filter),
  ]);
  res.json({
    success: true,
    data: { jobs, pagination: pageMeta(page, limit, total) },
  });
});

export const removeJob = asyncHandler(async (req, res) => {
  const job = await Job.findById(req.params.id);
  if (!job) throw ApiError.notFound("Job not found");
  await Promise.all([
    Application.deleteMany({ job: job._id }),
    User.updateMany({ savedJobs: job._id }, { $pull: { savedJobs: job._id } }),
    job.deleteOne(),
  ]);
  await notify({
    recipient: job.postedBy,
    sender: req.user._id,
    type: "system",
    message: `Your job "${job.title}" was removed by moderators`,
    link: "/recruiter/jobs",
  });
  audit(req, "job.remove", "job", job._id, `Removed job "${job.title}"`, {
    reports: job.reportsCount,
  });
  res.json({ success: true, message: "Job removed" });
});

export const dismissFlag = asyncHandler(async (req, res) => {
  const job = await Job.findByIdAndUpdate(
    req.params.id,
    { isFlagged: false, reportsCount: 0, reports: [] },
    { new: true },
  );
  if (!job) throw ApiError.notFound("Job not found");
  audit(
    req,
    "job.dismiss_flag",
    "job",
    job._id,
    `Dismissed flag on "${job.title}"`,
  );
  res.json({ success: true, message: "Flag dismissed", data: { job } });
});

export const listAudit = asyncHandler(async (req, res) => {
  const { action } = req.query;
  const { page, limit, skip } = paginate(req.query);
  const filter = action
    ? { action: { $regex: `^${escapeRegex(action)}` } }
    : {};
  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("actor", "fullName email"),
    AuditLog.countDocuments(filter),
  ]);
  res.json({
    success: true,
    data: { logs, pagination: pageMeta(page, limit, total) },
  });
});

// Broadcast an in-app announcement (optionally emailed) to a user segment
export const announce = asyncHandler(async (req, res) => {
  const { message, audience, link = "", sendEmail } = req.body;
  const users = await User.find({
    isBlocked: false,
    isVerified: true,
    ...(audience !== "all" && { role: audience }),
  })
    .select("_id fullName email")
    .lean();
  const docs = await Notification.insertMany(
    users.map((u) => ({
      recipient: u._id,
      sender: req.user._id,
      type: "system",
      message,
      link,
    })),
    { ordered: false },
  );
  docs.forEach((n) => emitToUser(n.recipient, "notification", n.toJSON()));
  if (sendEmail)
    users
      .slice(0, 2000)
      .forEach((u) => emails.announcement(u.email, u.fullName, message));
  audit(
    req,
    "system.announce",
    "system",
    undefined,
    `Announcement to ${audience} (${users.length} users)`,
    { message, emailed: sendEmail },
  );
  res
    .status(201)
    .json({
      success: true,
      message: `Sent to ${users.length} users`,
      data: { recipients: users.length },
    });
});
