import mongoose from "mongoose";

const { Schema } = mongoose;

// One document per signed-in browser/device. Deleting it signs that device out immediately
// (access tokens carry the session id and are checked against this collection).
const sessionSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    tokenHash: { type: String, required: true }, // hash of the current refresh token
    prevTokenHash: String, // previous token, accepted briefly to survive parallel tabs
    rotatedAt: Date,
    userAgent: String,
    browser: String,
    os: String,
    device: {
      type: String,
      enum: ["desktop", "mobile", "tablet"],
      default: "desktop",
    },
    ip: String,
    lastUsedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true, index: { expires: 0 } }, // TTL: removed when the refresh token would expire
  },
  { timestamps: true },
);

export default mongoose.model("Session", sessionSchema);
