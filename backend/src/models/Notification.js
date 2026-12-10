import mongoose from 'mongoose';

const { Schema } = mongoose;

const notificationSchema = new Schema(
  {
    recipient: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    sender: { type: Schema.Types.ObjectId, ref: 'User' },
    type: { type: String, enum: ['application_update', 'new_applicant', 'interview', 'message', 'system'], required: true },
    message: { type: String, required: true, maxlength: 300 },
    link: { type: String, default: '' },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true }
);

notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 }); // auto-clean after 90 days

notificationSchema.set('toJSON', { transform: (_d, r) => { delete r.__v; return r; } });

export default mongoose.model('Notification', notificationSchema);
