import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useDispatch, useSelector } from "react-redux";
import {
  Bookmark,
  BookmarkCheck,
  Briefcase,
  Calendar,
  CheckCircle2,
  Eye,
  Flag,
  MapPin,
  Share2,
  Users,
  Wallet,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  rtkErr,
  useGetJobQuery,
  useRelatedJobsQuery,
  useReportJobMutation,
  useToggleSaveMutation,
} from "../api/rtk";
import { viewedJob } from "../features/recentSlice";
import ApplyModal from "../components/ApplyModal";
import JobCard from "../components/JobCard";
import {
  Avatar,
  Badge,
  Button,
  ErrorState,
  Modal,
  Skeleton,
  Textarea,
} from "../components/ui";
import { daysLeft, formatDate, formatSalary, timeAgo } from "../utils/format";

const List = ({ title, items }) =>
  items?.length ? (
    <section className="mt-8">
      <h2 className="mb-3 text-lg font-bold">{title}</h2>
      <ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed marker:text-brand">
        {items.map((i, n) => (
          <li key={n}>{i}</li>
        ))}
      </ul>
    </section>
  ) : null;

export default function JobDetails() {
  const { id } = useParams();
  const nav = useNavigate();
  const dispatch = useDispatch();
  const user = useSelector((s) => s.auth.user);
  const { data, isLoading, error, refetch } = useGetJobQuery(id);
  const related = useRelatedJobsQuery(id);
  const [toggleSave] = useToggleSaveMutation();
  const [report] = useReportJobMutation();
  const [applyOpen, setApplyOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState("");
  const job = data?.job;

  // remember for the "recently viewed" strip on Home
  useEffect(() => {
    if (job)
      dispatch(
        viewedJob({
          _id: job._id,
          title: job.title,
          company: job.company?.name,
          location: job.location,
        }),
      );
  }, [job?._id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (isLoading)
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-5 w-1/3" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  if (error)
    return (
      <ErrorState
        message={
          error.status === 404
            ? "This job is closed or no longer exists."
            : rtkErr(error)
        }
        onRetry={refetch}
      />
    );
  const isSeeker = user?.role === "jobseeker";
  const left = daysLeft(job.deadline);
  const closed = job.status !== "active" || left < 0;

  const save = async () => {
    if (!user) return nav("/login", { state: { from: `/jobs/${id}` } });
    try {
      const r = await toggleSave(id).unwrap();
      toast.success(r.isSaved ? "Job saved" : "Removed from saved");
    } catch (e) {
      toast.error(rtkErr(e));
    }
  };
  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share)
        await navigator.share({
          title: job.title,
          text: `${job.title} at ${job.company?.name}`,
          url,
        });
      else {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied");
      }
    } catch {
      /* cancelled */
    }
  };
  const sendReport = async () => {
    try {
      await report({ id, reason }).unwrap();
      toast.success("Thanks, our team will review this job.");
      setReportOpen(false);
      setReason("");
    } catch (e) {
      toast.error(rtkErr(e));
    }
  };
  const applyBtn = () => {
    if (!user)
      return (
        <Link
          to="/login"
          state={{ from: `/jobs/${id}` }}
          className="btn-primary w-full"
        >
          Log in to apply
        </Link>
      );
    if (!isSeeker)
      return (
        <p className="text-center text-sm text-muted">
          Only job seeker accounts can apply.
        </p>
      );
    if (job.hasApplied)
      return (
        <div className="flex items-center justify-center gap-2 rounded-lg bg-emerald-500/10 py-2.5 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          Applied
        </div>
      );
    if (closed)
      return (
        <Button disabled className="w-full">
          Applications closed
        </Button>
      );
    return (
      <Button className="w-full" onClick={() => setApplyOpen(true)}>
        Apply now
      </Button>
    );
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-8 pb-24 lg:grid-cols-[1fr_20rem] lg:pb-0">
      <article>
        <div className="flex items-start gap-4">
          <Avatar
            src={job.company?.logoUrl}
            name={job.company?.name}
            size="h-16 w-16"
            square
          />
          <div>
            <h1 className="text-3xl font-bold">{job.title}</h1>
            <Link
              to={`/companies/${job.company?._id}`}
              className="text-muted hover:text-brand"
            >
              {job.company?.name}
            </Link>
            {job.status !== "active" && (
              <Badge status={job.status} className="ml-2" />
            )}
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-4 w-4" />
            {job.location}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Wallet className="h-4 w-4" />
            {formatSalary(job.salaryRange)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Briefcase className="h-4 w-4" />
            {job.workMode} · {job.jobType}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Eye className="h-4 w-4" />
            {job.viewsCount} views
          </span>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {job.skills?.map((s) => (
            <Link
              key={s}
              to={`/jobs?q=${encodeURIComponent(s)}`}
              className="chip hover:brightness-95"
            >
              {s}
            </Link>
          ))}
        </div>

        <section className="mt-8">
          <h2 className="mb-3 text-lg font-bold">About the role</h2>
          <p className="whitespace-pre-line text-[15px] leading-relaxed">
            {job.description}
          </p>
        </section>
        <List title="Responsibilities" items={job.responsibilities} />
        <List title="Requirements" items={job.requirements} />
        <List title="Benefits" items={job.benefits} />

        {related.data?.jobs?.length > 0 && (
          <section className="mt-12">
            <h2 className="mb-4 text-xl font-bold">Related jobs</h2>
            <div className="space-y-3">
              {related.data.jobs.slice(0, 4).map((j) => (
                <JobCard key={j._id} job={j} />
              ))}
            </div>
          </section>
        )}
      </article>

      <aside className="space-y-4 lg:sticky lg:top-20 lg:h-fit">
        <div className="card space-y-4 p-5">
          <div className="hidden lg:block">{applyBtn()}</div>
          <div className="hidden gap-2 lg:flex">
            {isSeeker && (
              <Button variant="outline" className="flex-1" onClick={save}>
                {job.isSaved ? (
                  <>
                    <BookmarkCheck className="h-4 w-4" />
                    Saved
                  </>
                ) : (
                  <>
                    <Bookmark className="h-4 w-4" />
                    Save
                  </>
                )}
              </Button>
            )}
            <Button
              variant="outline"
              className={isSeeker ? "" : "flex-1"}
              onClick={share}
              aria-label="Share job"
            >
              <Share2 className="h-4 w-4" />
              {!isSeeker && "Share"}
            </Button>
          </div>
          <dl className="space-y-3 border-t border-line pt-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">Experience</dt>
              <dd className="font-semibold">{job.experienceLevel}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Openings</dt>
              <dd className="inline-flex items-center gap-1 font-semibold">
                <Users className="h-3.5 w-3.5" />
                {job.openings}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Apply by</dt>
              <dd className="inline-flex items-center gap-1 font-semibold">
                <Calendar className="h-3.5 w-3.5" />
                {formatDate(job.deadline)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Posted</dt>
              <dd className="font-semibold">{timeAgo(job.createdAt)}</dd>
            </div>
          </dl>
          {!closed && left <= 7 && (
            <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-center text-sm font-semibold text-amber-700 dark:text-amber-300">
              {left <= 0
                ? "Closes today"
                : `Closes in ${left} day${left > 1 ? "s" : ""}`}
            </p>
          )}
        </div>
        <div className="card p-5 text-sm">
          <h3 className="mb-2 font-bold">About {job.company?.name}</h3>
          <p className="line-clamp-4 text-muted">
            {job.company?.description || "No company description yet."}
          </p>
          <Link
            to={`/companies/${job.company?._id}`}
            className="mt-3 inline-block font-semibold text-brand"
          >
            View company
          </Link>
        </div>
        {isSeeker && (
          <button
            onClick={() => setReportOpen(true)}
            className="mx-auto flex items-center gap-1.5 text-xs text-muted hover:text-rose-600"
          >
            <Flag className="h-3.5 w-3.5" />
            Report this job
          </button>
        )}
      </aside>

      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-2 border-t border-line bg-surface/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
        <div className="min-w-0 flex-1">{applyBtn()}</div>
        {isSeeker && (
          <Button
            variant="outline"
            onClick={save}
            aria-label={job.isSaved ? "Remove from saved" : "Save job"}
          >
            {job.isSaved ? (
              <BookmarkCheck className="h-4 w-4" />
            ) : (
              <Bookmark className="h-4 w-4" />
            )}
          </Button>
        )}
        <Button variant="outline" onClick={share} aria-label="Share job">
          <Share2 className="h-4 w-4" />
        </Button>
      </div>
      {isSeeker && (
        <ApplyModal
          job={job}
          user={user}
          open={applyOpen}
          onClose={() => setApplyOpen(false)}
        />
      )}
      <Modal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title="Report this job"
        footer={
          <>
            <Button variant="outline" onClick={() => setReportOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={reason.trim().length < 5}
              onClick={sendReport}
            >
              Send report
            </Button>
          </>
        }
      >
        <Textarea
          label="What is wrong with this posting?"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={300}
          placeholder="Spam, misleading, asks for payment…"
        />
      </Modal>
    </div>
  );
}
