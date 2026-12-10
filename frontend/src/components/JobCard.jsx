import { Link } from 'react-router';
import { Bookmark, BookmarkCheck, Clock, MapPin, Wallet } from 'lucide-react';
import clsx from 'clsx';
import { Avatar } from './ui';
import { daysLeft, formatSalary, timeAgo } from '../utils/format';

export default function JobCard({ job, onToggleSave, showSave }) {
  const left = daysLeft(job.deadline);
  return (
    <article className="card group relative flex gap-4 p-5 transition hover:border-brand/60 hover:shadow-pop">
      <Avatar src={job.company?.logoUrl} name={job.company?.name} size="h-12 w-12" square />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link to={`/jobs/${job._id}`} className="block truncate text-lg font-bold after:absolute after:inset-0 group-hover:text-brand">
              <span className="relative">{job.title}</span>
            </Link>
            <Link to={`/companies/${job.company?._id}`} className="relative z-10 text-sm text-muted hover:text-brand">{job.company?.name}</Link>
          </div>
          {showSave && (
            <button onClick={() => onToggleSave(job)} aria-label={job.isSaved ? 'Remove from saved' : 'Save job'}
              className={clsx('relative z-10 rounded-lg p-2 hover:bg-brand-soft', job.isSaved ? 'text-brand' : 'text-muted')}>
              {job.isSaved ? <BookmarkCheck className="h-5 w-5" /> : <Bookmark className="h-5 w-5" />}
            </button>
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted">
          <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{job.location}</span>
          <span className="inline-flex items-center gap-1"><Wallet className="h-3.5 w-3.5" />{formatSalary(job.salaryRange)}</span>
          <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{timeAgo(job.createdAt)}</span>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="chip">{job.workMode}</span><span className="chip">{job.jobType}</span><span className="chip">{job.experienceLevel}</span>
          {job.skills?.slice(0, 3).map((s) => <span key={s} className="rounded-full border border-line px-2.5 py-1 text-xs text-muted">{s}</span>)}
          {left <= 5 && left >= 0 && <span className="ml-auto text-xs font-semibold text-amber-600">{left === 0 ? 'Closes today' : `${left}d left`}</span>}
        </div>
      </div>
    </article>
  );
}
