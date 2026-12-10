import mongoose from 'mongoose';

const { Schema } = mongoose;

const messageSchema = new Schema(
  {
    application: { type: Schema.Types.ObjectId, ref: 'Application', required: true },
    sender: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    recipient: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    body: { type: String, required: true, trim: true, minlength: 1, maxlength: 2000 },
    readAt: Date,
  },
  { timestamps: true }
);

messageSchema.index({ application: 1, createdAt: 1 });
messageSchema.index({ recipient: 1, readAt: 1 });
messageSchema.index({ sender: 1, createdAt: -1 });

messageSchema.set('toJSON', { transform: (_d, r) => { delete r.__v; return r; } });

export default mongoose.model('Message', messageSchema);
