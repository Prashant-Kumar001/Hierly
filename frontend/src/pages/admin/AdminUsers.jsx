import { useState } from "react";
import toast from "react-hot-toast";
import {
  rtkErr,
  useAdminUsersQuery,
  useBlockUserMutation,
} from "../../api/rtk";
import { useDebounce } from "../../hooks/useDebounce";
import {
  Badge,
  Button,
  ConfirmModal,
  ErrorState,
  PageHeader,
  Pagination,
  Select,
  Skeleton,
} from "../../components/ui";
import { formatDate, timeAgo } from "../../utils/format";
import { AdminNav } from "./AdminHome";

export default function AdminUsers() {
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [blocked, setBlocked] = useState("");
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState(null);
  const dq = useDebounce(q);
  const qu = useAdminUsersQuery({ q: dq, role, blocked, page, limit: 15 });
  const { data, isLoading: loading, refetch: reload } = qu;
  const error = qu.error ? rtkErr(q.error) : null;
  const [block] = useBlockUserMutation();

  const confirm = async () => {
    try {
      await block({ id: target._id, blocked: !target.isBlocked }).unwrap();
      toast.success(target.isBlocked ? "User unblocked" : "User blocked");
      setTarget(null);
    } catch (e) {
      toast.error(rtkErr(e));
    }
  };
  return (
    <div>
      <PageHeader title="Users" />
      <AdminNav active="/admin/users" />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <input
          className="input"
          placeholder="Search name or email"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          aria-label="Search users"
        />
        <Select
          placeholder="All roles"
          options={["jobseeker", "recruiter", "admin"]}
          value={role}
          onChange={(e) => {
            setRole(e.target.value);
            setPage(1);
          }}
          aria-label="Role"
        />
        <Select
          placeholder="Any status"
          options={[
            { value: "false", label: "Active" },
            { value: "true", label: "Blocked" },
          ]}
          value={blocked}
          onChange={(e) => {
            setBlocked(e.target.value);
            setPage(1);
          }}
          aria-label="Status"
        />
      </div>
      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : loading ? (
        <Skeleton className="h-96" />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-176 text-left text-sm">
            <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3">Last login</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.users.map((u) => (
                <tr key={u._id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{u.fullName}</p>
                    <p className="text-xs text-muted">
                      {u.email}
                      {u.company?.name && ` · ${u.company.name}`}
                    </p>
                  </td>
                  <td className="px-4 py-3 capitalize">{u.role}</td>
                  <td className="px-4 py-3">
                    {u.isBlocked ? (
                      <Badge status="rejected">Blocked</Badge>
                    ) : u.isVerified ? (
                      <Badge status="active">Active</Badge>
                    ) : (
                      <Badge status="draft">Unverified</Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 text-muted">
                    {formatDate(u.createdAt)}
                  </td>
                  <td className="px-4 py-3 text-muted">
                    {u.lastLoginAt ? timeAgo(u.lastLoginAt) : "Never"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {u.role !== "admin" && (
                      <Button
                        variant={u.isBlocked ? "outline" : "ghost"}
                        className={u.isBlocked ? "" : "text-rose-600!"}
                        onClick={() => setTarget(u)}
                      >
                        {u.isBlocked ? "Unban" : "Ban"}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!data.users.length && (
            <p className="p-8 text-center text-muted">No users match.</p>
          )}
        </div>
      )}
      <Pagination pagination={data?.pagination} onPage={setPage} />
      <ConfirmModal
        open={!!target}
        onClose={() => setTarget(null)}
        onConfirm={confirm}
        danger={!target?.isBlocked}
        title={target?.isBlocked ? "Unban this user?" : "Ban this user?"}
        confirmLabel={target?.isBlocked ? "Unban" : "Ban user"}
        text={
          target?.isBlocked
            ? `${target?.fullName} will be able to log in again.`
            : `${target?.fullName} will be logged out everywhere and unable to sign in.`
        }
      />
    </div>
  );
}
