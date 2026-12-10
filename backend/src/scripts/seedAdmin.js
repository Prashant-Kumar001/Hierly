import mongoose from "mongoose";
import { env } from "../config/env.js";
import User from "../models/User.js";

await mongoose.connect(env.MONGODB_URI);
const email = (process.env.ADMIN_EMAIL || "admin@hirely.app").toLowerCase();
const existing = await User.findOne({ email });
if (existing) {
  console.log(`Admin already exists: ${email}`);
} else {
  await User.create({
    fullName: process.env.ADMIN_NAME || "Platform Admin",
    email,
    password: process.env.ADMIN_PASSWORD || "Admin@12345",
    role: "admin",
    isVerified: true,
  });
  console.log(`Admin created: ${email}`);
}
await Promise.all(
  mongoose.modelNames().map((m) => mongoose.model(m).syncIndexes()),
);
console.log("Indexes synced");
await mongoose.disconnect();
