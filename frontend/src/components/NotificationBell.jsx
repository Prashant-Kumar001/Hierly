import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Bell, CheckCheck, X } from "lucide-react";
import {
  useNotificationsQuery,
  useReadAllNotificationsMutation,
  useReadNotificationMutation,
} from "../api/rtk";
import NotificationItem from "./NotificationItem";

export default function NotificationBell() {
  const nav = useNavigate();
  const { data } = useNotificationsQuery({ limit: 10 }); // refetched automatically when the socket invalidates 'Notifications'
  const [read] = useReadNotificationMutation();
  const [readAll] = useReadAllNotificationsMutation();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const items = data?.notifications || [];
  const unread = data?.unreadCount || 0;

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) =>
      ref.current && !ref.current.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", close); // pointer events cover touch + mouse
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const openItem = (n) => {
    setOpen(false);
    if (!n.isRead) read(n._id);
    if (n.link) nav(n.link);
  };

  return (
    <div className="sm:relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="btn-ghost relative px-2.5"
        aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        aria-expanded={open}
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <>
          {/* mobile: dim backdrop + full-width sheet under the header; desktop: anchored popover */}
          <div
            className="fixed inset-0 top-16 z-30 bg-slate-950/40 sm:hidden"
            aria-hidden="true"
            onClick={() => setOpen(false)}
          />
          <div className="fixed inset-x-2 top-17 z-40 flex max-h-[calc(100dvh-5.5rem)] animate-rise flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-pop sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:max-h-128 sm:w-96 sm:rounded-xl">
            <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
              <h3 className="font-bold">Notifications</h3>
              <div className="flex items-center gap-1">
                {unread > 0 && (
                  <button
                    onClick={() => readAll()}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-semibold text-brand hover:bg-brand-soft"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Mark all read
                  </button>
                )}
                <button
                  onClick={() => setOpen(false)}
                  className="rounded-md p-1.5 text-muted hover:bg-brand-soft sm:hidden"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 divide-y divide-line overflow-y-auto overscroll-contain">
              {items.length === 0 && (
                <p className="px-4 py-12 text-center text-sm text-muted">
                  You are all caught up.
                </p>
              )}
              {items.map((n) => (
                <NotificationItem key={n._id} n={n} onOpen={openItem} />
              ))}
            </div>
            <Link
              to="/notifications"
              onClick={() => setOpen(false)}
              className="block border-t border-line px-4 py-3 text-center text-sm font-semibold text-brand"
            >
              View all notifications
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
