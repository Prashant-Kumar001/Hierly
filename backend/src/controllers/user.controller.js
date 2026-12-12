import User from "../models/User.js";
import Application from "../models/Application.js";
import Message from "../models/Message.js";
import Notification from "../models/Notification.js";
import { clearAuthCookies } from "../utils/token.js";
import { deleteUserCascade } from "../services/accountCleanup.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { uploadAvatarBuffer } from "../utils/cloudinaryUpload.js";
import {
  deleteResumeIfUnused,
  resumePath,
  storeResume,
} from "../services/resumes.js";

export const updateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  const { fullName, experience, education, skills, socialLinks, ...rest } =
    req.body;
  if (fullName) user.fullName = fullName;
  for (const k of ["headline", "bio", "location"])
    if (rest[k] !== undefined) user.profile[k] = rest[k];
  if (skills) user.profile.skills = [...new Set(skills.map((s) => s.trim()))];
  if (experience)
    user.profile.experience = experience.map((e) => ({
      ...e,
      endDate: e.current ? undefined : (e.endDate ?? undefined),
    }));
  if (education) user.profile.education = education;
  if (socialLinks)
    user.profile.socialLinks = {
      ...user.profile.socialLinks?.toObject?.(),
      ...socialLinks,
    };
  await user.save();
  res.json({ success: true, message: "Profile saved", data: { user } });
});

export const uploadResume = asyncHandler(async (req, res) => {
  if (!req.file) throw ApiError.badRequest("Attach a PDF resume", "NO_FILE");
  const user = await User.findById(req.user._id);
  const old = user.profile.resumeUrl;
  const doc = await storeResume(user, req.file);
  Object.assign(user.profile, {
    resumeUrl: resumePath(doc._id),
    resumeOriginalName: req.file.originalname.slice(0, 120),
    resumeSize: doc.size,
    resumeUpdatedAt: new Date(),
  });
  await user.save();
  await deleteResumeIfUnused(old);
  res.json({ success: true, message: "Resume uploaded", data: { user } });
});

export const deleteResume = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  const old = user.profile.resumeUrl;
  Object.assign(user.profile, {
    resumeUrl: undefined,
    resumeOriginalName: undefined,
    resumeSize: undefined,
    resumeUpdatedAt: undefined,
  });
  await user.save();
  await deleteResumeIfUnused(old);
  res.json({ success: true, message: "Resume removed", data: { user } });
});

export const uploadAvatar = asyncHandler(async (req, res) => {
  if (!req.file) throw ApiError.badRequest("Attach an image", "NO_FILE");
  const user = await User.findById(req.user._id);
  const { url } = await uploadAvatarBuffer(req.file.buffer, user._id);
  user.profile.avatarUrl = `${url}?v=${Date.now()}`;
  await user.save();
  res.json({ success: true, message: "Photo updated", data: { user } });
});

export const updateJobAlerts = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  const { keywords, location = "", frequency } = req.body;
  user.jobAlerts = {
    keywords,
    location,
    frequency,
    lastSentAt: user.jobAlerts?.lastSentAt,
  };
  await user.save();
  res.json({
    success: true,
    message: frequency === "off" ? "Job alerts turned off" : "Job alerts saved",
    data: { user },
  });
});

export const updatePreferences = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  Object.entries(req.body).forEach(([k, v]) => {
    user.preferences[k] = v;
  });
  await user.save();
  res.json({ success: true, message: "Preferences saved", data: { user } });
});

// GDPR-style data export: everything we hold about the account, as a JSON download
export const exportMyData = asyncHandler(async (req, res) => {
  const [user, applications, notifications, messages] = await Promise.all([
    User.findById(req.user._id)
      .populate("savedJobs", "title")
      .populate("followedCompanies", "name"),
    Application.find({ applicant: req.user._id })
      .populate("job", "title")
      .lean(),
    Notification.find({ recipient: req.user._id }).lean(),
    Message.find({
      $or: [{ sender: req.user._id }, { recipient: req.user._id }],
    }).lean(),
  ]);
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="my-hirely-data.json"',
  );
  res.json({
    exportedAt: new Date().toISOString(),
    account: user,
    applications,
    notifications,
    messages,
  });
});

export const deleteMyAccount = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select("+password");
  if (!(await user.comparePassword(req.body.password)))
    throw ApiError.badRequest("Password is incorrect", "WRONG_PASSWORD");
  await deleteUserCascade(user);
  clearAuthCookies(res);
  res.json({ success: true, message: "Your account has been deleted" });
});
