import { Link } from 'react-router';
import { useSelector } from 'react-redux';
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, Briefcase, Eye, Plus, TrendingUp, Users } from 'lucide-react';
import { rtkErr, useRecruiterAnalyticsQuery } from '../../api/rtk';
import { EmptyState, ErrorState, PageHeader, Skeleton } from '../../components/ui';
import { STATUS_LABEL } from '../../utils/constants';

const PIE = ['#64748b', '#0ea5e9', '#8b5cf6', '#f59e0b', '#10b981', '#f43f5e'];
const tip = { contentStyle: { background: 'var(--c-surface)', border: '1px solid var(--c-line)', borderRadius: 8, fontSize: 12 }, cursor: { fill: 'color-mix(in srgb, var(--c-brand) 8%, transparent)' } };
const axis = { stroke: 'var(--c-muted)', fontSize: 12, tickLine: false, axisLine: false };

const Stat = ({ icon: Icon, label, value, sub }) => (
  <div className="card p-5"><div className="flex items-center gap-2 text-sm text-muted"><Icon className="h-4 w-4" />{label}</div><p className="mt-2 font-display text-3xl font-bold">{value}</p>{sub && <p className="text-xs text-muted">{sub}</p>}</div>
);

export default function Dashboard() {
  const user = useSelector((s) => s.auth.user);
  const q = useRecruiterAnalyticsQuery(undefined, { skip: !user.company });
  const { data, isLoading: loading, refetch: reload } = q;
  const error = q.error ? rtkErr(q.error) : null;

  if (!user.company) return <EmptyState icon={Briefcase} title="Create your company first" text="Add your company details to start posting jobs and receiving applicants." action={<Link to="/recruiter/company" className="btn-primary">Set up company</Link>} />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading) return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-32" />)}</div>;

  const { totals, applicantsPerJob, pipeline, applicationsOverTime } = data;
  const pie = Object.entries(pipeline).map(([k, v]) => ({ name: STATUS_LABEL[k], value: v })).filter((x) => x.value > 0);

  return (
    <div>
      <PageHeader title="Hiring dashboard" subtitle={user.company?.name} action={<Link to="/recruiter/jobs/new" className="btn-primary"><Plus className="h-4 w-4" />Post a job</Link>} />
      {user.company && !user.company.isVerified && (
        <div className="mb-6 flex items-center gap-3 rounded-xl bg-amber-500/10 p-4 text-sm text-amber-700 dark:text-amber-300"><AlertTriangle className="h-5 w-5" />Your company is awaiting admin verification. You can save drafts, but publishing is locked until approval.</div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={Briefcase} label="Active jobs" value={totals.activeJobs} sub={`${totals.jobs} total`} />
        <Stat icon={Eye} label="Total views" value={totals.views.toLocaleString()} />
        <Stat icon={Users} label="Applications" value={totals.applications.toLocaleString()} sub={`${pipeline.hired} hired`} />
        <Stat icon={TrendingUp} label="Conversion rate" value={`${totals.conversionRate}%`} sub="views that became applications" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <section className="card p-5 lg:col-span-3">
          <h2 className="mb-4 font-bold">Applicants per job</h2>
          {applicantsPerJob.length ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={applicantsPerJob.map((j) => ({ ...j, name: j.title.length > 16 ? `${j.title.slice(0, 15)}…` : j.title }))}>
                <CartesianGrid vertical={false} stroke="var(--c-line)" /><XAxis dataKey="name" {...axis} /><YAxis allowDecimals={false} {...axis} /><Tooltip {...tip} />
                <Bar dataKey="applicants" name="Applicants" fill="var(--c-brand)" radius={[6, 6, 0, 0]} /><Bar dataKey="views" name="Views" fill="var(--c-line)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : <p className="py-16 text-center text-sm text-muted">Post a job to see applicant numbers.</p>}
        </section>
        <section className="card p-5 lg:col-span-2">
          <h2 className="mb-4 font-bold">Pipeline</h2>
          {pie.length ? (
            <>
              <ResponsiveContainer width="100%" height={200}>
                <PieChart><Pie data={pie} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2} stroke="none">{pie.map((e, i) => <Cell key={e.name} fill={PIE[Object.values(STATUS_LABEL).indexOf(e.name)] || PIE[i]} />)}</Pie><Tooltip {...tip} /></PieChart>
              </ResponsiveContainer>
              <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">{Object.entries(pipeline).map(([k, v], i) => <li key={k} className="flex items-center justify-between"><span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: PIE[i] }} />{STATUS_LABEL[k]}</span><b>{v}</b></li>)}</ul>
            </>
          ) : <p className="py-16 text-center text-sm text-muted">No applications yet.</p>}
        </section>
        <section className="card p-5 lg:col-span-5">
          <h2 className="mb-4 font-bold">Applications, last 30 days</h2>
          {applicationsOverTime.length ? (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={applicationsOverTime}><CartesianGrid vertical={false} stroke="var(--c-line)" /><XAxis dataKey="date" tickFormatter={(d) => d.slice(5)} {...axis} /><YAxis allowDecimals={false} {...axis} /><Tooltip {...tip} />
                <Line type="monotone" dataKey="count" name="Applications" stroke="var(--c-brand)" strokeWidth={2.5} dot={false} /></LineChart>
            </ResponsiveContainer>
          ) : <p className="py-10 text-center text-sm text-muted">Nothing to chart yet.</p>}
        </section>
      </div>
    </div>
  );
}
