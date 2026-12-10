import { Router } from 'express';
import * as c from '../controllers/application.controller.js';
import { protect } from '../middleware/auth.js';
import { authorize, requireCompany } from '../middleware/role.js';
import { uploadResume } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { application as v, idParam, jobIdParam } from '../validators/index.js';

const r = Router();
r.use(protect);
const recruiter = [authorize('recruiter', 'admin'), requireCompany];

// Job seeker
r.post('/jobs/:jobId', authorize('jobseeker'), uploadResume.single('resume'), validate({ params: jobIdParam, body: v.apply }), c.applyToJob);
r.get('/mine', authorize('jobseeker'), validate({ query: v.mine }), c.myApplications);
r.delete('/:id', authorize('jobseeker'), validate({ params: idParam }), c.withdrawApplication);

r.get('/interviews/upcoming', c.upcomingInterviews);

// Recruiter ATS
r.get('/jobs/:jobId/applicants', ...recruiter, validate({ params: jobIdParam, query: v.applicants }), c.jobApplicants);
r.patch('/bulk-status', ...recruiter, validate({ body: v.bulk }), c.bulkStatus);
r.get('/jobs/:jobId/export', ...recruiter, validate({ params: jobIdParam, query: v.exportQuery }), c.exportApplicants);
r.patch('/:id/status', ...recruiter, validate({ params: idParam, body: v.status }), c.updateStatus);
r.patch('/:id/notes', ...recruiter, validate({ params: idParam, body: v.notes }), c.updateNotes);

// Shared (applicant or the company's recruiters)
r.get('/:id', validate({ params: idParam }), c.getApplication);
export default r;
