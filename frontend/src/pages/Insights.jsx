import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { rtkErr, useSalaryInsightsQuery } from '../api/rtk';
import { useDebounce } from '../hooks/useDebounce';
import { ErrorState, Input, PageHeader, Select, Skeleton } from '../components/ui';
import { CATEGORIES } from '../utils/constants';

const fmt = (n, cur) => (cur === 'INR' ? (n >= 1e5 ? `${+(n / 1e5).toFixed(1)}L` : n.toLocaleString('en-IN')) : n >= 1e3 ? `${+(n / 1e3).toFixed(0)}K` : n);
const tip = { contentStyle: { background: 'var(--c-surface)', border: '1px solid var(--c-line)', borderRadius: 8, fontSize: 12 }, cursor: { fill: 'color-mix(in srgb, var(--c-brand) 8%, transparent)' } };

const Chart = ({ title, rows, currency }) => (
  <section className="card p-5">
    <h2 className="mb-1 font-bold">{title}</h2>
    <p className="mb-3 text-xs text-muted">Average of posted salary ranges, per year</p>
    {rows?.length ? (
      <ResponsiveContainer width="100%" height={Math.max(180, rows.length * 38)}>
        <BarChart data={rows} layout="vertical" margin={{ left: 10, right: 20 }}>
          <CartesianGrid horizontal={false} stroke="var(--c-line)" />
          <XAxis type="number" tickFormatter={(v) => fmt(v, currency)} stroke="var(--c-muted)" fontSize={12} tickLine={false} axisLine={false} />
          <YAxis type="category" dataKey="label" width={110} stroke="var(--c-muted)" fontSize={12} tickLine={false} axisLine={false} />
          <Tooltip {...tip} formatter={(v, n, p) => [`${currency} ${v.toLocaleString()} (${p.payload.jobs} jobs, ${fmt(p.payload.low, currency)} to ${fmt(p.payload.high, currency)})`, 'Average']} />
          <Bar dataKey="avg" fill="var(--c-brand)" radius={[0, 6, 6, 0]} />
        </BarChart>
      </ResponsiveContainer>) : <p className="py-10 text-center text-sm text-muted">Not enough data yet.</p>}
  </section>
);

export default function Insights() {
  const [currency, setCurrency] = useState('INR');
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState('');
  const dloc = useDebounce(location);
  const { data, isFetching, error, refetch } = useSalaryInsightsQuery({ currency, category, location: dloc });

  return (
    <div>
      <PageHeader title="Salary insights" subtitle="Built from salary ranges on jobs posted here. Jobs without a range are excluded." />
      <div className="card mb-6 grid gap-4 p-4 sm:grid-cols-3">
        <Select label="Currency" options={['INR', 'USD', 'EUR', 'GBP']} value={currency} onChange={(e) => setCurrency(e.target.value)} />
        <Select label="Category" placeholder="All categories" options={CATEGORIES} value={category} onChange={(e) => setCategory(e.target.value)} />
        <Input label="Location" placeholder="e.g. Bengaluru" value={location} onChange={(e) => setLocation(e.target.value)} />
      </div>
      {error ? <ErrorState message={rtkErr(error)} onRetry={refetch} /> : !data ? <Skeleton className="h-80" /> : (
        <div className={isFetching ? 'opacity-60 transition' : 'transition'}>
          <div className="mb-6 grid gap-4 sm:grid-cols-2">
            <div className="card p-5"><p className="text-sm text-muted">Jobs with salary data</p><p className="font-display text-3xl font-bold">{data.totals.jobs}</p></div>
            <div className="card p-5"><p className="text-sm text-muted">Average yearly salary</p><p className="font-display text-3xl font-bold">{data.totals.avg ? `${currency} ${data.totals.avg.toLocaleString()}` : '-'}</p></div>
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Chart title="By category" rows={data.byCategory} currency={currency} />
            <Chart title="By experience" rows={data.byExperience} currency={currency} />
            <Chart title="By city" rows={data.byLocation} currency={currency} />
          </div>
        </div>)}
    </div>
  );
}
