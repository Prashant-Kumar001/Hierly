import { useState } from "react";
import { Megaphone } from "lucide-react";
import toast from "react-hot-toast";
import { rtkErr, useAnnounceMutation, useAuditLogsQuery } from "../../api/rtk";
import {
  Button,
  ErrorState,
  PageHeader,
  Pagination,
  Select,
  Skeleton,
  Tabs,
  Textarea,
  Toggle,
} from "../../components/ui";
import { formatDate } from "../../utils/format";
import { AdminNav } from "./AdminHome";

export default function AdminAudit() {
  const [tab, setTab] = useState("log");
  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);
  const { data, isLoading, error, refetch } = useAuditLogsQuery({
    action,
    page,
    limit: 20,
  });
  const [announce, { isLoading: sending }] = useAnnounceMutation();
  const [form, setForm] = useState({
    message: "",
    audience: "all",
    sendEmail: false,
  });

  const send = async (e) => {
    e.preventDefault();
    try {
      const r = await announce(form).unwrap();
      toast.success(r._message);
      setForm({ message: "", audience: "all", sendEmail: false });
      setTab("log");
    } catch (err) {
      toast.error(rtkErr(err));
    }
  };
  return (
    <div>
      <PageHeader title="Activity & announcements" />
      <AdminNav active="/admin/audit" />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "log", label: "Audit log" },
          { value: "announce", label: "Send announcement" },
        ]}
      />
      <div className="mt-4">
        {tab === "announce" ? (
          <form onSubmit={send} className="card max-w-xl space-y-4 p-6">
            <p className="flex items-center gap-2 text-sm text-muted">
              <Megaphone className="h-4 w-4" />
              Appears in every selected user&apos;s notification bell, in real
              time.
            </p>
            <Select
              label="Audience"
              options={[
                { value: "all", label: "Everyone" },
                { value: "jobseeker", label: "Job seekers" },
                { value: "recruiter", label: "Recruiters" },
              ]}
              value={form.audience}
              onChange={(e) => setForm({ ...form, audience: e.target.value })}
            />
            <Textarea
              label="Message"
              rows={4}
              maxLength={250}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              hint={`${form.message.length}/250`}
            />
            <Toggle
              label="Also send by email"
              description="Skips nobody, so use sparingly."
              checked={form.sendEmail}
              onChange={(v) => setForm({ ...form, sendEmail: v })}
            />
            <Button
              type="submit"
              loading={sending}
              disabled={form.message.trim().length < 5}
            >
              Send announcement
            </Button>
          </form>
        ) : (
          <>
            <div className="mb-4 max-w-xs">
              <Select
                placeholder="All actions"
                options={[
                  { value: "company", label: "Company reviews" },
                  { value: "user", label: "User bans" },
                  { value: "job", label: "Job moderation" },
                  { value: "system", label: "Announcements" },
                ]}
                value={action}
                onChange={(e) => {
                  setAction(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter"
              />
            </div>
            {error ? (
              <ErrorState message={rtkErr(error)} onRetry={refetch} />
            ) : isLoading ? (
              <Skeleton className="h-64" />
            ) : (
              <div className="card overflow-x-auto">
                <table className="w-full min-w-160 text-left text-sm">
                  <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
                    <tr>
                      <th className="px-4 py-3">When</th>
                      <th className="px-4 py-3">Admin</th>
                      <th className="px-4 py-3">Action</th>
                      <th className="px-4 py-3">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {data.logs.map((l) => (
                      <tr key={l._id}>
                        <td className="whitespace-nowrap px-4 py-3 text-muted">
                          {formatDate(l.createdAt, {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        <td className="px-4 py-3">{l.actor?.fullName}</td>
                        <td className="px-4 py-3">
                          <span className="chip">{l.action}</span>
                        </td>
                        <td className="px-4 py-3">{l.summary}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!data.logs.length && (
                  <p className="p-8 text-center text-muted">
                    No activity recorded yet.
                  </p>
                )}
              </div>
            )}
            <Pagination pagination={data?.pagination} onPage={setPage} />
          </>
        )}
      </div>
    </div>
  );
}
