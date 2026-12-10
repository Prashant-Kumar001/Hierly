import { Router } from 'express';
import * as c from '../controllers/notification.controller.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { common, idParam } from '../validators/index.js';

const r = Router();
r.use(protect);
r.get('/', validate({ query: common.page }), c.listNotifications);
r.patch('/read-all', c.markAllRead);
r.patch('/:id/read', validate({ params: idParam }), c.markRead);
r.delete('/:id', validate({ params: idParam }), c.deleteNotification);
export default r;
