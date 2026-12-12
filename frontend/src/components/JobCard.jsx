import { Link } from "react-router";
import { Bookmark, BookmarkCheck, Clock, MapPin, Wallet } from "lucide-react";
import clsx from "clsx";
import { Avatar } from "./ui";
import { daysLeft, formatSalary, timeAgo } from "../utils/format";

// Whole card is one tap target (stretched title link); save and company links sit above it.
export default function JobCard({ job, onToggleSave, showSave }) {
  const left = daysLeft(job.deadline);
  return (
    <article className="card group relative flex gap-3 p-4 transition active:bg-brand-soft/30 sm:gap-4 sm:p-5 sm:hover:border-brand/60 sm:hover:shadow-pop">
      <Avatar
        src={job.company?.logoUrl}
        name={job.company?.name}
        size="h-11 w-11 sm:h-12 sm:w-12"
        square
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-base font-bold leading-snug sm:text-lg">
              <Link
                to={`/jobs/${job._id}`}
                className="line-clamp-2 after:absolute after:inset-0 group-hover:text-brand"
              >
                <span className="relative">{job.title}</span>
              </Link>
            </h3>
            <Link
              to={`/companies/${job.company?._id}`}
              className="relative z-10 block truncate text-sm text-muted hover:text-brand"
            >
              {job.company?.name}
            </Link>
          </div>
          {showSave && (
            <button
              onClick={() => onToggleSave(job)}
              aria-label={job.isSaved ? "Remove from saved" : "Save job"}
              aria-pressed={!!job.isSaved}
              className={clsx(
                "relative z-10 -mr-1 -mt-1 rounded-lg p-2 hover:bg-brand-soft",
                job.isSaved ? "text-brand" : "text-muted",
              )}
            >
              {job.isSaved ? (
                <BookmarkCheck className="h-5 w-5" />
              ) : (
                <Bookmark className="h-5 w-5" />
              )}
            </button>
          )}
        </div>

        <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-muted sm:text-sm">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{job.location}</span>
          </span>
          <span className="inline-flex items-center gap-1 font-medium text-ink/80">
            <Wallet className="h-3.5 w-3.5 shrink-0" />
            {formatSalary(job.salaryRange)}
          </span>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <span className="chip">{job.workMode}</span>
          <span className="chip">{job.jobType}</span>
          <span className="chip">{job.experienceLevel}</span>
          {job.skills?.slice(0, 3).map((s) => (
            <span
              key={s}
              className="hidden rounded-full border border-line px-2.5 py-1 text-xs text-muted md:inline"
            >
              {s}
            </span>
          ))}
        </div>

        <div className="mt-2.5 flex items-center justify-between text-xs text-muted">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {timeAgo(job.createdAt)}
          </span>
          {left <= 5 && left >= 0 && (
            <span className="font-semibold text-amber-600">
              {left === 0 ? "Closes today" : `${left}d left`}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
