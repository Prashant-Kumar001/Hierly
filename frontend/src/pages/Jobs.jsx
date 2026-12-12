import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { useSelector } from "react-redux";
import { Search, SearchX, SlidersHorizontal, X } from "lucide-react";
import clsx from "clsx";
import toast from "react-hot-toast";
import { rtkErr, useSearchJobsQuery, useToggleSaveMutation } from "../api/rtk";
import { useDebounce } from "../hooks/useDebounce";
import JobCard from "../components/JobCard";
import {
  Button,
  EmptyState,
  ErrorState,
  Input,
  JobCardSkeleton,
  Modal,
  Pagination,
  Select,
} from "../components/ui";
import {
  CATEGORIES,
  EXPERIENCE_LEVELS,
  JOB_TYPES,
  WORK_MODES,
} from "../utils/constants";

const MULTI = {
  workMode: ["Work mode", WORK_MODES],
  jobType: ["Job type", JOB_TYPES],
  experienceLevel: ["Experience", EXPERIENCE_LEVELS],
};
const QUICK = [
  ["workMode", "Remote"],
  ["workMode", "Hybrid"],
  ["experienceLevel", "Fresher"],
  ["jobType", "Internship"],
  ["jobType", "Full-time"],
  ["jobType", "Part-time"],
];
const FILTER_KEYS = [
  "location",
  "workMode",
  "jobType",
  "experienceLevel",
  "category",
  "salaryMin",
  "salaryMax",
];
const fmtMoney = (v) => Number(v).toLocaleString("en-IN");

export default function Jobs() {
  const [sp, setSp] = useSearchParams();
  const user = useSelector((s) => s.auth.user);
  const [q, setQ] = useState(sp.get("q") || "");
  const [loc, setLoc] = useState(sp.get("location") || "");
  const [sheet, setSheet] = useState(false);
  const dq = useDebounce(q);
  const dloc = useDebounce(loc);

  const update = (patch) => {
    const next = new URLSearchParams(sp);
    Object.entries(patch).forEach(([k, v]) =>
      v === "" || v == null || (Array.isArray(v) && !v.length)
        ? next.delete(k)
        : next.set(k, Array.isArray(v) ? v.join(",") : v),
    );
    if (!("page" in patch)) next.delete("page");
    setSp(next, { replace: true });
  };
  useEffect(() => {
    if (dq !== (sp.get("q") || ""))
      update({ q: dq }); /* eslint-disable-next-line */
  }, [dq]);
  useEffect(() => {
    if (dloc !== (sp.get("location") || ""))
      update({ location: dloc }); /* eslint-disable-next-line */
  }, [dloc]);

  const params = Object.fromEntries(sp.entries());
  const {
    data,
    isLoading: loading,
    isFetching,
    error,
    refetch,
  } = useSearchJobsQuery({ ...params, limit: 10 });
  const [toggleSaveJob] = useToggleSaveMutation();

  const list = (name) => sp.get(name)?.split(",").filter(Boolean) || [];
  const toggleMulti = (name, val) => {
    const cur = list(name);
    update({
      [name]: cur.includes(val) ? cur.filter((c) => c !== val) : [...cur, val],
    });
  };
  const toggleSave = async (job) => {
    try {
      const r = await toggleSaveJob(job._id).unwrap();
      toast.success(r.isSaved ? "Job saved" : "Removed from saved");
    } catch (e) {
      toast.error(rtkErr(e));
    }
  };
  const clear = () => {
    setQ("");
    setLoc("");
    setSp({}, { replace: true });
  };

  // removable chips for everything that is currently filtering the list
  const active = [
    ...Object.keys(MULTI).flatMap((k) =>
      list(k).map((v) => ({
        id: `${k}:${v}`,
        label: v,
        remove: () => update({ [k]: list(k).filter((x) => x !== v) }),
      })),
    ),
    ...(sp.get("category")
      ? [
          {
            id: "category",
            label: sp.get("category"),
            remove: () => update({ category: "" }),
          },
        ]
      : []),
    ...(sp.get("location")
      ? [
          {
            id: "location",
            label: sp.get("location"),
            remove: () => {
              setLoc("");
              update({ location: "" });
            },
          },
        ]
      : []),
    ...(sp.get("salaryMin") || sp.get("salaryMax")
      ? [
          {
            id: "salary",
            label: `₹${sp.get("salaryMin") ? fmtMoney(sp.get("salaryMin")) : "0"} - ${sp.get("salaryMax") ? fmtMoney(sp.get("salaryMax")) : "any"}`,
            remove: () => update({ salaryMin: "", salaryMax: "" }),
          },
        ]
      : []),
  ];
  const filterCount =
    FILTER_KEYS.reduce(
      (n, k) => n + (k in MULTI ? list(k).length : sp.get(k) ? 1 : 0),
      0,
    ) + (sp.get("salaryMin") && sp.get("salaryMax") ? -1 : 0);
  const total = data?.pagination?.total ?? 0;

  const salaryApply = (e) => {
    if (e.type === "blur" || e.key === "Enter")
      update({ [e.target.name]: e.target.value });
  };
  const FilterFields = (
    <div className="space-y-6">
      <Input
        label="Location"
        placeholder="e.g. Lucknow"
        value={loc}
        onChange={(e) => setLoc(e.target.value)}
      />
      {Object.entries(MULTI).map(([name, [label, opts]]) => (
        <fieldset key={name}>
          <legend className="mb-2 text-sm font-semibold">{label}</legend>
          <div className="flex flex-wrap gap-2">
            {opts.map((o) => {
              const on = list(name).includes(o);
              return (
                <button
                  key={o}
                  type="button"
                  onClick={() => toggleMulti(name, o)}
                  aria-pressed={on}
                  className={clsx(
                    "rounded-full border px-3.5 py-1.5 text-sm font-medium transition",
                    on
                      ? "border-brand bg-brand text-brand-ink"
                      : "border-line text-muted hover:border-brand hover:text-brand",
                  )}
                >
                  {o}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
      <Select
        label="Category"
        placeholder="All categories"
        options={CATEGORIES}
        value={sp.get("category") || ""}
        onChange={(e) => update({ category: e.target.value })}
      />
      <div>
        <span className="mb-1 block text-sm font-semibold">
          Salary per year (₹)
        </span>
        <div className="flex items-center gap-2">
          <input
            className="input"
            name="salaryMin"
            type="number"
            inputMode="numeric"
            min="0"
            placeholder="Min"
            defaultValue={sp.get("salaryMin") || ""}
            onBlur={salaryApply}
            onKeyDown={salaryApply}
            aria-label="Minimum salary"
          />
          <span className="text-muted">to</span>
          <input
            className="input"
            name="salaryMax"
            type="number"
            inputMode="numeric"
            min="0"
            placeholder="Max"
            defaultValue={sp.get("salaryMax") || ""}
            onBlur={salaryApply}
            onKeyDown={salaryApply}
            aria-label="Maximum salary"
          />
        </div>
      </div>
    </div>
  );

  return (
    <div>
      {/* search bar: sticks under the header on phones */}
      <div className="sticky top-16 z-20 -mx-4 border-b border-line bg-canvas/95 px-4 py-3 backdrop-blur lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0 lg:pb-4">
        <div className="flex gap-2">
          <label className="card flex min-w-0 flex-1 items-center gap-2 px-3">
            <Search className="h-5 w-5 shrink-0 text-muted" />
            <input
              className="w-full min-w-0 bg-transparent py-2.5 text-base outline-none sm:text-sm lg:py-3"
              placeholder="Search jobs, skills, companies"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Search jobs"
              enterKeyHint="search"
            />
            {q && (
              <button
                onClick={() => setQ("")}
                className="rounded-full p-1 text-muted hover:text-ink"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </label>
          <button
            onClick={() => setSheet(true)}
            className="btn-outline relative shrink-0 px-3.5 lg:hidden"
            aria-label="Open filters"
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span className="hidden min-[400px]:inline">Filters</span>
            {filterCount > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-[11px] font-bold text-brand-ink">
                {filterCount}
              </span>
            )}
          </button>
          <select
            className="input hidden w-48 lg:block"
            value={sp.get("sort") || "latest"}
            onChange={(e) => update({ sort: e.target.value })}
            aria-label="Sort by"
          >
            <option value="latest">Newest first</option>
            <option value="salary_high">Highest salary</option>
            <option value="most_viewed">Most viewed</option>
            {q && <option value="relevance">Best match</option>}
          </select>
        </div>
        {/* one-tap filters (phones and tablets) */}
        <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-0.5 lg:hidden scrollbar-none">
          {QUICK.map(([k, v]) => {
            const on = list(k).includes(v);
            return (
              <button
                key={`${k}${v}`}
                onClick={() => toggleMulti(k, v)}
                aria-pressed={on}
                className={clsx(
                  "shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition",
                  on
                    ? "border-brand bg-brand text-brand-ink"
                    : "border-line bg-surface text-muted",
                )}
              >
                {v}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 grid gap-6 lg:grid-cols-[17rem_1fr]">
        <aside className="card hidden h-fit p-5 lg:sticky lg:top-20 lg:block">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-bold">Filters</h2>
            {active.length > 0 && (
              <button
                onClick={clear}
                className="text-sm font-semibold text-brand"
              >
                Clear all
              </button>
            )}
          </div>
          {FilterFields}
        </aside>

        <section aria-live="polite" className="min-w-0">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-sm text-muted">
              {loading
                ? "Searching…"
                : `${total.toLocaleString("en-IN")} job${total === 1 ? "" : "s"} found`}
            </p>
            <select
              className="input w-auto max-w-38 py-1.5 lg:hidden"
              value={sp.get("sort") || "latest"}
              onChange={(e) => update({ sort: e.target.value })}
              aria-label="Sort by"
            >
              <option value="latest">Newest</option>
              <option value="salary_high">Top salary</option>
              <option value="most_viewed">Most viewed</option>
              {q && <option value="relevance">Best match</option>}
            </select>
          </div>
          {active.length > 0 && (
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {active.map((a) => (
                <button
                  key={a.id}
                  onClick={a.remove}
                  className="chip gap-1.5 py-1.5! pr-2"
                  aria-label={`Remove filter ${a.label}`}
                >
                  {a.label}
                  <X className="h-3.5 w-3.5" />
                </button>
              ))}
              <button
                onClick={clear}
                className="text-sm font-semibold text-muted underline-offset-2 hover:underline"
              >
                Clear all
              </button>
            </div>
          )}

          {error ? (
            <ErrorState message={rtkErr(error)} onRetry={refetch} />
          ) : (
            <>
              <div
                className={clsx(
                  "space-y-3 transition",
                  isFetching && !loading && "opacity-60",
                )}
              >
                {loading
                  ? Array.from({ length: 5 }, (_, i) => (
                      <JobCardSkeleton key={i} />
                    ))
                  : data?.jobs?.map((j) => (
                      <JobCard
                        key={j._id}
                        job={j}
                        showSave={user?.role === "jobseeker"}
                        onToggleSave={toggleSave}
                      />
                    ))}
              </div>
              {!loading && !data?.jobs?.length && (
                <EmptyState
                  icon={SearchX}
                  title="No jobs match these filters"
                  text="Try a broader keyword or remove a filter."
                  action={
                    (active.length > 0 || q) && (
                      <Button onClick={clear}>Clear filters</Button>
                    )
                  }
                />
              )}
              <Pagination
                pagination={data?.pagination}
                onPage={(p) => {
                  update({ page: p });
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              />
            </>
          )}
        </section>
      </div>

      {/* phones: filters open as a bottom sheet; results update live behind it */}
      <Modal
        open={sheet}
        onClose={() => setSheet(false)}
        title="Filters"
        footer={
          <>
            <Button variant="outline" onClick={clear}>
              Clear all
            </Button>
            <Button onClick={() => setSheet(false)}>
              {loading
                ? "Show jobs"
                : `Show ${total.toLocaleString("en-IN")} job${total === 1 ? "" : "s"}`}
            </Button>
          </>
        }
      >
        {FilterFields}
      </Modal>
    </div>
  );
}
