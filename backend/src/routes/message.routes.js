import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as c from '../controllers/message.controller.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParam, message as v } from '../validators/index.js';

const sendLimiter = rateLimit({ windowMs: 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => String(req.user._id), message: { success: false, message: 'You are sending messages too fast', code: 'RATE_LIMITED' } });

const r = Router();
r.use(protect);
r.get('/threads', c.listThreads);
r.get('/unread-count', c.unreadCount);
r.get('/application/:id', validate({ params: idParam }), c.getThread);
r.post('/application/:id', sendLimiter, validate({ params: idParam, body: v.send }), c.sendMessage);
export default r;
