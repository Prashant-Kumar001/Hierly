import mongoose from 'mongoose';
import Job from '../models/Job.js';
import Application, { APPLICATION_STATUSES } from '../models/Application.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const recruiterAnalytics = asyncHandler(async (req, res) => {
  const companyId = new mongoose.Types.ObjectId(req.user.company);
  const since = new Date(Date.now() - 30 * 864e5);

  const [jobs, perJob, pipeline, daily] = await Promise.all([
    Job.aggregate([{ $match: { company: companyId } }, { $group: { _id: '$status', count: { $sum: 1 }, views: { $sum: '$viewsCount' } } }]),
    Job.aggregate([
      { $match: { company: companyId } }, { $sort: { createdAt: -1 } }, { $limit: 10 },
      { $lookup: { from: 'applications', localField: '_id', foreignField: 'job', pipeline: [{ $count: 'n' }], as: 'ac' } },
      { $project: { title: 1, status: 1, views: '$viewsCount', applicants: { $ifNull: [{ $first: '$ac.n' }, 0] } } },
    ]),
    Application.aggregate([
      { $lookup: { from: 'jobs', localField: 'job', foreignField: '_id', as: 'j', pipeline: [{ $project: { company: 1 } }] } },
      { $match: { 'j.company': companyId } }, { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Application.aggregate([
      { $match: { createdAt: { $gte: since } } },
      { $lookup: { from: 'jobs', localField: 'job', foreignField: '_id', as: 'j', pipeline: [{ $project: { company: 1 } }] } },
      { $match: { 'j.company': companyId } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } }, { $sort: { _id: 1 } },
    ]),
  ]);

  const totalViews = jobs.reduce((s, j) => s + j.views, 0);
  const pipelineCounts = Object.fromEntries(APPLICATION_STATUSES.map((s) => [s, 0]));
  pipeline.forEach((p) => { pipelineCounts[p._id] = p.count; });
  const totalApplications = Object.values(pipelineCounts).reduce((a, b) => a + b, 0);

  res.json({ success: true, data: {
    totals: {
      jobs: jobs.reduce((s, j) => s + j.count, 0),
      activeJobs: jobs.find((j) => j._id === 'active')?.count || 0,
      views: totalViews, applications: totalApplications,
      conversionRate: totalViews ? Math.round((totalApplications / totalViews) * 1000) / 10 : 0, // % of views that became applications
      hireRate: totalApplications ? Math.round((pipelineCounts.hired / totalApplications) * 1000) / 10 : 0,
    },
    applicantsPerJob: perJob, pipeline: pipelineCounts,
    applicationsOverTime: daily.map((d) => ({ date: d._id, count: d.count })),
  } });
});
