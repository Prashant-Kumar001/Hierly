import { useState } from 'react';
import { Link } from 'react-router';
import { Calendar, ExternalLink, FileText, MessageSquare, Video } from 'lucide-react';
import toast from 'react-hot-toast';
import { rtkErr, useMyApplicationsQuery, useWithdrawApplicationMutation } from '../../api/rtk';
import ResumeViewerModal from '../../components/ResumeViewerModal';
import { Avatar, Badge, Button, ConfirmModal, EmptyState, ErrorState, PageHeader, Pagination, Skeleton, StatusStepper, Tabs } from '../../components/ui';
import { STATUS_LABEL } from '../../utils/constants';
import { formatDate, timeAgo } from '../../utils/format';

const TABS = [{ value: '', label: 'All' }, ...['applied', 'viewed', 'shortlisted', 'interview_scheduled', 'hired', 'rejected'].map((s) => ({ value: s, label: STATUS_LABEL[s] }))];

export default function MyApplications() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [resume, setResume] = useState(null);
  const [withdraw, setWithdraw] = useState(null);
  const { data, isLoading, error, refetch } = useMyApplicationsQuery({ status, page, limit: 8 });
  const [doWithdraw, { isLoading: withdrawing }] = useWithdrawApplicationMutation();

  const confirmWithdraw = async () => {
    try { await doWithdraw(withdraw._id).unwrap(); toast.success('Application withdrawn'); setWithdraw(null); } catch (e) { toast.error(rtkErr(e)); }
  };

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="My applications" subtitle="Track every application from submitted to hired." />
      <Tabs tabs={TABS} value={status} onChange={(v) => { setStatus(v); setPage(1); }} />
      <div className="mt-4 space-y-4">
        {error ? <ErrorState message={rtkErr(error)} onRetry={refetch} />
          : isLoading ? Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-40 w-full" />)
          : !data.applications.length ? <EmptyState icon={FileText} title="No applications here" text={status ? 'Nothing in this stage right now.' : 'Apply to a job and it will appear here.'} action={<Link to="/jobs" className="btn-primary">Find jobs</Link>} />
          : data.applications.map((a) => (
            <article key={a._id} className="card p-5">
              <div className="flex items-start gap-4">
                <Avatar src={a.job?.company?.logoUrl} name={a.job?.company?.name} size="h-12 w-12" square />
                <div className="min-w-0 flex-1">
                  <Link to={`/jobs/${a.job?._id}`} className="block truncate text-lg font-bold hover:text-brand">{a.job?.title || 'Job removed'}</Link>
                  <p className="text-sm text-muted">{a.job?.company?.name} · {a.job?.location} · applied {timeAgo(a.createdAt)}</p>
                </div>
                <Badge status={a.status} />
              </div>
              <div className="mt-6 px-1"><StatusStepper status={a.status} history={a.statusHistory} /></div>

              {a.status === 'interview_scheduled' && a.interviewDetails?.date && (
                <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg bg-amber-500/10 p-3 text-sm">
                  <span className="inline-flex items-center gap-1.5 font-semibold"><Calendar className="h-4 w-4" />{formatDate(a.interviewDetails.date, { weekday: 'short', day: 'numeric', month: 'short' })} at {a.interviewDetails.time}</span>
                  {a.interviewDetails.meetingLink && <a href={a.interviewDetails.meetingLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-brand"><Video className="h-4 w-4" />Join meeting<ExternalLink className="h-3 w-3" /></a>}
                  <Link to="/interviews" className="font-semibold text-brand">Add to calendar</Link>
                  {a.interviewDetails.notes && <span className="text-muted">{a.interviewDetails.notes}</span>}
                </div>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="ghost" onClick={() => setResume(a.resumeUrl)}><FileText className="h-4 w-4" />View submitted resume</Button>
                <Link to={`/messages?app=${a._id}`} className="btn-ghost"><MessageSquare className="h-4 w-4" />Messages</Link>
                {['applied', 'viewed'].includes(a.status) && <Button variant="ghost" className="!text-rose-600" onClick={() => setWithdraw(a)}>Withdraw</Button>}
              </div>
            </article>
          ))}
      </div>
      <Pagination pagination={data?.pagination} onPage={setPage} />
      <ResumeViewerModal open={!!resume} url={resume} onClose={() => setResume(null)} />
      <ConfirmModal open={!!withdraw} onClose={() => setWithdraw(null)} onConfirm={confirmWithdraw} loading={withdrawing} danger title="Withdraw application?" confirmLabel="Withdraw" text={`Your application for ${withdraw?.job?.title} will be removed. You can apply again before the deadline.`} />
    </div>
  );
}
