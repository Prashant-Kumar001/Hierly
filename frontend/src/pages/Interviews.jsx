import { useSelector } from 'react-redux';
import { Link } from 'react-router';
import { CalendarDays, CalendarPlus, ExternalLink, Video } from 'lucide-react';
import { rtkErr, useUpcomingInterviewsQuery } from '../api/rtk';
import { Button, EmptyState, ErrorState, PageHeader, Skeleton } from '../components/ui';
import { downloadIcs } from '../utils/ics';

const dayKey = (d) => new Date(d).toDateString();
const sameDay = (a, b) => dayKey(a) === dayKey(b);

export default function Interviews() {
  const user = useSelector((s) => s.auth.user);
  const { data, isLoading, error, refetch } = useUpcomingInterviewsQuery();
  const list = data?.interviews || [];
  const groups = list.reduce((acc, i) => { const k = dayKey(i.interviewDetails.date); (acc[k] ||= []).push(i); return acc; }, {});
  const recruiter = user.role === 'recruiter';

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Interviews" subtitle={recruiter ? 'Scheduled interviews across your company.' : 'Your upcoming interviews.'} />
      {error ? <ErrorState message={rtkErr(error)} onRetry={refetch} /> : isLoading ? <Skeleton className="h-48" />
        : !list.length ? <EmptyState icon={CalendarDays} title="No upcoming interviews" text={recruiter ? 'Schedule one from the Applicants page.' : 'When a recruiter schedules an interview it will show up here.'} />
        : Object.entries(groups).map(([day, items]) => {
          const d = new Date(day);
          return (
            <section key={day} className="mb-6">
              <h2 className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-muted">
                {d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
                {sameDay(d, new Date()) && <span className="chip normal-case">Today</span>}
              </h2>
              <ul className="space-y-3">{items.map((i) => {
                const title = recruiter ? `Interview: ${i.applicant.fullName} (${i.job.title})` : `Interview: ${i.job.title} at ${i.job.company?.name}`;
                return (
                  <li key={i._id} className="card flex flex-wrap items-center gap-4 p-4">
                    <div className="w-20 text-center"><p className="font-display text-xl font-bold">{i.interviewDetails.time}</p></div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{recruiter ? i.applicant.fullName : i.job.title}</p>
                      <p className="truncate text-sm text-muted">{recruiter ? i.job.title : i.job.company?.name}</p>
                      {i.interviewDetails.notes && <p className="mt-1 text-xs text-muted">{i.interviewDetails.notes}</p>}
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" onClick={() => downloadIcs({ id: i._id, title, date: i.interviewDetails.date, time: i.interviewDetails.time, link: i.interviewDetails.meetingLink, notes: i.interviewDetails.notes })}><CalendarPlus className="h-4 w-4" />Add to calendar</Button>
                      {i.interviewDetails.meetingLink && <a className="btn-primary" href={i.interviewDetails.meetingLink} target="_blank" rel="noreferrer"><Video className="h-4 w-4" />Join<ExternalLink className="h-3 w-3" /></a>}
                      {recruiter && <Link to={`/recruiter/jobs/${i.job._id}/applicants`} className="btn-ghost">Open</Link>}
                    </div>
                  </li>);
              })}</ul>
            </section>);
        })}
    </div>
  );
}
