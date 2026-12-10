import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { emitToUser } from '../sockets/index.js';

export const notify = async ({ recipient, sender, type, message, link = '' }) => {
  if (!recipient) return null;
  const n = await Notification.create({ recipient, sender, type, message, link });
  emitToUser(recipient, 'notification', n.toJSON());
  return n;
};

export const notifyMany = (recipients, payload) =>
  Promise.all([...new Set(recipients.filter(Boolean).map(String))].map((recipient) => notify({ ...payload, recipient })));

export const notifyAdmins = async (payload) => {
  const admins = await User.find({ role: 'admin', isBlocked: false }).select('_id').lean();
  return notifyMany(admins.map((a) => a._id), payload);
};
