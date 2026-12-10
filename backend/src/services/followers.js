import Company from '../models/Company.js';
import Job from '../models/Job.js';
import User from '../models/User.js';
import { notifyMany } from './notify.js';

// Tell followers once, the first time a job goes live
export const announceJob = async (job) => {
  if (job.followersNotified || job.status !== 'active') return;
  const company = await Company.findById(job.company).select('name isVerified');
  if (!company?.isVerified) return;
  await Job.updateOne({ _id: job._id }, { followersNotified: true });
  const followers = await User.find({ followedCompanies: company._id, isBlocked: false }).select('_id').lean();
  await notifyMany(followers.map((f) => f._id), { sender: job.postedBy, type: 'system', message: `${company.name} posted a new job: ${job.title}`, link: `/jobs/${job._id}` });
};
