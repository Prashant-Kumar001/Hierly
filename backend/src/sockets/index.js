import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import { parseCookie } from "cookie";
import { env } from "../config/env.js";

let io;

const parse = (header = "") =>
  Object.fromEntries(
    header
      .split(";")
      .map((c) => c.trim())
      .filter(Boolean)
      .map((c) => {
        const i = c.indexOf("=");
        const key = c.slice(0, i);
        const val = c.slice(i + 1);
        try {
          return [key, decodeURIComponent(val)];
        } catch {
          return [key, val];
        }
      }),
  );

export const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: { origin: env.ORIGINS, credentials: true },
  });

  io.use((socket, next) => {
    try {
      const cookies = parseCookie(socket.handshake.headers.cookie || "");
      const token = cookies.accessToken || socket.handshake.auth?.token;
      if (!token) return next(new Error("unauthorized"));
      socket.userId = jwt.verify(token, env.JWT_ACCESS_SECRET).id;
      next();
    } catch {
      next(new Error("unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    socket.join(`user:${socket.userId}`);
  });
  return io;
};

export const emitToUser = (userId, event, payload) =>
  io?.to(`user:${userId}`).emit(event, payload);
