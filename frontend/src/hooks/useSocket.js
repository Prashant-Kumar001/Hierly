import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { io } from "socket.io-client";
import toast from "react-hot-toast";
import { API_URL, SOCKET_URL } from "../config";
import { api } from "../api/rtk";

const viewingThread = (applicationId) => {
  const { pathname, search } = window.location;
  return (
    pathname === "/messages" &&
    new URLSearchParams(search).get("app") === String(applicationId) &&
    document.visibilityState === "visible"
  );
};

export const useSocket = (userId) => {
  const dispatch = useDispatch();
  useEffect(() => {
    if (!userId) return undefined;
    const socket = io(SOCKET_URL, {
      withCredentials: true,
      transports: ["websocket", "polling"],
    });
    let lastRefresh = 0;

    socket.on("notification", (n) => {
      dispatch(
        api.util.invalidateTags([
          "Notifications",
          "Applicants",
          "MyApps",
          "Interviews",
          "Admin",
        ]),
      );
      if (n.type !== "message")
        toast(n.message, { icon: "🔔", duration: 5000 });
    });

    socket.on("message", (m) => {
      const app = String(m.application);
      dispatch(
        api.util.invalidateTags([
          { type: "Thread", id: app },
          "Threads",
          "Unread",
        ]),
      );
      if (String(m.sender) !== String(userId) && !viewingThread(app))
        toast("New message", { icon: "💬" });
    });

    socket.on("messages-read", ({ application }) => {
      dispatch(
        api.util.invalidateTags([
          { type: "Thread", id: String(application) },
          "Threads",
        ]),
      );
    });

    socket.on("connect", () =>
      dispatch(
        api.util.invalidateTags([
          "Threads",
          "Unread",
          "Thread",
          "Notifications",
        ]),
      ),
    );

    socket.on("connect_error", async () => {
      if (Date.now() - lastRefresh < 30000) return;
      lastRefresh = Date.now();
      try {
        const r = await fetch(`${API_URL}/auth/refresh`, {
          method: "POST",
          credentials: "include",
        });
        if (r.ok) socket.connect();
      } catch {
        /* offline */
      }
    });
    return () => {
      socket.disconnect();
    };
  }, [userId, dispatch]);
};
