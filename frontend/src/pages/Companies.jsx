import { useState } from 'react';
import { Link } from 'react-router';
import { Building2, MapPin } from 'lucide-react';
import { rtkErr, useCompaniesQuery } from '../api/rtk';
import { useDebounce } from '../hooks/useDebounce';
import { Avatar, EmptyState, ErrorState, PageHeader, Pagination, Skeleton } from '../components/ui';

export default function Companies() {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const dq = useDebounce(q);
  const { data, isFetching, error, refetch } = useCompaniesQuery({ q: dq, page, limit: 12 });
  return (
    <div>
      <PageHeader title="Companies" subtitle="Every company here is verified by our team." />
      <input className="input mb-5 max-w-md" placeholder="Search companies" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search companies" />
      {error ? <ErrorState message={rtkErr(error)} onRetry={refetch} /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {!data ? Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-28" />) : data.companies.map((c) => (
              <Link key={c._id} to={`/companies/${c._id}`} className="card flex gap-4 p-5 transition hover:border-brand hover:shadow-pop">
                <Avatar src={c.logoUrl} name={c.name} size="h-14 w-14" square />
                <div className="min-w-0"><h2 className="truncate text-lg font-bold">{c.name}</h2><p className="truncate text-sm text-muted">{c.industry || 'Company'}</p>
                  {c.location && <p className="mt-1 flex items-center gap-1 text-xs text-muted"><MapPin className="h-3 w-3" />{c.location}</p>}</div>
              </Link>))}
          </div>
          {data && !data.companies.length && !isFetching && <EmptyState icon={Building2} title="No companies found" />}
          <Pagination pagination={data?.pagination} onPage={setPage} />
        </>
      )}
    </div>
  );
}
