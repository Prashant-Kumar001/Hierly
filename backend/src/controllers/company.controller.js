import Company from '../models/Company.js';
import Job from '../models/Job.js';
import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { uploadLogoBuffer } from '../utils/cloudinaryUpload.js';
import { escapeRegex, pageMeta, paginate, sameId } from '../services/access.js';
import { notify, notifyAdmins } from '../services/notify.js';

const myCompanyOrFail = async (user) => {
  if (!user.company) throw ApiError.notFound('You have not created a company yet');
  const company = await Company.findById(user.company);
  if (!company) throw ApiError.notFound('Company not found');
  return company;
};

export const createCompany = asyncHandler(async (req, res) => {
  if (req.user.company) throw ApiError.conflict('You already belong to a company', 'ALREADY_HAS_COMPANY');
  const company = await Company.create({ ...req.body, owner: req.user._id, recruiters: [req.user._id] });
  await User.updateOne({ _id: req.user._id }, { company: company._id });
  await notifyAdmins({ sender: req.user._id, type: 'system', message: `${company.name} is waiting for verification`, link: '/admin/companies' });
  res.status(201).json({ success: true, message: 'Company created. It will be visible to job seekers once an admin verifies it.', data: { company } });
});

export const getMyCompany = asyncHandler(async (req, res) => {
  const company = await myCompanyOrFail(req.user);
  await company.populate('recruiters', 'fullName email profile.avatarUrl');
  res.json({ success: true, data: { company } });
});

export const updateMyCompany = asyncHandler(async (req, res) => {
  const company = await myCompanyOrFail(req.user);
  if (!sameId(company.owner, req.user._id)) throw ApiError.forbidden('Only the company owner can edit company details');
  Object.assign(company, req.body);
  await company.save();
  res.json({ success: true, message: 'Company updated', data: { company } });
});

export const uploadLogo = asyncHandler(async (req, res) => {
  if (!req.file) throw ApiError.badRequest('Attach an image', 'NO_FILE');
  const company = await myCompanyOrFail(req.user);
  if (!sameId(company.owner, req.user._id)) throw ApiError.forbidden('Only the company owner can change the logo');
  const { url } = await uploadLogoBuffer(req.file.buffer, company._id);
  company.logoUrl = `${url}?v=${Date.now()}`;
  await company.save();
  res.json({ success: true, message: 'Logo updated', data: { company } });
});

export const addRecruiter = asyncHandler(async (req, res) => {
  const company = await myCompanyOrFail(req.user);
  if (!sameId(company.owner, req.user._id)) throw ApiError.forbidden('Only the company owner can add recruiters');
  const target = await User.findOne({ email: req.body.email, role: 'recruiter', isVerified: true });
  if (!target) throw ApiError.notFound('No verified recruiter account found with that email');
  if (target.company) throw ApiError.conflict('This recruiter already belongs to a company');
  target.company = company._id; await target.save();
  company.recruiters.addToSet(target._id); await company.save();
  await notify({ recipient: target._id, sender: req.user._id, type: 'system', message: `You were added to ${company.name}`, link: '/recruiter/dashboard' });
  await company.populate('recruiters', 'fullName email profile.avatarUrl');
  res.json({ success: true, message: 'Recruiter added', data: { company } });
});

export const removeRecruiter = asyncHandler(async (req, res) => {
  const company = await myCompanyOrFail(req.user);
  if (!sameId(company.owner, req.user._id)) throw ApiError.forbidden('Only the company owner can remove recruiters');
  if (sameId(req.params.id, company.owner)) throw ApiError.badRequest('The owner cannot be removed');
  company.recruiters.pull(req.params.id); await company.save();
  await User.updateOne({ _id: req.params.id, company: company._id }, { company: null });
  await company.populate('recruiters', 'fullName email profile.avatarUrl');
  res.json({ success: true, message: 'Recruiter removed', data: { company } });
});

// Public
export const getCompany = asyncHandler(async (req, res) => {
  const company = await Company.findById(req.params.id).select('-recruiters');
  const canSee = company && (company.isVerified || (req.user && (req.user.role === 'admin' || sameId(req.user.company, company._id))));
  if (!canSee) throw ApiError.notFound('Company not found');
  const [openJobs, followers] = await Promise.all([
    Job.countDocuments({ company: company._id, status: 'active', deadline: { $gte: new Date() } }),
    User.countDocuments({ followedCompanies: company._id }),
  ]);
  const isFollowing = !!req.user?.followedCompanies?.some((c) => String(c) === String(company._id));
  res.json({ success: true, data: { company, openJobs, followers, isFollowing } });
});

export const listCompanies = asyncHandler(async (req, res) => {
  const { q } = req.query;
  const { page, limit, skip } = paginate(req.query);
  const filter = { isVerified: true, ...(q && { name: { $regex: escapeRegex(q), $options: 'i' } }) };
  const [companies, total] = await Promise.all([
    Company.find(filter).select('name logoUrl industry location companySize').sort({ name: 1 }).skip(skip).limit(limit),
    Company.countDocuments(filter),
  ]);
  res.json({ success: true, data: { companies, pagination: pageMeta(page, limit, total) } });
});

export const toggleFollow = asyncHandler(async (req, res) => {
  const company = await Company.findOne({ _id: req.params.id, isVerified: true }).select('_id');
  if (!company) throw ApiError.notFound('Company not found');
  const following = req.user.followedCompanies.some((c) => String(c) === req.params.id);
  await User.updateOne({ _id: req.user._id }, following ? { $pull: { followedCompanies: company._id } } : { $addToSet: { followedCompanies: company._id } });
  res.json({ success: true, message: following ? 'Unfollowed' : 'Following. You will be notified about new jobs.', data: { isFollowing: !following } });
});

export const followedCompanies = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).populate('followedCompanies', 'name logoUrl industry location');
  const ids = user.followedCompanies.map((c) => c._id);
  const counts = await Job.aggregate([{ $match: { company: { $in: ids }, status: 'active', deadline: { $gte: new Date() } } }, { $group: { _id: '$company', n: { $sum: 1 } } }]);
  const map = new Map(counts.map((c) => [String(c._id), c.n]));
  res.json({ success: true, data: { companies: user.followedCompanies.map((c) => ({ ...c.toJSON(), openJobs: map.get(String(c._id)) || 0 })) } });
});
