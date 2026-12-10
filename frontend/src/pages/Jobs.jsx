import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useSelector } from 'react-redux';
import { SlidersHorizontal, Search, SearchX } from 'lucide-react';
import toast from 'react-hot-toast';
import { rtkErr, useSearchJobsQuery, useToggleSaveMutation } from '../api/rtk';
import { useDebounce } from '../hooks/useDebounce';
import JobCard from '../components/JobCard';
import { Button, EmptyState, ErrorState, Input, JobCardSkeleton, Pagination, Select } from '../components/ui';
import { CATEGORIES, EXPERIENCE_LEVELS, JOB_TYPES, WORK_MODES } from '../utils/constants';

const MULTI = { workMode: WORK_MODES, jobType: JOB_TYPES, experienceLevel: EXPERIENCE_LEVELS };

export default function Jobs() {
  const [sp, setSp] = useSearchParams();
  const user = useSelector((s) => s.auth.user);
  const [q, setQ] = useState(sp.get('q') || '');
  const [loc, setLoc] = useState(sp.get('location') || '');
  const [showFilters, setShowFilters] = useState(false);
  const dq = useDebounce(q), dloc = useDebounce(loc);

  const update = (patch) => {
    const next = new URLSearchParams(sp);
    Object.entries(patch).forEach(([k, v]) => (v === '' || v == null || (Array.isArray(v) && !v.length) ? next.delete(k) : next.set(k, Array.isArray(v) ? v.join(',') : v)));
    if (!('page' in patch)) next.delete('page');
    setSp(next, { replace: true });
  };
  // debounced text inputs -> URL
  useEffect(() => { if (dq !== (sp.get('q') || '')) update({ q: dq }); /* eslint-disable-next-line */ }, [dq]);
  useEffect(() => { if (dloc !== (sp.get('location') || '')) update({ location: dloc }); /* eslint-disable-next-line */ }, [dloc]);

  const params = Object.fromEntries(sp.entries());
  const { data, isLoading: loading, isFetching, error, refetch } = useSearchJobsQuery({ ...params, limit: 10 });
  const [toggleSaveJob] = useToggleSaveMutation();

  const toggleMulti = (name, val) => {
    const cur = sp.get(name)?.split(',').filter(Boolean) || [];
    update({ [name]: cur.includes(val) ? cur.filter((c) => c !== val) : [...cur, val] });
  };
  const toggleSave = async (job) => {
    try { const res = await toggleSaveJob(job._id).unwrap(); toast.success(res.isSaved ? 'Job saved' : 'Removed from saved'); } catch (e) { toast.error(rtkErr(e)); }
  };
  const clear = () => { setQ(''); setLoc(''); setSp({}, { replace: true }); };
  const hasFilters = [...sp.keys()].some((k) => k !== 'page');

  const Filters = (
    <div className="space-y-6">
      <Input label="Location" placeholder="e.g. Lucknow" value={loc} onChange={(e) => setLoc(e.target.value)} />
      {Object.entries(MULTI).map(([name, opts]) => (
        <fieldset key={name}>
          <legend className="mb-2 text-sm font-semibold">{{ workMode: 'Work mode', jobType: 'Job type', experienceLevel: 'Experience' }[name]}</legend>
          <div className="space-y-1.5">
            {opts.map((o) => (
              <label key={o} className="flex cursor-pointer items-center gap-2 text-sm">
                <input type="checkbox" className="h-4 w-4 accent-[var(--c-brand)]" checked={(sp.get(name)?.split(',') || []).includes(o)} onChange={() => toggleMulti(name, o)} />{o}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <Select label="Category" placeholder="All categories" options={CATEGORIES} value={sp.get('category') || ''} onChange={(e) => update({ category: e.target.value })} />
      <div>
        <span className="mb-1 block text-sm font-semibold">Salary per year</span>
        <div className="flex items-center gap-2">
          <input className="input" type="number" min="0" placeholder="Min" defaultValue={sp.get('salaryMin') || ''} onBlur={(e) => update({ salaryMin: e.target.value })} aria-label="Minimum salary" />
          <input className="input" type="number" min="0" placeholder="Max" defaultValue={sp.get('salaryMax') || ''} onBlur={(e) => update({ salaryMax: e.target.value })} aria-label="Maximum salary" />
        </div>
      </div>
      {hasFilters && <Button variant="outline" className="w-full" onClick={clear}>Clear all filters</Button>}
    </div>
  );

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row">
        <label className="card flex flex-1 items-center gap-2 px-3"><Search className="h-5 w-5 text-muted" />
          <input className="w-full bg-transparent py-3 outline-none" placeholder="Search by title, skill or keyword" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search jobs" />
        </label>
        <select className="input sm:w-48" value={sp.get('sort') || 'latest'} onChange={(e) => update({ sort: e.target.value })} aria-label="Sort by">
          <option value="latest">Newest first</option><option value="salary_high">Highest salary</option><option value="most_viewed">Most viewed</option>
          {q && <option value="relevance">Best match</option>}
        </select>
        <Button variant="outline" className="lg:hidden" onClick={() => setShowFilters((s) => !s)}><SlidersHorizontal className="h-4 w-4" />Filters</Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[17rem_1fr]">
        <aside className={`card h-fit p-5 lg:sticky lg:top-20 ${showFilters ? 'block' : 'hidden lg:block'}`}>{Filters}</aside>
        <section aria-live="polite">
          {error ? <ErrorState message={rtkErr(error)} onRetry={refetch} /> : (
            <>
              <p className="mb-3 text-sm text-muted">{loading ? 'Searching…' : `${data?.pagination?.total ?? 0} jobs found`}</p>
              <div className={`space-y-3 transition ${isFetching && !loading ? 'opacity-60' : ''}`}>
                {loading ? Array.from({ length: 5 }, (_, i) => <JobCardSkeleton key={i} />)
                  : data?.jobs?.map((j) => <JobCard key={j._id} job={j} showSave={user?.role === 'jobseeker'} onToggleSave={toggleSave} />)}
              </div>
              {!loading && !data?.jobs?.length && <EmptyState icon={SearchX} title="No jobs match these filters" text="Try a broader keyword or remove a filter." action={hasFilters && <Button onClick={clear}>Clear filters</Button>} />}
              <Pagination pagination={data?.pagination} onPage={(p) => { update({ page: p }); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
            </>
          )}
        </section>
      </div>
    </div>
  );
}
