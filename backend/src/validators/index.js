import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
export const idParam = z.object({ id: objectId });
export const jobIdParam = z.object({ jobId: objectId });

const password = z.string().min(8, 'Password must be at least 8 characters')
  .regex(/[A-Za-z]/, 'Password must contain a letter').regex(/\d/, 'Password must contain a number');
const email = z.string().trim().toLowerCase().email('Enter a valid email');

export const auth = {
  signup: z.object({ fullName: z.string().trim().min(2).max(80), email, password, role: z.enum(['jobseeker', 'recruiter']).default('jobseeker') }),
  verifyEmail: z.object({ email, otp: z.string().length(6, 'Enter the 6-digit code') }),
  email: z.object({ email }),
  login: z.object({ email, password: z.string().min(1, 'Password is required') }),
  resetPassword: z.object({ password }),
  changePassword: z.object({ currentPassword: z.string().min(1), newPassword: password }),
};

const optUrl = z.union([z.literal(''), z.string().trim().url('Enter a valid URL')]).optional();
const optStr = (max) => z.string().trim().max(max).optional().or(z.literal(''));

export const user = {
  profile: z.object({
    fullName: z.string().trim().min(2).max(80).optional(),
    headline: optStr(140), bio: optStr(2000), location: optStr(120),
    skills: z.array(z.string().trim().min(1).max(40)).max(50).optional(),
    experience: z.array(z.object({
      title: z.string().trim().min(1).max(120), company: z.string().trim().min(1).max(120), location: optStr(120),
      startDate: z.coerce.date(), endDate: z.coerce.date().optional().nullable(), current: z.boolean().optional(), description: optStr(2000),
    })).max(30).optional(),
    education: z.array(z.object({
      institution: z.string().trim().min(1).max(160), degree: z.string().trim().min(1).max(120), fieldOfStudy: optStr(120),
      startYear: z.coerce.number().int().min(1950).max(2100).optional(), endYear: z.coerce.number().int().min(1950).max(2100).optional(), grade: optStr(40),
    })).max(15).optional(),
    socialLinks: z.object({ linkedin: optUrl, github: optUrl, portfolio: optUrl, twitter: optUrl }).optional(),
  }),
  alerts: z.object({
    keywords: z.array(z.string().trim().min(1).max(40)).max(10),
    location: optStr(120),
    frequency: z.enum(['off', 'daily', 'weekly']),
  }),
};

export const company = {
  create: z.object({
    name: z.string().trim().min(2).max(120), description: optStr(5000), website: z.string().trim().url().optional().or(z.literal('')),
    industry: optStr(80), companySize: z.enum(['1-10', '11-50', '51-200', '201-500', '501-1000', '1000+']).optional(), location: optStr(120),
  }),
  addRecruiter: z.object({ email }),
};

const strList = z.array(z.string().trim().min(1).max(300)).max(30).default([]);
const jobBase = z.object({
  title: z.string().trim().min(3).max(140),
  description: z.string().trim().min(30, 'Description should be at least 30 characters').max(10000),
  requirements: strList, responsibilities: strList, benefits: strList,
  skills: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  category: z.string().trim().max(80).optional(),
  salaryRange: z.object({ min: z.coerce.number().min(0).optional(), max: z.coerce.number().min(0).optional(), currency: z.string().length(3).optional() }).optional(),
  experienceLevel: z.enum(['Fresher', '1-3 yrs', '3-5 yrs', '5+ yrs']),
  location: z.string().trim().min(2).max(120),
  workMode: z.enum(['Onsite', 'Remote', 'Hybrid']),
  jobType: z.enum(['Full-time', 'Part-time', 'Contract', 'Internship']),
  openings: z.coerce.number().int().min(1).max(1000).default(1),
  deadline: z.coerce.date(),
  screeningQuestions: z.array(z.object({ question: z.string().trim().min(3).max(200), required: z.boolean().default(false) })).max(5).default([]),
  status: z.enum(['active', 'closed', 'draft']).default('draft'),
});
const salaryOk = (v) => !v.salaryRange || v.salaryRange.min == null || v.salaryRange.max == null || v.salaryRange.max >= v.salaryRange.min;
export const job = {
  create: jobBase.refine(salaryOk, { message: 'Maximum salary must be >= minimum', path: ['salaryRange', 'max'] })
    .refine((v) => v.status === 'draft' || v.deadline.getTime() > Date.now(), { message: 'Deadline must be in the future', path: ['deadline'] }),
  update: jobBase.partial().refine(salaryOk, { message: 'Maximum salary must be >= minimum', path: ['salaryRange', 'max'] }),
  status: z.object({ status: z.enum(['active', 'closed', 'draft']) }),
  report: z.object({ reason: z.string().trim().min(5, 'Tell us what is wrong').max(300) }),
  search: z.object({
    q: z.string().trim().max(100).optional(), location: z.string().trim().max(100).optional(),
    workMode: z.string().optional(), jobType: z.string().optional(), experienceLevel: z.string().optional(),
    category: z.string().optional(), company: z.string().regex(/^[a-f\d]{24}$/i).optional(),
    salaryMin: z.coerce.number().min(0).optional(), salaryMax: z.coerce.number().min(0).optional(),
    sort: z.enum(['latest', 'salary_high', 'most_viewed', 'relevance']).default('latest'),
    page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(50).default(10),
  }),
  mine: z.object({
    status: z.enum(['active', 'closed', 'draft']).optional(), q: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(50).default(10),
  }),
};

const STATUSES = ['applied', 'viewed', 'shortlisted', 'interview_scheduled', 'rejected', 'hired'];
export const application = {
  apply: z.object({
    coverLetter: z.string().trim().max(3000).optional().default(''),
    // multipart form sends answers as a JSON string
    answers: z.preprocess((v) => { if (typeof v !== 'string') return v ?? []; try { return JSON.parse(v); } catch { return []; } },
      z.array(z.object({ question: z.string().max(200), answer: z.string().trim().max(1000) })).max(5)).default([]),
  }),
  bulk: z.object({ ids: z.array(z.string().regex(/^[a-f\d]{24}$/i)).min(1).max(100), status: z.enum(['viewed', 'shortlisted', 'rejected']) }),
  exportQuery: z.object({ status: z.enum(STATUSES).optional() }),
  mine: z.object({ status: z.enum(STATUSES).optional(), page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(50).default(10) }),
  applicants: z.object({
    status: z.enum(STATUSES).optional(), experienceLevel: z.enum(['Fresher', '1-3 yrs', '3-5 yrs', '5+ yrs']).optional(),
    skills: z.string().optional(), q: z.string().trim().max(80).optional(),
    page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(50).default(10),
  }),
  status: z.object({
    status: z.enum(STATUSES.filter((s) => s !== 'applied')),
    interviewDetails: z.object({
      date: z.coerce.date(), time: z.string().trim().min(1).max(20), meetingLink: z.string().trim().url('Enter a valid meeting link'), notes: z.string().trim().max(1000).optional(),
    }).optional(),
  }).refine((v) => v.status !== 'interview_scheduled' || v.interviewDetails, { message: 'Interview details are required', path: ['interviewDetails'] }),
  notes: z.object({ recruiterNotes: z.string().trim().max(3000).optional(), rating: z.coerce.number().int().min(0).max(5).optional() })
    .refine((v) => v.recruiterNotes !== undefined || v.rating !== undefined, { message: 'Nothing to update' }),
};

export const message = {
  send: z.object({ body: z.string().trim().min(1, 'Write a message').max(2000) }),
};

export const insights = z.object({ currency: z.string().length(3).default('INR'), category: z.string().trim().max(80).optional(), location: z.string().trim().max(100).optional() });

export const account = {
  preferences: z.object({
    emailApplicationUpdates: z.boolean().optional(), emailInterviews: z.boolean().optional(), emailJobAlerts: z.boolean().optional(),
    emailMessages: z.boolean().optional(), emailNewApplicants: z.boolean().optional(),
  }),
  deleteAccount: z.object({ password: z.string().min(1, 'Password is required'), confirm: z.literal('DELETE', { errorMap: () => ({ message: 'Type DELETE to confirm' }) }) }),
};

export const common = {
  announce: z.object({ message: z.string().trim().min(5).max(250), audience: z.enum(['all', 'jobseeker', 'recruiter']).default('all'), link: z.string().trim().max(200).optional(), sendEmail: z.boolean().default(false) }),
  audit: z.object({ action: z.string().trim().max(60).optional(), page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20) }),
  page: z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(50).default(15), unread: z.enum(['true', 'false']).optional() }),
  adminUsers: z.object({
    q: z.string().trim().max(80).optional(), role: z.enum(['jobseeker', 'recruiter', 'admin']).optional(), blocked: z.enum(['true', 'false']).optional(),
    page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(50).default(15),
  }),
  adminCompanies: z.object({
    verified: z.enum(['true', 'false']).optional(), q: z.string().trim().max(80).optional(),
    page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(50).default(15),
  }),
  adminJobs: z.object({
    flagged: z.enum(['true', 'false']).optional(), status: z.enum(['active', 'closed', 'draft']).optional(), q: z.string().trim().max(80).optional(),
    page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(50).default(15),
  }),
  verifyCompany: z.object({ approved: z.boolean() }),
  block: z.object({ blocked: z.boolean() }),
};
