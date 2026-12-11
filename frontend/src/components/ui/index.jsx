import { useEffect, useRef } from "react";
import clsx from "clsx";
import { ChevronLeft, ChevronRight, Loader2, X } from "lucide-react";
import { STATUS_LABEL, STATUS_STYLE, STATUS_FLOW } from "../../utils/constants";
import { initials } from "../../utils/format";

export const Spinner = ({ className }) => (
  <Loader2
    className={clsx("h-4 w-4 animate-spin", className)}
    aria-label="Loading"
  />
);

export const Button = ({
  variant = "primary",
  loading,
  children,
  className,
  ...p
}) => (
  <button
    className={clsx(`btn-${variant}`, className)}
    disabled={loading || p.disabled}
    {...p}
  >
    {loading && <Spinner />}
    {children}
  </button>
);

export const Field = ({ label, error, hint, children, className }) => (
  <label className={clsx("block", className)}>
    {label && <span className="mb-1 block text-sm font-medium">{label}</span>}
    {children}
    {hint && !error && (
      <span className="mt-1 block text-xs text-muted">{hint}</span>
    )}
    {error && (
      <span className="mt-1 block text-xs text-rose-600" role="alert">
        {error}
      </span>
    )}
  </label>
);

export const Input = ({ label, error, hint, className, ...p }) => (
  <Field label={label} error={error} hint={hint} className={className}>
    <input className="input" {...p} />
  </Field>
);
export const Textarea = ({ label, error, hint, className, rows = 4, ...p }) => (
  <Field label={label} error={error} hint={hint} className={className}>
    <textarea rows={rows} className="input resize-y" {...p} />
  </Field>
);
export const Select = ({
  label,
  error,
  options,
  placeholder,
  className,
  ...p
}) => (
  <Field label={label} error={error} className={className}>
    <select className="input" {...p}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) =>
        typeof o === "string" ? (
          <option key={o} value={o}>
            {o}
          </option>
        ) : (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ),
      )}
    </select>
  </Field>
);

export const Skeleton = ({ className }) => (
  <div className={clsx("skeleton", className)} aria-hidden="true" />
);

export const JobCardSkeleton = () => (
  <div className="card flex gap-4 p-5">
    <Skeleton className="h-12 w-12 shrink-0 rounded-lg" />
    <div className="flex-1 space-y-3">
      <Skeleton className="h-5 w-2/3" />
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-4 w-1/2" />
    </div>
  </div>
);

export const Badge = ({ status, children, className }) => (
  <span
    className={clsx(
      "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize",
      STATUS_STYLE[status] || "bg-brand-soft text-brand",
      className,
    )}
  >
    {children ?? STATUS_LABEL[status] ?? status}
  </span>
);

export const Avatar = ({ src, name, size = "h-10 w-10", className, square }) =>
  src ? (
    <img
      src={src}
      alt={name}
      className={clsx(
        size,
        "shrink-0 object-cover",
        square ? "rounded-lg" : "rounded-full",
        className,
      )}
    />
  ) : (
    <div
      className={clsx(
        size,
        "flex shrink-0 items-center justify-center bg-brand-soft text-sm font-bold text-brand",
        square ? "rounded-lg" : "rounded-full",
        className,
      )}
      aria-label={name}
    >
      {initials(name) || "?"}
    </div>
  );

export const EmptyState = ({ icon: Icon, title, text, action }) => (
  <div className="card flex flex-col items-center px-6 py-14 text-center">
    {Icon && (
      <div className="mb-4 rounded-full bg-brand-soft p-3 text-brand">
        <Icon className="h-6 w-6" />
      </div>
    )}
    <h3 className="text-lg font-bold">{title}</h3>
    {text && <p className="mt-1 max-w-sm text-sm text-muted">{text}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

export const ErrorState = ({ message, onRetry }) => (
  <div className="card border-rose-500/30 p-6 text-center">
    <p className="text-sm text-rose-600">{message}</p>
    {onRetry && (
      <Button variant="outline" className="mt-3" onClick={onRetry}>
        Try again
      </Button>
    )}
  </div>
);

export const Modal = ({ open, onClose, title, children, wide, footer }) => {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={clsx(
          "flex max-h-[92dvh] w-full animate-rise flex-col rounded-t-2xl bg-surface shadow-pop outline-none sm:rounded-2xl",
          wide ? "sm:max-w-4xl" : "sm:max-w-lg",
        )}
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button
            onClick={onClose}
            className="rounded-md p-1 text-muted hover:bg-brand-soft hover:text-brand"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
        {footer && (
          <div className="flex justify-end gap-2 border-t border-line px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export const ConfirmModal = ({
  open,
  onClose,
  onConfirm,
  title,
  text,
  confirmLabel = "Confirm",
  danger,
  loading,
}) => (
  <Modal
    open={open}
    onClose={onClose}
    title={title}
    footer={
      <>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant={danger ? "danger" : "primary"}
          loading={loading}
          onClick={onConfirm}
        >
          {confirmLabel}
        </Button>
      </>
    }
  >
    <p className="text-sm text-muted">{text}</p>
  </Modal>
);

export const Pagination = ({ pagination, onPage }) => {
  if (!pagination || pagination.totalPages <= 1) return null;
  const { page, totalPages, total } = pagination;
  const pages = [...new Set([1, page - 1, page, page + 1, totalPages])]
    .filter((p) => p >= 1 && p <= totalPages)
    .sort((a, b) => a - b);
  return (
    <nav
      className="mt-6 flex flex-wrap items-center justify-between gap-3"
      aria-label="Pagination"
    >
      <p className="text-sm text-muted">{total} results</p>
      <div className="flex items-center gap-1">
        <button
          className="btn-ghost px-2"
          disabled={page === 1}
          onClick={() => onPage(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        {pages.map((p, i) => (
          <span key={p} className="flex items-center">
            {i > 0 && pages[i - 1] !== p - 1 && (
              <span className="px-1 text-muted">…</span>
            )}
            <button
              onClick={() => onPage(p)}
              aria-current={p === page ? "page" : undefined}
              className={clsx(
                "h-9 min-w-9 rounded-lg px-2 text-sm font-semibold",
                p === page
                  ? "bg-brand text-brand-ink"
                  : "text-muted hover:bg-brand-soft hover:text-brand",
              )}
            >
              {p}
            </button>
          </span>
        ))}
        <button
          className="btn-ghost px-2"
          disabled={page === totalPages}
          onClick={() => onPage(page + 1)}
          aria-label="Next page"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </nav>
  );
};

// Visual timeline of an application's progress
export const StatusStepper = ({ status, history = [] }) => {
  const rejected = status === "rejected";
  const reached = new Set(history.map((h) => h.status));
  const lastGood = rejected
    ? [...STATUS_FLOW].reverse().find((s) => reached.has(s)) || "applied"
    : status;
  const idx = STATUS_FLOW.indexOf(lastGood);
  return (
    <ol className="flex items-start" aria-label="Application progress">
      {STATUS_FLOW.map((s, i) => {
        const done = i <= idx;
        const at = history.find((h) => h.status === s)?.updatedAt;
        return (
          <li
            key={s}
            className="relative flex flex-1 flex-col items-center text-center"
          >
            {i > 0 && (
              <span
                className={clsx(
                  "absolute right-1/2 top-3 h-0.5 w-full",
                  i <= idx ? "bg-brand" : "bg-line",
                )}
                aria-hidden="true"
              />
            )}
            <span
              className={clsx(
                "relative z-10 flex h-6 w-6 items-center justify-center rounded-full border-2 text-[10px] font-bold",
                done
                  ? "border-brand bg-brand text-brand-ink"
                  : "border-line bg-surface text-muted",
              )}
            >
              {done ? "✓" : ""}
            </span>
            <span
              className={clsx(
                "mt-1.5 text-[11px] font-semibold leading-tight",
                done ? "text-ink" : "text-muted",
              )}
            >
              {STATUS_LABEL[s]}
            </span>
            {at && (
              <span className="text-[10px] text-muted">
                {new Date(at).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                })}
              </span>
            )}
          </li>
        );
      })}
      {rejected && (
        <li className="ml-2">
          <Badge status="rejected" />
        </li>
      )}
    </ol>
  );
};

export const Tabs = ({ tabs, value, onChange }) => (
  <div
    className="flex gap-1 overflow-x-auto border-b border-line"
    role="tablist"
  >
    {tabs.map((t) => (
      <button
        key={t.value}
        role="tab"
        aria-selected={value === t.value}
        onClick={() => onChange(t.value)}
        className={clsx(
          "whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold transition",
          value === t.value
            ? "border-brand text-brand"
            : "border-transparent text-muted hover:text-ink",
        )}
      >
        {t.label}
        {t.count != null && (
          <span className="ml-1.5 rounded-full bg-line/70 px-1.5 text-xs">
            {t.count}
          </span>
        )}
      </button>
    ))}
  </div>
);

export const PageHeader = ({ title, subtitle, action }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
    <div>
      <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
    </div>
    {action}
  </div>
);

export const Toggle = ({ checked, onChange, label, description, disabled }) => (
  <div className="flex items-start justify-between gap-4 py-3">
    <div>
      <p className="text-sm font-semibold">{label}</p>
      {description && <p className="text-xs text-muted">{description}</p>}
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={clsx(
        "relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-50",
        checked ? "bg-brand" : "bg-line",
      )}
    >
      <span
        className={clsx(
          "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-all",
          checked ? "left-5.5" : "left-0.5",
        )}
      />
    </button>
  </div>
);

export const Stars = ({ value = 0, onChange, size = "h-4 w-4" }) => (
  <div
    className="inline-flex"
    role={onChange ? "radiogroup" : "img"}
    aria-label={`Rating ${value} of 5`}
  >
    {[1, 2, 3, 4, 5].map((n) => (
      <button
        key={n}
        type="button"
        disabled={!onChange}
        onClick={() => onChange?.(value === n ? 0 : n)}
        aria-label={`${n} star${n > 1 ? "s" : ""}`}
        className={clsx(
          onChange ? "cursor-pointer hover:scale-110" : "cursor-default",
          n <= value ? "text-amber-500" : "text-line",
        )}
      >
        <svg viewBox="0 0 20 20" className={size} fill="currentColor">
          <path d="M10 1.6l2.5 5.3 5.8.8-4.2 4.1 1 5.8L10 14.8l-5.1 2.8 1-5.8L1.7 7.7l5.8-.8z" />
        </svg>
      </button>
    ))}
  </div>
);
