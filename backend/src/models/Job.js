import mongoose from 'mongoose';

const { Schema } = mongoose;

const jobSchema = new Schema(
  {
    title: { type: String, required: [true, 'Job title is required'], trim: true, minlength: 3, maxlength: 140 },
    description: { type: String, required: [true, 'Description is required'], trim: true, minlength: 30, maxlength: 10000 },
    requirements: { type: [String], default: [] },
    responsibilities: { type: [String], default: [] },
    benefits: { type: [String], default: [] },
    skills: { type: [{ type: String, trim: true, maxlength: 40 }], default: [] }, // tags used for related jobs
    category: { type: String, trim: true, maxlength: 80, index: true },
    salaryRange: {
      min: { type: Number, min: 0 },
      max: { type: Number, min: 0 },
      currency: { type: String, default: 'INR', uppercase: true, maxlength: 3 },
    },
    experienceLevel: { type: String, enum: ['Fresher', '1-3 yrs', '3-5 yrs', '5+ yrs'], required: true },
    location: { type: String, required: true, trim: true, maxlength: 120 },
    workMode: { type: String, enum: ['Onsite', 'Remote', 'Hybrid'], required: true },
    jobType: { type: String, enum: ['Full-time', 'Part-time', 'Contract', 'Internship'], required: true },
    openings: { type: Number, default: 1, min: 1, max: 1000 },
    deadline: { type: Date, required: [true, 'Application deadline is required'] },
    status: { type: String, enum: ['active', 'closed', 'draft'], default: 'draft' },
    viewsCount: { type: Number, default: 0, min: 0 },
    company: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
    postedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },

    screeningQuestions: {
      type: [new Schema({ question: { type: String, required: true, trim: true, maxlength: 200 }, required: { type: Boolean, default: false } }, { _id: false })],
      default: [],
      validate: [(v) => v.length <= 5, 'You can add at most 5 screening questions'],
    },
    followersNotified: { type: Boolean, default: false },

    // Moderation
    reportsCount: { type: Number, default: 0 },
    isFlagged: { type: Boolean, default: false },
    reports: { type: [{ user: { type: Schema.Types.ObjectId, ref: 'User' }, reason: String, createdAt: { type: Date, default: Date.now } }], select: false },
  },
  { timestamps: true }
);

jobSchema.pre('validate', function (next) {
  const { min, max } = this.salaryRange || {};
  if (min != null && max != null && max < min) this.invalidate('salaryRange.max', 'Maximum salary must be greater than or equal to minimum');
  next();
});

// Full-text search (weighted)
jobSchema.index(
  { title: 'text', description: 'text', skills: 'text', category: 'text', location: 'text' },
  { weights: { title: 10, skills: 6, category: 4, location: 3, description: 1 }, name: 'job_text_idx' }
);
jobSchema.index({ status: 1, deadline: 1, createdAt: -1 });
jobSchema.index({ company: 1, status: 1, createdAt: -1 });
jobSchema.index({ workMode: 1, jobType: 1, experienceLevel: 1 });
jobSchema.index({ location: 1 });
jobSchema.index({ skills: 1 });
jobSchema.index({ viewsCount: -1 });
jobSchema.index({ 'salaryRange.max': -1 });
jobSchema.index({ isFlagged: 1, reportsCount: -1 });

jobSchema.set('toJSON', { transform: (_d, r) => { delete r.__v; return r; } });

export default mongoose.model('Job', jobSchema);
