export const EXPERIENCE_LEVELS = ['Fresher', '1-3 yrs', '3-5 yrs', '5+ yrs'];
export const WORK_MODES = ['Onsite', 'Remote', 'Hybrid'];
export const JOB_TYPES = ['Full-time', 'Part-time', 'Contract', 'Internship'];
export const COMPANY_SIZES = ['1-10', '11-50', '51-200', '201-500', '501-1000', '1000+'];
export const CATEGORIES = ['Engineering', 'Design', 'Product', 'Marketing', 'Sales', 'Data', 'Operations', 'Finance', 'Human Resources', 'Customer Support', 'Other'];

export const STATUS_FLOW = ['applied', 'viewed', 'shortlisted', 'interview_scheduled', 'hired'];
export const STATUS_LABEL = { applied: 'Applied', viewed: 'Viewed', shortlisted: 'Shortlisted', interview_scheduled: 'Interview', rejected: 'Rejected', hired: 'Hired' };
export const STATUS_STYLE = {
  applied: 'bg-slate-500/15 text-slate-600 dark:text-slate-300',
  viewed: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  shortlisted: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  interview_scheduled: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  hired: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  rejected: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  active: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  closed: 'bg-slate-500/15 text-slate-600 dark:text-slate-300',
  draft: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
};
// legal next steps, mirrors the backend rules
export const NEXT_STATUS = {
  applied: ['shortlisted', 'rejected'], viewed: ['shortlisted', 'rejected'], shortlisted: ['interview_scheduled', 'rejected'],
  interview_scheduled: ['hired', 'rejected'], rejected: ['shortlisted'], hired: [],
};
