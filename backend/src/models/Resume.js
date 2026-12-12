import mongoose from "mongoose";

const { Schema } = mongoose;

// PDF resumes live in MongoDB (<= 5 MB each) and are served through an authenticated endpoint,
// so they are private and do not depend on a third-party file host's PDF delivery rules.
const resumeSchema = new Schema(
  {
    owner: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    filename: { type: String, required: true, maxlength: 160 },
    size: { type: Number, required: true },
    mime: { type: String, default: "application/pdf" },
    data: { type: Buffer, required: true, select: false },
  },
  { timestamps: true },
);

export default mongoose.model("Resume", resumeSchema);
