import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import { parseCookie } from "cookie";
import { env } from "../config/env.js";
import Session from "../models/Session.js";

let io;

export const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: { origin: env.ORIGINS, credentials: true },
  });

  io.use(async (socket, next) => {
    try {
      const cookies = parseCookie(socket.handshake.headers.cookie || "");
      const token = cookies.accessToken || socket.handshake.auth?.token;
      if (!token) return next(new Error("unauthorized"));
      const payload = jwt.verify(token, env.JWT_ACCESS_SECRET);
      if (
        !payload.sid ||
        !(await Session.exists({ _id: payload.sid, user: payload.id }))
      )
        return next(new Error("unauthorized"));
      socket.userId = payload.id;
      socket.sid = payload.sid;
      next();
    } catch {
      next(new Error("unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    socket.join(`user:${socket.userId}`);
    socket.join(`session:${socket.sid}`);
  });
  return io;
};

export const emitToUser = (userId, event, payload) =>
  io?.to(`user:${userId}`).emit(event, payload);

// Kick live sockets when a session is revoked
export const disconnectSession = (sid) =>
  io?.in(`session:${sid}`).disconnectSockets(true);
export const disconnectUser = (userId) =>
  io?.in(`user:${userId}`).disconnectSockets(true);
