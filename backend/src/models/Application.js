import mongoose from 'mongoose';

const { Schema } = mongoose;
export const APPLICATION_STATUSES = ['applied', 'viewed', 'shortlisted', 'interview_scheduled', 'rejected', 'hired'];

const applicationSchema = new Schema(
  {
    job: { type: Schema.Types.ObjectId, ref: 'Job', required: true },
    applicant: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    coverLetter: { type: String, trim: true, maxlength: 3000, default: '' },
    resumeUrl: { type: String, required: [true, 'A resume is required'] },
    status: { type: String, enum: APPLICATION_STATUSES, default: 'applied' },
    answers: { type: [new Schema({ question: String, answer: { type: String, maxlength: 1000, default: '' } }, { _id: false })], default: [] },
    rating: { type: Number, min: 0, max: 5, default: 0, select: false }, // recruiter scorecard, private
    recruiterNotes: { type: String, trim: true, maxlength: 3000, default: '', select: false }, // private to recruiters
    interviewDetails: {
      date: Date,
      time: String,
      meetingLink: { type: String, match: [/^https?:\/\/.+/i, 'Meeting link must be a valid URL'] },
      notes: { type: String, maxlength: 1000 },
    },
    statusHistory: {
      type: [{ status: { type: String, enum: APPLICATION_STATUSES }, updatedAt: { type: Date, default: Date.now }, _id: false }],
      default: [],
    },
  },
  { timestamps: true }
);

applicationSchema.index({ job: 1, applicant: 1 }, { unique: true }); // duplicate prevention
applicationSchema.index({ applicant: 1, createdAt: -1 });
applicationSchema.index({ job: 1, status: 1, createdAt: -1 });

applicationSchema.set('toJSON', { transform: (_d, r) => { delete r.__v; return r; } });

export default mongoose.model('Application', applicationSchema);
