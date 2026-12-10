import AuditLog from '../models/AuditLog.js';

export const audit = (req, action, targetType, targetId, summary, meta) =>
  AuditLog.create({ actor: req.user._id, action, targetType, targetId, summary, meta, ip: req.ip }).catch((e) => console.error('audit failed', e.message));
