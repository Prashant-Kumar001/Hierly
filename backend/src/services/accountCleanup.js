import Application from "../models/Application.js";
import Company from "../models/Company.js";
import Job from "../models/Job.js";
import Message from "../models/Message.js";
import Notification from "../models/Notification.js";
import User from "../models/User.js";
import Session from "../models/Session.js";
import Resume from "../models/Resume.js";
import { ApiError } from "../utils/ApiError.js";
import { deleteByUrl } from "../utils/cloudinaryUpload.js";

// Permanently removes a user and everything that hangs off them
export const deleteUserCascade = async (user) => {
  if (user.role === "admin")
    throw ApiError.forbidden("Admin accounts cannot be deleted here");
  if (user.role === "recruiter" && user.company) {
    const company = await Company.findById(user.company);
    if (company && String(company.owner) === String(user._id)) {
      if (company.recruiters.length > 1)
        throw ApiError.conflict(
          "Remove the other recruiters from your company before deleting your account",
          "COMPANY_HAS_TEAM",
        );
      const jobIds = await Job.find({ company: company._id }).distinct("_id");
      const appIds = await Application.find({ job: { $in: jobIds } }).distinct(
        "_id",
      );
      await Promise.all([
        Message.deleteMany({ application: { $in: appIds } }),
        Application.deleteMany({ job: { $in: jobIds } }),
        User.updateMany(
          { savedJobs: { $in: jobIds } },
          { $pull: { savedJobs: { $in: jobIds } } },
        ),
        Job.deleteMany({ company: company._id }),
        User.updateMany(
          { followedCompanies: company._id },
          { $pull: { followedCompanies: company._id } },
        ),
        company.deleteOne(),
      ]);
      deleteByUrl(company.logoUrl);
    } else if (company)
      await Company.updateOne(
        { _id: company._id },
        { $pull: { recruiters: user._id } },
      );
  }
  const myApps = await Application.find({ applicant: user._id }).select(
    "_id resumeUrl",
  );
  await Promise.all([
    Message.deleteMany({
      $or: [
        { application: { $in: myApps.map((a) => a._id) } },
        { sender: user._id },
        { recipient: user._id },
      ],
    }),
    Application.deleteMany({ applicant: user._id }),
    Notification.deleteMany({
      $or: [{ recipient: user._id }, { sender: user._id }],
    }),
  ]);
  await Promise.all([
    Session.deleteMany({ user: user._id }),
    Resume.deleteMany({ owner: user._id }),
  ]);
  deleteByUrl(user.profile?.avatarUrl);
  await user.deleteOne();
};
