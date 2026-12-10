import Job from '../models/Job.js';
import { ApiError } from '../utils/ApiError.js';

export const sameId = (a, b) => a && b && String(a._id || a) === String(b._id || b);

// Is this user a recruiter of the company that owns the job (or an admin)?
export const canManageJob = (user, job) => user.role === 'admin' || (user.role === 'recruiter' && sameId(user.company, job.company));

export const getManagedJob = async (jobId, user, select) => {
  const job = await Job.findById(jobId).select(select);
  if (!job) throw ApiError.notFound('Job not found');
  if (!canManageJob(user, job)) throw ApiError.forbidden('You cannot manage this job');
  return job;
};

export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const toList = (v) => (v == null || v === '' ? [] : Array.isArray(v) ? v : String(v).split(',').map((s) => s.trim()).filter(Boolean));
export const paginate = ({ page = 1, limit = 10 }) => ({ page: +page, limit: +limit, skip: (+page - 1) * +limit });
export const pageMeta = (page, limit, total) => ({ page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) });
