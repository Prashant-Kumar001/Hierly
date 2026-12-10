import { Link } from "react-router";
import { Briefcase, Building2, FileText, Flag, Users } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { rtkErr, useAdminStatsQuery } from "../../api/rtk";
import { ErrorState, PageHeader, Skeleton } from "../../components/ui";

export const AdminNav = ({ active }) => (
  <nav className="mb-6 flex gap-1 overflow-x-auto border-b border-line">
    {[
      ["/admin", "Overview"],
      ["/admin/companies", "Company queue"],
      ["/admin/users", "Users"],
      ["/admin/jobs", "Job moderation"],
      ["/admin/audit", "Activity"],
    ].map(([to, label]) => (
      <Link
        key={to}
        to={to}
        className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold ${active === to ? "border-brand text-brand" : "border-transparent text-muted hover:text-ink"}`}
      >
        {label}
      </Link>
    ))}
  </nav>
);

const Stat = ({ icon: Icon, label, value, sub, to, alert }) => (
  <Link
    to={to}
    className={`card block p-5 transition hover:border-brand ${alert ? "border-amber-500/50" : ""}`}
  >
    <div className="flex items-center gap-2 text-sm text-muted">
      <Icon className="h-4 w-4" />
      {label}
    </div>
    <p className="mt-2 font-display text-3xl font-bold">{value}</p>
    <p className="text-xs text-muted">{sub}</p>
  </Link>
);

export default function AdminHome() {
  const q = useAdminStatsQuery();
  const { data, isLoading: loading, refetch: reload } = q;
  const error = q.error ? rtkErr(q.error) : null;
  return (
    <div>
      <PageHeader title="Admin panel" />
      <AdminNav active="/admin" />
      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Stat
              to="/admin/users"
              icon={Users}
              label="Users"
              value={
                data.users.jobseekers +
                data.users.recruiters +
                data.users.admins
              }
              sub={`${data.users.jobseekers} seekers · ${data.users.recruiters} recruiters`}
            />
            <Stat
              to="/admin/companies?verified=false"
              icon={Building2}
              label="Pending companies"
              value={data.companies.pending}
              sub={`${data.companies.verified} verified`}
              alert={data.companies.pending > 0}
            />
            <Stat
              to="/admin/jobs"
              icon={Briefcase}
              label="Active jobs"
              value={data.jobs.active}
              sub={`${data.jobs.draft} drafts · ${data.jobs.closed} closed`}
            />
            <Stat
              to="/admin/jobs?flagged=true"
              icon={Flag}
              label="Flagged jobs"
              value={data.jobs.flagged}
              sub="reported by users"
              alert={data.jobs.flagged > 0}
            />
            <Stat
              to="/admin"
              icon={FileText}
              label="Applications"
              value={data.applications}
              sub="all time"
            />
          </div>
          <section className="card mt-6 p-5">
            <h2 className="mb-4 font-bold">New signups, last 30 days</h2>
            {data.signupsOverTime.length ? (
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={data.signupsOverTime}>
                  <CartesianGrid vertical={false} stroke="var(--c-line)" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(d) => d.slice(5)}
                    stroke="var(--c-muted)"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    stroke="var(--c-muted)"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--c-surface)",
                      border: "1px solid var(--c-line)",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="count"
                    name="Signups"
                    stroke="var(--c-brand)"
                    strokeWidth={2.5}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-10 text-center text-sm text-muted">
                No signups in the last 30 days.
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
