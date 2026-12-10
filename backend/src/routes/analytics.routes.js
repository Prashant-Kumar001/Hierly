import { Router } from 'express';
import { recruiterAnalytics } from '../controllers/analytics.controller.js';
import { protect } from '../middleware/auth.js';
import { authorize, requireCompany } from '../middleware/role.js';

const r = Router();
r.get('/recruiter', protect, authorize('recruiter'), requireCompany, recruiterAnalytics);
export default r;
