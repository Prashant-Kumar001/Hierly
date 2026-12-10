import cron from 'node-cron';
import Job from '../models/Job.js';
import User from '../models/User.js';
import { emails } from '../utils/email.js';
import { escapeRegex } from '../services/access.js';
import { notify } from '../services/notify.js';

const PERIOD = { daily: 864e5, weekly: 7 * 864e5 };

export const closeExpiredJobs = async () => {
  const r = await Job.updateMany({ status: 'active', deadline: { $lt: new Date() } }, { status: 'closed' });
  if (r.modifiedCount) console.log(`[cron] closed ${r.modifiedCount} expired job(s)`);
};

export const sendJobAlerts = async () => {
  const users = await User.find({ role: 'jobseeker', isBlocked: false, isVerified: true, 'jobAlerts.frequency': { $in: ['daily', 'weekly'] }, 'jobAlerts.keywords.0': { $exists: true } })
    .select('fullName email jobAlerts preferences');
  let sent = 0;
  for (const u of users) {
    const { frequency, keywords, location, lastSentAt } = u.jobAlerts;
    const period = PERIOD[frequency];
    if (lastSentAt && Date.now() - lastSentAt.getTime() < period * 0.9) continue; // not due yet
    const since = lastSentAt || new Date(Date.now() - period);

    const kw = keywords.map((k) => new RegExp(escapeRegex(k), 'i'));
    const jobs = await Job.find({
      status: 'active', deadline: { $gte: new Date() }, createdAt: { $gt: since },
      ...(location && { location: { $regex: escapeRegex(location), $options: 'i' } }),
      $or: [{ title: { $in: kw } }, { skills: { $in: kw } }, { category: { $in: kw } }],
    }).sort({ createdAt: -1 }).limit(10).select('title location company').populate({ path: 'company', select: 'name isVerified' });

    const matching = jobs.filter((j) => j.company?.isVerified).map((j) => ({ _id: j._id, title: j.title, location: j.location, companyName: j.company.name }));
    await User.updateOne({ _id: u._id }, { 'jobAlerts.lastSentAt': new Date() });
    if (!matching.length) continue;
    if (u.preferences?.emailJobAlerts !== false) await emails.jobAlert(u.email, u.fullName, matching);
    await notify({ recipient: u._id, type: 'system', message: `${matching.length} new job${matching.length > 1 ? 's' : ''} match your alert`, link: `/jobs?q=${encodeURIComponent(keywords[0])}` });
    sent += 1;
  }
  if (sent) console.log(`[cron] sent ${sent} job alert digest(s)`);
};

export const startSchedulers = () => {
  cron.schedule('30 0 * * *', () => closeExpiredJobs().catch(console.error));  // 00:30 daily
  cron.schedule('0 8 * * *', () => sendJobAlerts().catch(console.error));      // 08:00 daily (weekly users handled by period check)
  console.log('[cron] schedulers started');
};
