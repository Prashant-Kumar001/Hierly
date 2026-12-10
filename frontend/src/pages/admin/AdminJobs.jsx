import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Eye, FileQuestion, Flag, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import {
  rtkErr,
  useAdminJobsQuery,
  useDismissFlagMutation,
  useRemoveJobAdminMutation,
} from "../../api/rtk";
import { useDebounce } from "../../hooks/useDebounce";
import {
  Badge,
  Button,
  ConfirmModal,
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
  Skeleton,
  Tabs,
} from "../../components/ui";
import { timeAgo } from "../../utils/format";
import { AdminNav } from "./AdminHome";

export default function AdminJobs() {
  const [sp, setSp] = useSearchParams();
  const flagged = sp.get("flagged") ?? "";
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [del, setDel] = useState(null);
  const dq = useDebounce(q);
  const qu = useAdminJobsQuery({ flagged, q: dq, page, limit: 12 });
  const { data, isLoading: loading, refetch: reload } = qu;
  const error = FileQuestion.error ? rtkErr(q.error) : null;
  const [dismiss] = useDismissFlagMutation();
  const [removeJob] = useRemoveJobAdminMutation();
  const adminApi = {
    dismissFlag: (id) => dismiss(id).unwrap(),
    removeJob: (id) => removeJob(id).unwrap(),
  };

  const act = async (fn, msg) => {
    try {
      await fn();
      toast.success(msg);
      setDel(null);
    } catch (e) {
      toast.error(rtkErr(e));
    }
  };
  return (
    <div>
      <PageHeader title="Job moderation" />
      <AdminNav active="/admin/jobs" />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="flex-1">
          <Tabs
            value={flagged}
            onChange={(v) => {
              setSp(v ? { flagged: v } : {});
              setPage(1);
            }}
            tabs={[
              { value: "", label: "All jobs" },
              { value: "true", label: "Flagged" },
            ]}
          />
        </div>
        <input
          className="input sm:w-64"
          placeholder="Search title"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          aria-label="Search jobs"
        />
      </div>
      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : loading ? (
        <Skeleton className="h-96" />
      ) : !data.jobs.length ? (
        <EmptyState
          icon={Flag}
          title="Nothing to review"
          text="No jobs match this view."
        />
      ) : (
        <ul className="space-y-3">
          {data.jobs.map((j) => (
            <li
              key={j._id}
              className={`card p-5 ${j.isFlagged ? "border-rose-500/40" : ""}`}
            >
              <div className="flex flex-col gap-3 md:flex-row md:items-start">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/jobs/${j._id}`}
                      className="text-lg font-bold hover:text-brand"
                    >
                      {j.title}
                    </Link>
                    <Badge status={j.status} />
                    {j.isFlagged && (
                      <Badge status="rejected">
                        Flagged · {j.reportsCount} reports
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted">
                    {j.company?.name}
                    {!j.company?.isVerified && " (unverified)"} · posted by{" "}
                    {j.postedBy?.fullName} ({j.postedBy?.email}) ·{" "}
                    {timeAgo(j.createdAt)} ·{" "}
                    <span className="inline-flex items-center gap-1">
                      <Eye className="h-3.5 w-3.5" />
                      {j.viewsCount}
                    </span>
                  </p>
                  {j.reports?.length > 0 && (
                    <ul className="mt-3 space-y-1 rounded-lg bg-rose-500/5 p-3 text-sm">
                      {j.reports.slice(0, 4).map((r, i) => (
                        <li key={i}>“{r.reason}”</li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="flex gap-2">
                  {j.isFlagged && (
                    <Button
                      variant="outline"
                      onClick={() =>
                        act(() => adminApi.dismissFlag(j._id), "Flag dismissed")
                      }
                    >
                      Dismiss flag
                    </Button>
                  )}
                  <Button variant="danger" onClick={() => setDel(j)}>
                    <Trash2 className="h-4 w-4" />
                    Remove
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pagination pagination={data?.pagination} onPage={setPage} />
      <ConfirmModal
        open={!!del}
        onClose={() => setDel(null)}
        danger
        title="Remove this job?"
        confirmLabel="Remove job"
        text={`"${del?.title}" and its applications will be permanently deleted. The poster is notified.`}
        onConfirm={() => act(() => adminApi.removeJob(del._id), "Job removed")}
      />
    </div>
  );
}
