import {
  Bell,
  CalendarDays,
  FileText,
  Megaphone,
  MessageSquare,
  Trash2,
  UserPlus,
} from "lucide-react";
import clsx from "clsx";
import { timeAgo } from "../utils/format";

const TYPES = {
  application_update: {
    icon: FileText,
    tone: "bg-sky-500/15 text-sky-600 dark:text-sky-300",
  },
  new_applicant: {
    icon: UserPlus,
    tone: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
  },
  interview: {
    icon: CalendarDays,
    tone: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
  },
  message: {
    icon: MessageSquare,
    tone: "bg-violet-500/15 text-violet-600 dark:text-violet-300",
  },
  system: { icon: Megaphone, tone: "bg-brand-soft text-brand" },
};

// Shared row for the bell dropdown and the notifications page. Large tap target, wraps long text.
export default function NotificationItem({ n, onOpen, onDelete }) {
  const { icon: Icon, tone } = TYPES[n.type] || {
    icon: Bell,
    tone: "bg-brand-soft text-brand",
  };
  return (
    <div
      className={clsx("flex items-stretch", !n.isRead && "bg-brand-soft/40")}
    >
      <button
        onClick={() => onOpen(n)}
        className="flex min-h-16 flex-1 items-start gap-3 px-4 py-3 text-left active:bg-brand-soft/60 sm:hover:bg-brand-soft/50"
      >
        <span
          className={clsx(
            "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
            tone,
          )}
        >
          <Icon className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span
            className={clsx(
              "block wrap-break-word text-sm leading-snug",
              !n.isRead && "font-semibold",
            )}
          >
            {n.message}
          </span>
          <span className="mt-1 block text-xs text-muted">
            {timeAgo(n.createdAt)}
          </span>
        </span>
        {!n.isRead && (
          <span
            className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-brand"
            aria-label="Unread"
          />
        )}
      </button>
      {onDelete && (
        <button
          onClick={() => onDelete(n._id)}
          className="flex w-12 shrink-0 items-center justify-center text-muted hover:text-rose-600"
          aria-label="Delete notification"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
