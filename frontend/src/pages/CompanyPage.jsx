import { Link, useNavigate, useParams } from 'react-router';
import { useSelector } from 'react-redux';
import { BellPlus, BellRing, Building2, ExternalLink, MapPin, ShieldCheck, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { rtkErr, useCompanyQuery, useSearchJobsQuery, useToggleFollowMutation } from '../api/rtk';
import JobCard from '../components/JobCard';
import { Avatar, Button, ErrorState, JobCardSkeleton, Skeleton } from '../components/ui';

export default function CompanyPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const user = useSelector((s) => s.auth.user);
  const c = useCompanyQuery(id);
  const jobs = useSearchJobsQuery({ company: id, limit: 20 });
  const [follow, { isLoading: following }] = useToggleFollowMutation();

  if (c.isLoading) return <Skeleton className="h-48 w-full" />;
  if (c.error) return <ErrorState message={rtkErr(c.error)} onRetry={c.refetch} />;
  const { company, openJobs, followers, isFollowing } = c.data;

  const toggle = async () => {
    if (!user) return nav('/login', { state: { from: `/companies/${id}` } });
    try { const r = await follow(id).unwrap(); toast.success(r._message); } catch (e) { toast.error(rtkErr(e)); }
  };

  return (
    <div className="mx-auto max-w-4xl">
      <header className="card flex flex-col gap-5 p-6 sm:flex-row sm:items-center">
        <Avatar src={company.logoUrl} name={company.name} size="h-20 w-20" square />
        <div className="flex-1">
          <h1 className="flex items-center gap-2 text-3xl font-bold">{company.name}{company.isVerified && <ShieldCheck className="h-6 w-6 text-emerald-600" aria-label="Verified company" />}</h1>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
            {company.industry && <span className="inline-flex items-center gap-1.5"><Building2 className="h-4 w-4" />{company.industry}</span>}
            {company.location && <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" />{company.location}</span>}
            {company.companySize && <span className="inline-flex items-center gap-1.5"><Users className="h-4 w-4" />{company.companySize} people</span>}
            {company.website && <a href={company.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:text-brand"><ExternalLink className="h-4 w-4" />Website</a>}
          </div>
          <p className="mt-2 text-xs text-muted">{followers} follower{followers === 1 ? '' : 's'}</p>
        </div>
        {(!user || user.role === 'jobseeker') && (
          <Button variant={isFollowing ? 'outline' : 'primary'} loading={following} onClick={toggle}>
            {isFollowing ? <><BellRing className="h-4 w-4" />Following</> : <><BellPlus className="h-4 w-4" />Follow</>}
          </Button>)}
      </header>
      {company.description && <section className="mt-8"><h2 className="mb-2 text-xl font-bold">About</h2><p className="whitespace-pre-line leading-relaxed">{company.description}</p></section>}
      <section className="mt-8">
        <h2 className="mb-4 text-xl font-bold">Open roles ({openJobs})</h2>
        <div className="space-y-3">
          {jobs.isLoading ? <JobCardSkeleton /> : jobs.data?.jobs?.map((j) => <JobCard key={j._id} job={j} />)}
          {!jobs.isLoading && !jobs.data?.jobs?.length && <p className="card p-6 text-center text-muted">No open roles at the moment. {user?.role === 'jobseeker' && 'Follow this company to hear when they post one. '}<Link to="/jobs" className="font-semibold text-brand">Browse other jobs</Link></p>}
        </div>
      </section>
    </div>
  );
}
