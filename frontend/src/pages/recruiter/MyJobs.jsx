import { useState } from 'react';
import { Link } from 'react-router';
import { useSelector } from 'react-redux';
import { Briefcase, Copy, Eye, Pencil, Plus, Trash2, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { rtkErr, useDeleteJobMutation, useDuplicateJobMutation, useMyJobsQuery, useSetJobStatusMutation } from '../../api/rtk';
import { useDebounce } from '../../hooks/useDebounce';
import { Badge, Button, ConfirmModal, EmptyState, ErrorState, PageHeader, Pagination, Skeleton, Tabs } from '../../components/ui';
import { formatDate } from '../../utils/format';

const TABS = [{ value: '', label: 'All' }, { value: 'active', label: 'Active' }, { value: 'draft', label: 'Drafts' }, { value: 'closed', label: 'Closed' }];

export default function MyJobs() {
  const user = useSelector((s) => s.auth.user);
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [del, setDel] = useState(null);
  const dq = useDebounce(q);
  const { data, isLoading, error, refetch } = useMyJobsQuery({ status, q: dq, page, limit: 10 }, { skip: !user.company });
  const [setJobStatus] = useSetJobStatusMutation();
  const [duplicate] = useDuplicateJobMutation();
  const [remove, { isLoading: removing }] = useDeleteJobMutation();

  const run = async (p, msg, after) => { try { await p.unwrap(); toast.success(msg); after?.(); } catch (e) { toast.error(rtkErr(e)); } };

  if (!user.company) return <EmptyState icon={Briefcase} title="Create your company first" action={<Link to="/recruiter/company" className="btn-primary">Set up company</Link>} />;
  return (
    <div>
      <PageHeader title="My jobs" action={<Link to="/recruiter/jobs/new" className="btn-primary"><Plus className="h-4 w-4" />Post a job</Link>} />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row"><div className="flex-1"><Tabs tabs={TABS} value={status} onChange={(v) => { setStatus(v); setPage(1); }} /></div>
        <input className="input sm:w-64" placeholder="Search by title" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search jobs" /></div>
      {error ? <ErrorState message={rtkErr(error)} onRetry={refetch} /> : isLoading ? <div className="space-y-3">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-24" />)}</div>
        : !data.jobs.length ? <EmptyState icon={Briefcase} title="No jobs here" text="Post your first job to start receiving applications." action={<Link to="/recruiter/jobs/new" className="btn-primary">Post a job</Link>} />
        : (
          <ul className="space-y-3">{data.jobs.map((j) => (
            <li key={j._id} className="card flex flex-col gap-4 p-5 md:flex-row md:items-center">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2"><Link to={`/jobs/${j._id}`} className="truncate text-lg font-bold hover:text-brand">{j.title}</Link><Badge status={j.status} /></div>
                <p className="mt-1 text-sm text-muted">{j.location} · {j.workMode} · closes {formatDate(j.deadline)}</p>
                <p className="mt-2 flex gap-4 text-sm"><span className="inline-flex items-center gap-1"><Eye className="h-4 w-4 text-muted" />{j.viewsCount}</span><span className="inline-flex items-center gap-1"><Users className="h-4 w-4 text-muted" />{j.applicants} applicants</span></p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link to={`/recruiter/jobs/${j._id}/applicants`} className="btn-primary">Applicants</Link>
                <Link to={`/recruiter/jobs/${j._id}/edit`} className="btn-outline"><Pencil className="h-4 w-4" />Edit</Link>
                {j.status === 'active' ? <Button variant="outline" onClick={() => run(setJobStatus({ id: j._id, status: 'closed' }), 'Job closed')}>Close</Button>
                  : <Button variant="outline" onClick={() => run(setJobStatus({ id: j._id, status: 'active' }), 'Job published')}>{j.status === 'draft' ? 'Publish' : 'Reopen'}</Button>}
                <button onClick={() => run(duplicate(j._id), 'Draft created from this job', () => { setStatus('draft'); setPage(1); })} className="rounded-md p-2 text-muted hover:text-brand" aria-label={`Duplicate ${j.title}`} title="Duplicate as draft"><Copy className="h-4 w-4" /></button>
                <button onClick={() => setDel(j)} className="rounded-md p-2 text-muted hover:text-rose-600" aria-label={`Delete ${j.title}`}><Trash2 className="h-4 w-4" /></button>
              </div>
            </li>))}</ul>
        )}
      <Pagination pagination={data?.pagination} onPage={setPage} />
      <ConfirmModal open={!!del} onClose={() => setDel(null)} danger loading={removing} title="Delete this job?" confirmLabel="Delete job" text={`"${del?.title}" and all of its applications will be permanently removed.`}
        onConfirm={() => run(remove(del._id), 'Job deleted', () => setDel(null))} />
    </div>
  );
}
