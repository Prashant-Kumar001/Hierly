import path from "path";
import Application from "../models/Application.js";
import Resume from "../models/Resume.js";
import User from "../models/User.js";
import { ApiError } from "../utils/ApiError.js";

export const resumePath = (id) => `/files/resumes/${id}`;
const isOwnResume = (p) =>
  typeof p === "string" && p.startsWith("/files/resumes/");

const cleanName = (name = "resume.pdf") =>
  path
    .basename(name)
    .replace(/[^\w.\- ()]+/g, "_")
    .slice(0, 120) || "resume.pdf";

// Validates the bytes (not just the client-declared mime type) and stores the PDF
export const storeResume = async (user, file) => {
  if (!file?.buffer?.length)
    throw ApiError.badRequest("Attach a PDF resume", "NO_FILE");
  if (file.buffer.subarray(0, 5).toString("latin1") !== "%PDF-")
    throw ApiError.badRequest("That file is not a valid PDF", "INVALID_PDF");
  return Resume.create({
    owner: user._id,
    filename: cleanName(file.originalname),
    size: file.buffer.length,
    data: file.buffer,
  });
};

// Old resumes are deleted only when nothing (profile or any application) still points at them
export const deleteResumeIfUnused = async (p) => {
  if (!isOwnResume(p)) return;
  const [inApp, inProfile] = await Promise.all([
    Application.exists({ resumeUrl: p }),
    User.exists({ "profile.resumeUrl": p }),
  ]);
  if (!inApp && !inProfile) await Resume.deleteOne({ _id: p.split("/").pop() });
};
