import mongoose from "mongoose";
import Company from "../models/Company.js";
import Job from "../models/Job.js";
import User from "../models/User.js";
import Application from "../models/Application.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  canManageJob,
  escapeRegex,
  getManagedJob,
  pageMeta,
  paginate,
  toList,
} from "../services/access.js";
import { notifyAdmins } from "../services/notify.js";
import { announceJob } from "../services/followers.js";

const OID = (id) => new mongoose.Types.ObjectId(id);
const HEAVY_FIELDS = [
  "description",
  "requirements",
  "responsibilities",
  "benefits",
  "reports",
];
const COMPANY_LOOKUP = {
  $lookup: {
    from: "companies",
    localField: "company",
    foreignField: "_id",
    as: "company",
    pipeline: [
      {
        $project: {
          name: 1,
          logoUrl: 1,
          location: 1,
          industry: 1,
          isVerified: 1,
        },
      },
    ],
  },
};

const assertCanPublish = async (companyId, status) => {
  if (status !== "active") return;
  const company = await Company.findById(companyId).select("isVerified");
  if (!company?.isVerified)
    throw ApiError.forbidden(
      "Your company must be verified by an admin before you can publish jobs. Save as draft meanwhile.",
      "COMPANY_NOT_VERIFIED",
    );
};

export const createJob = asyncHandler(async (req, res) => {
  await assertCanPublish(req.user.company, req.body.status);
  const job = await Job.create({
    ...req.body,
    company: req.user.company,
    postedBy: req.user._id,
  });
  announceJob(job).catch(console.error);
  res
    .status(201)
    .json({
      success: true,
      message: job.status === "draft" ? "Draft saved" : "Job published",
      data: { job },
    });
});

export const updateJob = asyncHandler(async (req, res) => {
  const job = await getManagedJob(req.params.id, req.user);
  const next = req.body.status ?? job.status;
  if (next === "active" && job.status !== "active")
    await assertCanPublish(job.company, next);
  Object.assign(job, req.body);
  if (job.status === "active" && job.deadline.getTime() <= Date.now())
    throw ApiError.badRequest(
      "Set a deadline in the future to keep this job active",
      "DEADLINE_PAST",
    );
  await job.save();
  announceJob(job).catch(console.error);
  res.json({ success: true, message: "Job updated", data: { job } });
});

export const setJobStatus = asyncHandler(async (req, res) => {
  const job = await getManagedJob(req.params.id, req.user);
  if (req.body.status === "active") {
    await assertCanPublish(job.company, "active");
    if (job.deadline.getTime() <= Date.now())
      throw ApiError.badRequest(
        "Extend the deadline before reopening this job",
        "DEADLINE_PAST",
      );
  }
  job.status = req.body.status;
  await job.save();
  announceJob(job).catch(console.error);
  res.json({
    success: true,
    message: `Job ${job.status === "active" ? "published" : job.status}`,
    data: { job },
  });
});

export const deleteJob = asyncHandler(async (req, res) => {
  const job = await getManagedJob(req.params.id, req.user);
  await Promise.all([
    Application.deleteMany({ job: job._id }),
    User.updateMany({ savedJobs: job._id }, { $pull: { savedJobs: job._id } }),
    job.deleteOne(),
  ]);
  res.json({ success: true, message: "Job deleted" });
});

export const getJob = asyncHandler(async (req, res) => {
  const job = await Job.findById(req.params.id)
    .populate(
      "company",
      "name logoUrl location website industry companySize description isVerified",
    )
    .populate("postedBy", "fullName");
  if (!job) throw ApiError.notFound("Job not found");
  const manager = req.user && canManageJob(req.user, job);
  const live =
    job.status === "active" &&
    job.deadline >= new Date() &&
    job.company?.isVerified;
  if (!live && !manager) throw ApiError.notFound("Job not found");

  if (!manager)
    await Job.updateOne({ _id: job._id }, { $inc: { viewsCount: 1 } });
  const out = job.toJSON();
  if (!manager) out.viewsCount += 1;
  if (req.user?.role === "jobseeker") {
    out.isSaved = req.user.savedJobs.some(
      (id) => String(id) === String(job._id),
    );
    out.hasApplied = !!(await Application.exists({
      job: job._id,
      applicant: req.user._id,
    }));
  }
  res.json({ success: true, data: { job: out } });
});

export const searchJobs = asyncHandler(async (req, res) => {
  const {
    q,
    location,
    workMode,
    jobType,
    experienceLevel,
    category,
    company,
    salaryMin,
    salaryMax,
    sort,
  } = req.query;
  const { page, limit, skip } = paginate(req.query);

  const match = { status: "active", deadline: { $gte: new Date() } };
  if (q) match.$text = { $search: q };
  if (location)
    match.location = { $regex: escapeRegex(location), $options: "i" };
  if (workMode) match.workMode = { $in: toList(workMode) };
  if (jobType) match.jobType = { $in: toList(jobType) };
  if (experienceLevel) match.experienceLevel = { $in: toList(experienceLevel) };
  if (category)
    match.category = { $regex: `^${escapeRegex(category)}$`, $options: "i" };
  if (company) match.company = OID(company);
  // overlap between requested range and the job's range
  if (salaryMin != null) match["salaryRange.max"] = { $gte: salaryMin };
  if (salaryMax != null) match["salaryRange.min"] = { $lte: salaryMax };

  const sortStage =
    q && sort === "relevance"
      ? { score: -1, createdAt: -1 }
      : sort === "salary_high"
        ? { "salaryRange.max": -1, createdAt: -1 }
        : sort === "most_viewed"
          ? { viewsCount: -1, createdAt: -1 }
          : { createdAt: -1 };

  const [result] = await Job.aggregate([
    { $match: match },
    ...(q ? [{ $addFields: { score: { $meta: "textScore" } } }] : []),
    COMPANY_LOOKUP,
    { $unwind: "$company" },
    { $match: { "company.isVerified": true } },
    { $sort: sortStage },
    {
      $facet: {
        data: [{ $skip: skip }, { $limit: limit }, { $unset: HEAVY_FIELDS }],
        total: [{ $count: "count" }],
      },
    },
  ]);

  const total = result.total[0]?.count || 0;
  let jobs = result.data;
  if (req.user?.role === "jobseeker") {
    const saved = new Set(req.user.savedJobs.map(String));
    jobs = jobs.map((j) => ({ ...j, isSaved: saved.has(String(j._id)) }));
  }
  res.json({
    success: true,
    data: { jobs, pagination: pageMeta(page, limit, total) },
  });
});

export const relatedJobs = asyncHandler(async (req, res) => {
  const job = await Job.findById(req.params.id).select(
    "category location skills company",
  );
  if (!job) throw ApiError.notFound("Job not found");
  const loc = job.location.split(",")[0].trim();
  const or = [{ location: { $regex: escapeRegex(loc), $options: "i" } }];
  if (job.category) or.push({ category: job.category });
  if (job.skills.length) or.push({ skills: { $in: job.skills } });

  const jobs = await Job.aggregate([
    {
      $match: {
        _id: { $ne: job._id },
        status: "active",
        deadline: { $gte: new Date() },
        $or: or,
      },
    },
    {
      $addFields: {
        relevance: {
          $add: [
            {
              $multiply: [
                { $size: { $setIntersection: ["$skills", job.skills] } },
                3,
              ],
            },
            {
              $cond: [
                {
                  $and: [
                    { $ne: [job.category || null, null] },
                    { $eq: ["$category", job.category || null] },
                  ],
                },
                4,
                0,
              ],
            },
            {
              $cond: [
                {
                  $regexMatch: {
                    input: "$location",
                    regex: escapeRegex(loc),
                    options: "i",
                  },
                },
                2,
                0,
              ],
            },
          ],
        },
      },
    },
    COMPANY_LOOKUP,
    { $unwind: "$company" },
    { $match: { "company.isVerified": true } },
    { $sort: { relevance: -1, createdAt: -1 } },
    { $limit: 6 },
    { $unset: HEAVY_FIELDS },
  ]);
  res.json({ success: true, data: { jobs } });
});

// ---- Bookmarks ----
export const toggleSave = asyncHandler(async (req, res) => {
  const job = await Job.exists({ _id: req.params.id });
  if (!job) throw ApiError.notFound("Job not found");
  const already = req.user.savedJobs.some((id) => String(id) === req.params.id);
  await User.updateOne(
    { _id: req.user._id },
    already
      ? { $pull: { savedJobs: req.params.id } }
      : { $addToSet: { savedJobs: req.params.id } },
  );
  res.json({
    success: true,
    message: already ? "Removed from saved jobs" : "Job saved",
    data: { isSaved: !already },
  });
});

export const savedJobs = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).populate({
    path: "savedJobs",
    select: "-description -requirements -responsibilities -benefits",
    populate: { path: "company", select: "name logoUrl location" },
  });
  const jobs = user.savedJobs
    .filter(Boolean)
    .map((j) => ({
      ...j.toJSON(),
      isSaved: true,
      isExpired: j.status !== "active" || j.deadline < new Date(),
    }));
  res.json({ success: true, data: { jobs } });
});

// ---- Recruiter ----
export const myJobs = asyncHandler(async (req, res) => {
  const { status, q } = req.query;
  const { page, limit, skip } = paginate(req.query);
  const match = {
    company: OID(req.user.company),
    ...(status && { status }),
    ...(q && { title: { $regex: escapeRegex(q), $options: "i" } }),
  };
  const [result] = await Job.aggregate([
    { $match: match },
    { $sort: { createdAt: -1 } },
    {
      $facet: {
        data: [
          { $skip: skip },
          { $limit: limit },
          {
            $lookup: {
              from: "applications",
              localField: "_id",
              foreignField: "job",
              pipeline: [{ $count: "n" }],
              as: "ac",
            },
          },
          { $addFields: { applicants: { $ifNull: [{ $first: "$ac.n" }, 0] } } },
          { $unset: [...HEAVY_FIELDS, "ac"] },
        ],
        total: [{ $count: "count" }],
      },
    },
  ]);
  res.json({
    success: true,
    data: {
      jobs: result.data,
      pagination: pageMeta(page, limit, result.total[0]?.count || 0),
    },
  });
});

export const getJobForEdit = asyncHandler(async (req, res) => {
  const job = await getManagedJob(req.params.id, req.user);
  res.json({ success: true, data: { job } });
});

// ---- Reporting (spam / abuse) ----
export const reportJob = asyncHandler(async (req, res) => {
  const job = await Job.findById(req.params.id).select("+reports title");
  if (!job) throw ApiError.notFound("Job not found");
  if (job.reports.some((r) => String(r.user) === String(req.user._id)))
    throw ApiError.conflict(
      "You already reported this job",
      "ALREADY_REPORTED",
    );
  job.reports.push({ user: req.user._id, reason: req.body.reason });
  job.reportsCount = job.reports.length;
  const nowFlagged = !job.isFlagged && job.reportsCount >= 3;
  if (nowFlagged) job.isFlagged = true;
  await job.save();
  if (nowFlagged)
    await notifyAdmins({
      type: "system",
      message: `"${job.title}" was flagged by multiple users`,
      link: "/admin/jobs?flagged=true",
    });
  res.json({
    success: true,
    message: "Thanks, our team will review this job.",
  });
});

// ---- Recommendations (rule-based: skills overlap + location + experience fit) ----
const levelFor = (y) =>
  y < 1 ? "Fresher" : y < 3 ? "1-3 yrs" : y < 5 ? "3-5 yrs" : "5+ yrs";

export const recommendedJobs = asyncHandler(async (req, res) => {
  const {
    skills = [],
    location = "",
    totalExperienceYears = 0,
  } = req.user.profile || {};
  const mine = skills.map((s) => s.toLowerCase());
  const city = location.split(",")[0].trim();
  const applied = await Application.find({ applicant: req.user._id }).distinct(
    "job",
  );
  const lowerSkills = {
    $map: { input: "$skills", as: "s", in: { $toLower: "$$s" } },
  };

  const jobs = await Job.aggregate([
    {
      $match: {
        status: "active",
        deadline: { $gte: new Date() },
        _id: { $nin: applied },
      },
    },
    {
      $addFields: {
        matchedSkills: { $setIntersection: [lowerSkills, mine] },
        locationMatch: city
          ? {
              $regexMatch: {
                input: "$location",
                regex: escapeRegex(city),
                options: "i",
              },
            }
          : false,
      },
    },
    {
      $addFields: {
        matchScore: {
          $add: [
            { $multiply: [{ $size: "$matchedSkills" }, 4] },
            { $cond: ["$locationMatch", 2, 0] },
            { $cond: [{ $eq: ["$workMode", "Remote"] }, 1, 0] },
            {
              $cond: [
                { $eq: ["$experienceLevel", levelFor(totalExperienceYears)] },
                2,
                0,
              ],
            },
          ],
        },
      },
    },
    { $match: { matchScore: { $gt: 0 } } },
    COMPANY_LOOKUP,
    { $unwind: "$company" },
    { $match: { "company.isVerified": true } },
    { $sort: { matchScore: -1, createdAt: -1 } },
    { $limit: 8 },
    { $unset: HEAVY_FIELDS },
  ]);
  res.json({
    success: true,
    data: { jobs, basedOn: { skills: skills.length, location: !!city } },
  });
});

// ---- Duplicate a job as a draft ----
export const duplicateJob = asyncHandler(async (req, res) => {
  const src = await getManagedJob(req.params.id, req.user);
  const copy = src.toObject();
  ["_id", "createdAt", "updatedAt", "__v", "reports"].forEach(
    (k) => delete copy[k],
  );
  Object.assign(copy, {
    title: `${src.title} (copy)`,
    status: "draft",
    viewsCount: 0,
    reportsCount: 0,
    isFlagged: false,
    followersNotified: false,
    postedBy: req.user._id,
    deadline: new Date(Date.now() + 30 * 864e5),
  });
  const job = await Job.create(copy);
  res
    .status(201)
    .json({
      success: true,
      message: "Draft created from this job",
      data: { job },
    });
});

// ---- Public salary insights ----
export const salaryInsights = asyncHandler(async (req, res) => {
  const { currency, category, location } = req.query;
  const match = {
    status: { $in: ["active", "closed"] },
    "salaryRange.currency": currency,
    $or: [{ "salaryRange.min": { $gt: 0 } }, { "salaryRange.max": { $gt: 0 } }],
    ...(category && {
      category: { $regex: `^${escapeRegex(category)}$`, $options: "i" },
    }),
    ...(location && {
      location: { $regex: escapeRegex(location), $options: "i" },
    }),
  };
  const stats = (key) => [
    {
      $group: {
        _id: key,
        jobs: { $sum: 1 },
        avg: { $avg: { $avg: ["$salaryRange.min", "$salaryRange.max"] } },
        low: { $min: { $ifNull: ["$salaryRange.min", "$salaryRange.max"] } },
        high: { $max: { $ifNull: ["$salaryRange.max", "$salaryRange.min"] } },
      },
    },
    { $match: { _id: { $ne: null } } },
    { $sort: { jobs: -1 } },
    { $limit: 10 },
    {
      $project: {
        _id: 0,
        label: "$_id",
        jobs: 1,
        avg: { $round: ["$avg", 0] },
        low: 1,
        high: 1,
      },
    },
  ];
  const [r] = await Job.aggregate([
    { $match: match },
    {
      $facet: {
        byCategory: stats("$category"),
        byExperience: stats("$experienceLevel"),
        byLocation: [
          {
            $addFields: {
              city: {
                $trim: {
                  input: { $arrayElemAt: [{ $split: ["$location", ","] }, 0] },
                },
              },
            },
          },
          ...stats("$city"),
        ],
        totals: [
          {
            $group: {
              _id: null,
              jobs: { $sum: 1 },
              avg: { $avg: { $avg: ["$salaryRange.min", "$salaryRange.max"] } },
            },
          },
        ],
      },
    },
  ]);
  res.json({
    success: true,
    data: {
      currency,
      totals: {
        jobs: r.totals[0]?.jobs || 0,
        avg: Math.round(r.totals[0]?.avg || 0),
      },
      byCategory: r.byCategory,
      byExperience: r.byExperience,
      byLocation: r.byLocation,
    },
  });
});

// ---- Public overview for the home page (cached for a minute; it is hit on every landing) ----
let overviewCache = { at: 0, data: null };
export const overviewStats = asyncHandler(async (_req, res) => {
  if (overviewCache.data && Date.now() - overviewCache.at < 60 * 1000)
    return res.json({ success: true, data: overviewCache.data });

  const now = new Date();
  const verifiedIds = await Company.find({ isVerified: true }).distinct("_id");
  const live = {
    status: "active",
    deadline: { $gte: now },
    company: { $in: verifiedIds },
  };

  const [openJobs, remoteJobs, hires, applications, categories, topCompanies] =
    await Promise.all([
      Job.countDocuments(live),
      Job.countDocuments({ ...live, workMode: "Remote" }),
      Application.countDocuments({ status: "hired" }),
      Application.countDocuments(),
      Job.aggregate([
        { $match: { ...live, category: { $nin: [null, ""] } } },
        { $group: { _id: "$category", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 8 },
        { $project: { _id: 0, label: "$_id", count: 1 } },
      ]),
      Job.aggregate([
        { $match: live },
        { $group: { _id: "$company", openJobs: { $sum: 1 } } },
        { $sort: { openJobs: -1 } },
        { $limit: 8 },
        {
          $lookup: {
            from: "companies",
            localField: "_id",
            foreignField: "_id",
            as: "c",
            pipeline: [
              { $project: { name: 1, logoUrl: 1, industry: 1, location: 1 } },
            ],
          },
        },
        { $unwind: "$c" },
        {
          $replaceRoot: {
            newRoot: { $mergeObjects: ["$c", { openJobs: "$openJobs" }] },
          },
        },
      ]),
    ]);

  const data = {
    stats: {
      openJobs,
      companies: verifiedIds.length,
      remoteJobs,
      hires,
      applications,
    },
    categories,
    topCompanies,
  };
  overviewCache = { at: Date.now(), data };
  res.json({ success: true, data });
});
