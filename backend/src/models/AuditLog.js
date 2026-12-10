import mongoose from 'mongoose';

const { Schema } = mongoose;

// Immutable trail of admin actions (who did what, to whom)
const auditSchema = new Schema(
  {
    actor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, required: true, index: true }, // e.g. company.verify, user.block
    targetType: { type: String, enum: ['user', 'company', 'job', 'system'], required: true },
    targetId: { type: Schema.Types.ObjectId },
    summary: { type: String, maxlength: 300 },
    meta: Schema.Types.Mixed,
    ip: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
auditSchema.index({ createdAt: -1 });
auditSchema.index({ targetType: 1, targetId: 1 });

auditSchema.set('toJSON', { transform: (_d, r) => { delete r.__v; return r; } });
export default mongoose.model('AuditLog', auditSchema);
