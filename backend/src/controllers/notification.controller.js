import Notification from '../models/Notification.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { pageMeta, paginate } from '../services/access.js';

export const listNotifications = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const filter = { recipient: req.user._id, ...(req.query.unread === 'true' && { isRead: false }) };
  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('sender', 'fullName profile.avatarUrl'),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipient: req.user._id, isRead: false }),
  ]);
  res.json({ success: true, data: { notifications, unreadCount, pagination: pageMeta(page, limit, total) } });
});

export const markRead = asyncHandler(async (req, res) => {
  const n = await Notification.findOneAndUpdate({ _id: req.params.id, recipient: req.user._id }, { isRead: true }, { new: true });
  if (!n) throw ApiError.notFound('Notification not found');
  res.json({ success: true, data: { notification: n } });
});

export const markAllRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ recipient: req.user._id, isRead: false }, { isRead: true });
  res.json({ success: true, message: 'All notifications marked as read' });
});

export const deleteNotification = asyncHandler(async (req, res) => {
  const r = await Notification.deleteOne({ _id: req.params.id, recipient: req.user._id });
  if (!r.deletedCount) throw ApiError.notFound('Notification not found');
  res.json({ success: true, message: 'Notification removed' });
});
