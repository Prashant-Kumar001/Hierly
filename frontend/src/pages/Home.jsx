import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useDispatch, useSelector } from 'react-redux';
import { Clock, MapPin, Search, Sparkles, X } from 'lucide-react';
import { useRecommendedJobsQuery, useSearchJobsQuery } from '../api/rtk';
import { clearRecent } from '../features/recentSlice';
import JobCard from '../components/JobCard';
import { JobCardSkeleton } from '../components/ui';
import { CATEGORIES } from '../utils/constants';

export default function Home() {
  const nav = useNavigate();
  const dispatch = useDispatch();
  const user = useSelector((s) => s.auth.user);
  const recent = useSelector((s) => s.recent.jobs);
  const [q, setQ] = useState('');
  const [loc, setLoc] = useState('');
  const latest = useSearchJobsQuery({ limit: 6, sort: 'latest' });
  const isSeeker = user?.role === 'jobseeker';
  const rec = useRecommendedJobsQuery(undefined, { skip: !isSeeker });
  const total = latest.data?.pagination?.total;

  const go = (e) => { e.preventDefault(); nav(`/jobs?${new URLSearchParams({ ...(q && { q }), ...(loc && { location: loc }) })}`); };

  return (
    <div className="space-y-14">
      <section className="py-8 sm:py-14">
        <h1 className="max-w-3xl text-4xl font-bold leading-[1.05] sm:text-6xl">
          {total != null ? `${total.toLocaleString()} open roles.` : 'Open roles.'} Pick the one that is next for you.
        </h1>
        <p className="mt-4 max-w-xl text-lg text-muted">Every company on Hirely is verified by our team, and you can follow each application from submitted to hired.</p>
        <form onSubmit={go} className="card mt-8 flex max-w-3xl flex-col gap-2 p-2 shadow-pop sm:flex-row">
          <label className="flex flex-1 items-center gap-2 px-3"><Search className="h-5 w-5 text-muted" /><input className="w-full bg-transparent py-2.5 outline-none" placeholder="Job title, skill or keyword" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Keyword" /></label>
          <label className="flex flex-1 items-center gap-2 border-line px-3 sm:border-l"><MapPin className="h-5 w-5 text-muted" /><input className="w-full bg-transparent py-2.5 outline-none" placeholder="City or region" value={loc} onChange={(e) => setLoc(e.target.value)} aria-label="Location" /></label>
          <button className="btn-primary px-6 py-3">Search jobs</button>
        </form>
        <div className="mt-5 flex flex-wrap gap-2">
          {CATEGORIES.slice(0, 7).map((c) => <Link key={c} to={`/jobs?category=${encodeURIComponent(c)}`} className="rounded-full border border-line px-3.5 py-1.5 text-sm text-muted hover:border-brand hover:text-brand">{c}</Link>)}
        </div>
      </section>

      {isSeeker && rec.data?.jobs?.length > 0 && (
        <section>
          <div className="mb-1 flex items-center gap-2"><Sparkles className="h-5 w-5 text-brand" /><h2 className="text-2xl font-bold">Recommended for you</h2></div>
          <p className="mb-4 text-sm text-muted">Matched on your skills, location and experience. <Link to="/profile" className="font-semibold text-brand">Improve your matches</Link></p>
          <div className="grid gap-4 lg:grid-cols-2">
            {rec.data.jobs.slice(0, 4).map((j) => (
              <div key={j._id} className="relative">
                {j.matchedSkills?.length > 0 && <span className="absolute right-4 top-4 z-10 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">{j.matchedSkills.length} skill match{j.matchedSkills.length > 1 ? 'es' : ''}</span>}
                <JobCard job={j} />
              </div>))}
          </div>
        </section>)}

      {recent.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 text-xl font-bold"><Clock className="h-5 w-5 text-muted" />Recently viewed</h2>
            <button onClick={() => dispatch(clearRecent())} className="inline-flex items-center gap-1 text-sm text-muted hover:text-rose-600"><X className="h-4 w-4" />Clear</button></div>
          <ul className="flex gap-3 overflow-x-auto pb-1">
            {recent.map((j) => (
              <li key={j._id} className="shrink-0"><Link to={`/jobs/${j._id}`} className="card block w-60 p-4 transition hover:border-brand"><p className="truncate font-bold">{j.title}</p><p className="truncate text-sm text-muted">{j.company}</p><p className="truncate text-xs text-muted">{j.location}</p></Link></li>))}
          </ul>
        </section>)}

      <section>
        <div className="mb-4 flex items-end justify-between"><h2 className="text-2xl font-bold">Newest jobs</h2><Link to="/jobs" className="text-sm font-semibold text-brand">See all jobs</Link></div>
        <div className="grid gap-4 lg:grid-cols-2">
          {latest.isLoading ? Array.from({ length: 4 }, (_, i) => <JobCardSkeleton key={i} />) : latest.data?.jobs?.map((j) => <JobCard key={j._id} job={j} />)}
        </div>
        {!latest.isLoading && !latest.data?.jobs?.length && <p className="card p-8 text-center text-muted">No jobs are open right now. Check back soon.</p>}
      </section>
    </div>
  );
}
