import mongoose from 'mongoose';

const { Schema } = mongoose;

const companySchema = new Schema(
  {
    name: { type: String, required: [true, 'Company name is required'], trim: true, minlength: 2, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 5000 },
    website: { type: String, trim: true, match: [/^https?:\/\/.+/i, 'Website must start with http:// or https://'] },
    industry: { type: String, trim: true, maxlength: 80 },
    companySize: { type: String, enum: ['1-10', '11-50', '51-200', '201-500', '501-1000', '1000+'], default: '1-10' },
    location: { type: String, trim: true, maxlength: 120 },
    logoUrl: String,
    isVerified: { type: Boolean, default: false, index: true }, // approved by Admin
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    recruiters: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

// Case-insensitive uniqueness ("Acme" == "acme")
companySchema.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });
companySchema.index({ name: 'text', industry: 'text' });

companySchema.set('toJSON', { transform: (_d, r) => { delete r.__v; return r; } });

export default mongoose.model('Company', companySchema);
