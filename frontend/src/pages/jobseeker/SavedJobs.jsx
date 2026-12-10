import { useState } from 'react';
import { Link } from 'react-router';
import { Bell, Bookmark } from 'lucide-react';
import toast from 'react-hot-toast';
import { rtkErr, useFollowedCompaniesQuery, useSavedJobsQuery, useToggleFollowMutation, useToggleSaveMutation } from '../../api/rtk';
import JobCard from '../../components/JobCard';
import { Avatar, Badge, Button, EmptyState, ErrorState, JobCardSkeleton, PageHeader, Tabs } from '../../components/ui';

export default function SavedJobs() {
  const [tab, setTab] = useState('jobs');
  const saved = useSavedJobsQuery();
  const following = useFollowedCompaniesQuery();
  const [toggleSave] = useToggleSaveMutation();
  const [toggleFollow] = useToggleFollowMutation();

  const unsave = async (job) => { try { await toggleSave(job._id).unwrap(); toast.success('Removed from saved'); } catch (e) { toast.error(rtkErr(e)); } };
  const unfollow = async (c) => { try { await toggleFollow(c._id).unwrap(); toast.success(`Unfollowed ${c.name}`); } catch (e) { toast.error(rtkErr(e)); } };

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Saved" subtitle="Jobs you bookmarked and companies you follow." />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'jobs', label: 'Saved jobs', count: saved.data?.jobs.length }, { value: 'companies', label: 'Following', count: following.data?.companies.length }]} />
      <div className="mt-4">
        {tab === 'jobs' && (saved.error ? <ErrorState message={rtkErr(saved.error)} onRetry={saved.refetch} /> : saved.isLoading ? <div className="space-y-3">{Array.from({ length: 3 }, (_, i) => <JobCardSkeleton key={i} />)}</div>
          : !saved.data.jobs.length ? <EmptyState icon={Bookmark} title="No saved jobs yet" text="Tap the bookmark on any job to keep it here." action={<Link to="/jobs" className="btn-primary">Browse jobs</Link>} />
          : <div className="space-y-3">{saved.data.jobs.map((j) => (
              <div key={j._id} className="relative">
                {j.isExpired && <Badge status="closed" className="absolute right-14 top-5 z-10">Closed</Badge>}
                <div className={j.isExpired ? 'opacity-60' : ''}><JobCard job={j} showSave onToggleSave={unsave} /></div>
              </div>))}</div>)}

        {tab === 'companies' && (following.isLoading ? <JobCardSkeleton />
          : !following.data?.companies.length ? <EmptyState icon={Bell} title="Not following any company" text="Follow a company to get notified the moment it posts a new job." action={<Link to="/companies" className="btn-primary">Browse companies</Link>} />
          : <ul className="space-y-3">{following.data.companies.map((c) => (
              <li key={c._id} className="card flex items-center gap-4 p-4">
                <Avatar src={c.logoUrl} name={c.name} size="h-12 w-12" square />
                <div className="min-w-0 flex-1"><Link to={`/companies/${c._id}`} className="font-bold hover:text-brand">{c.name}</Link><p className="text-sm text-muted">{c.industry} · {c.openJobs} open role{c.openJobs === 1 ? '' : 's'}</p></div>
                {c.openJobs > 0 && <Link to={`/jobs?company=${c._id}`} className="btn-outline">View jobs</Link>}
                <Button variant="ghost" onClick={() => unfollow(c)}>Unfollow</Button>
              </li>))}</ul>)}
      </div>
    </div>
  );
}
