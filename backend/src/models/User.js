import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const { Schema } = mongoose;

const experienceSchema = new Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  company: { type: String, required: true, trim: true, maxlength: 120 },
  location: { type: String, trim: true, maxlength: 120 },
  startDate: { type: Date, required: true },
  endDate: Date,
  current: { type: Boolean, default: false },
  description: { type: String, trim: true, maxlength: 2000 },
});

const educationSchema = new Schema({
  institution: { type: String, required: true, trim: true, maxlength: 160 },
  degree: { type: String, required: true, trim: true, maxlength: 120 },
  fieldOfStudy: { type: String, trim: true, maxlength: 120 },
  startYear: { type: Number, min: 1950, max: 2100 },
  endYear: { type: Number, min: 1950, max: 2100 },
  grade: { type: String, trim: true, maxlength: 40 },
});

const otpSchema = new Schema(
  {
    codeHash: String,
    expiresAt: Date,
    attempts: { type: Number, default: 0 },
    sentAt: Date,
  },
  { _id: false },
);
const resetSchema = new Schema(
  { tokenHash: String, expiresAt: Date },
  { _id: false },
);

const userSchema = new Schema(
  {
    fullName: {
      type: String,
      required: [true, "Full name is required"],
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Please provide a valid email"],
    },
    password: { type: String, required: true, minlength: 8, select: false },
    role: {
      type: String,
      enum: ["jobseeker", "recruiter", "admin"],
      default: "jobseeker",
      index: true,
    },
    isVerified: { type: Boolean, default: false },
    isBlocked: { type: Boolean, default: false, index: true },

    // Recruiters belong to one company (kept in sync with Company.recruiters)
    company: {
      type: Schema.Types.ObjectId,
      ref: "Company",
      default: null,
      index: true,
    },

    profile: {
      headline: { type: String, trim: true, maxlength: 140 },
      bio: { type: String, trim: true, maxlength: 2000 },
      location: { type: String, trim: true, maxlength: 120 },
      skills: {
        type: [{ type: String, trim: true, maxlength: 40 }],
        default: [],
      },
      experience: { type: [experienceSchema], default: [] },
      education: { type: [educationSchema], default: [] },
      totalExperienceYears: { type: Number, default: 0, min: 0 }, // derived; powers ATS experience filter
      resumeUrl: String,
      resumeOriginalName: String,
      resumeSize: Number,
      resumeUpdatedAt: Date,
      avatarUrl: String,
      socialLinks: {
        linkedin: String,
        github: String,
        portfolio: String,
        twitter: String,
      },
    },

    savedJobs: [{ type: Schema.Types.ObjectId, ref: "Job" }],
    followedCompanies: [{ type: Schema.Types.ObjectId, ref: "Company" }],
    preferences: {
      emailApplicationUpdates: { type: Boolean, default: true },
      emailInterviews: { type: Boolean, default: true },
      emailJobAlerts: { type: Boolean, default: true },
      emailMessages: { type: Boolean, default: true },
      emailNewApplicants: { type: Boolean, default: false }, // recruiters
    },
    jobAlerts: {
      keywords: { type: [String], default: [] },
      location: { type: String, trim: true, default: "" },
      frequency: {
        type: String,
        enum: ["off", "daily", "weekly"],
        default: "off",
      },
      lastSentAt: Date,
    },

    // Auth internals (never returned by default)
    emailOtp: { type: otpSchema, select: false },
    passwordReset: { type: resetSchema, select: false },
    passwordChangedAt: Date,
    lastLoginAt: Date,
  },
  { timestamps: true },
);

userSchema.index({ fullName: "text", email: "text" });
userSchema.index({ "profile.skills": 1 });
userSchema.index({ "jobAlerts.frequency": 1 });

const YEAR_MS = 365.25 * 24 * 3600 * 1000;
export const computeExperienceYears = (experience = []) => {
  const total = experience.reduce((sum, e) => {
    const start = new Date(e.startDate).getTime();
    const end =
      e.current || !e.endDate ? Date.now() : new Date(e.endDate).getTime();
    return end > start ? sum + (end - start) / YEAR_MS : sum;
  }, 0);
  return Math.round(total * 10) / 10;
};

userSchema.pre("save", async function () {
  if (this.isModified("password")) {
    this.password = await bcrypt.hash(this.password, 12);
    if (!this.isNew) this.passwordChangedAt = new Date();
  }
  if (this.isModified("profile.experience")) {
    this.profile.totalExperienceYears = computeExperienceYears(
      this.profile.experience,
    );
  }
});

userSchema.methods.comparePassword = function (plain) {
  return bcrypt.compare(plain, this.password);
};

userSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.password;
    delete ret.__v;
    delete ret.emailOtp;
    delete ret.passwordReset;
    return ret;
  },
});

export default mongoose.model("User", userSchema);
