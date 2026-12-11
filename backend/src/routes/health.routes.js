import { Router } from "express";
import mongoose from "mongoose";

const DB_STATES = ["disconnected", "connected", "connecting", "disconnecting"];

const snapshot = () => ({
  status: "ok",
  uptime: Math.round(process.uptime()),
  time: new Date().toISOString(),
  db: DB_STATES[mongoose.connection.readyState] ?? "unknown",
  env: process.env.NODE_ENV || "development",
});

const r = Router();
r.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

// Liveness: the process is up. Use for uptime pings and the host's health check.
r.get("/", (_req, res) => res.json({ success: true, ...snapshot() }));
r.head("/", (_req, res) => res.sendStatus(200));

// Readiness: the database answers a ping. Returns 503 otherwise.
r.get("/ready", async (_req, res) => {
  try {
    if (mongoose.connection.readyState !== 1)
      throw new Error("db not connected");
    await mongoose.connection.db.admin().ping();
    res.json({ success: true, ready: true, ...snapshot() });
  } catch {
    res
      .status(503)
      .json({
        success: false,
        ready: false,
        ...snapshot(),
        status: "unavailable",
      });
  }
});

export default r;
