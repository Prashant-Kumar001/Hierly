import { useState } from "react";
import { useSearchParams } from "react-router";
import { Building2, ExternalLink, ShieldCheck, ShieldX } from "lucide-react";
import toast from "react-hot-toast";
import {
  rtkErr,
  useAdminCompaniesQuery,
  useVerifyCompanyMutation,
} from "../../api/rtk";
import { useDebounce } from "../../hooks/useDebounce";
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
  Skeleton,
  Tabs,
} from "../../components/ui";
import { formatDate } from "../../utils/format";
import { AdminNav } from "./AdminHome";

export default function AdminCompanies() {
  const [sp, setSp] = useSearchParams();
  const verified = sp.get("verified") ?? "false";
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const dq = useDebounce(q);
  const qu = useAdminCompaniesQuery({
    verified: verified === "all" ? "" : verified,
    q: dq,
    page,
    limit: 10,
  });
  const { data, isLoading: loading, refetch: reload } = qu;
  const error = qu.error ? rtkErr(q.error) : null;
  const [verify] = useVerifyCompanyMutation();

  const review = async (c, approved) => {
    try {
      await verify({ id: c._id, approved }).unwrap();
      toast.success(approved ? `${c.name} verified` : "Verification revoked");
    } catch (e) {
      toast.error(rtkErr(e));
    }
  };
  return (
    <div>
      <PageHeader title="Company verification" />
      <AdminNav active="/admin/companies" />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="flex-1">
          <Tabs
            value={verified}
            onChange={(v) => {
              setSp({ verified: v });
              setPage(1);
            }}
            tabs={[
              { value: "false", label: "Pending" },
              { value: "true", label: "Verified" },
              { value: "all", label: "All" },
            ]}
          />
        </div>
        <input
          className="input sm:w-64"
          placeholder="Search company"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          aria-label="Search companies"
        />
      </div>
      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      ) : !data.companies.length ? (
        <EmptyState
          icon={Building2}
          title={verified === "false" ? "Queue is empty" : "No companies found"}
          text={
            verified === "false"
              ? "Every registered company has been reviewed."
              : undefined
          }
        />
      ) : (
        <ul className="space-y-3">
          {data.companies.map((c) => (
            <li
              key={c._id}
              className="card flex flex-col gap-4 p-5 md:flex-row md:items-center"
            >
              <Avatar src={c.logoUrl} name={c.name} size="h-14 w-14" square />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-bold">{c.name}</h3>
                  <Badge status={c.isVerified ? "active" : "draft"}>
                    {c.isVerified ? "Verified" : "Pending"}
                  </Badge>
                </div>
                <p className="text-sm text-muted">
                  {[
                    c.industry,
                    c.location,
                    c.companySize && `${c.companySize} people`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <p className="mt-1 text-sm text-muted">
                  Owner: {c.owner?.fullName} ({c.owner?.email}) · registered{" "}
                  {formatDate(c.createdAt)}
                </p>
                {c.description && (
                  <p className="mt-2 line-clamp-2 text-sm">{c.description}</p>
                )}
                {c.website && (
                  <a
                    href={c.website}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-brand"
                  >
                    {c.website}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
              <div className="flex gap-2">
                {!c.isVerified ? (
                  <Button onClick={() => review(c, true)}>
                    <ShieldCheck className="h-4 w-4" />
                    Approve
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    className="text-rose-600"
                    onClick={() => review(c, false)}
                  >
                    <ShieldX className="h-4 w-4" />
                    Revoke
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pagination pagination={data?.pagination} onPage={setPage} />
    </div>
  );
}
