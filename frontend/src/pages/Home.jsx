import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useDispatch, useSelector } from "react-redux";
import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  Code,
  Database,
  Globe2,
  Handshake,
  Headphones,
  Landmark,
  Lightbulb,
  MapPin,
  Megaphone,
  MessageSquare,
  Palette,
  Radio,
  Search,
  Send,
  Sparkles,
  UserPlus,
  Users,
  Workflow,
  X,
} from "lucide-react";
import {
  useHomeStatsQuery,
  useRecommendedJobsQuery,
  useSearchJobsQuery,
} from "../api/rtk";
import { clearRecent } from "../features/recentSlice";
import JobCard from "../components/JobCard";
import { Avatar, JobCardSkeleton, Skeleton } from "../components/ui";
import { formatSalary } from "../utils/format";

const CATEGORY_ICON = {
  Engineering: Code,
  Design: Palette,
  Product: Lightbulb,
  Marketing: Megaphone,
  Sales: Handshake,
  Data: Database,
  Operations: Workflow,
  Finance: Landmark,
  "Human Resources": Users,
  "Customer Support": Headphones,
};
const POPULAR = [
  "React",
  "Remote",
  "Fresher",
  "Data Analyst",
  "Product Manager",
  "Lucknow",
];
const fmt = (n) => (n == null ? "-" : n.toLocaleString("en-IN"));

const SectionHead = ({ title, subtitle, to, cta = "View all" }) => (
  <div className="mb-5 flex items-end justify-between gap-3">
    <div>
      <h2 className="text-2xl font-bold sm:text-3xl">{title}</h2>
      {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
    </div>
    {to && (
      <Link
        to={to}
        className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-brand"
      >
        {cta}
        <ArrowRight className="h-4 w-4" />
      </Link>
    )}
  </div>
);

export default function Home() {
  const nav = useNavigate();
  const dispatch = useDispatch();
  const user = useSelector((s) => s.auth.user);
  const recent = useSelector((s) => s.recent.jobs);
  const [q, setQ] = useState("");
  const [loc, setLoc] = useState("");
  const latest = useSearchJobsQuery({ limit: 6, sort: "latest" });
  const overview = useHomeStatsQuery();
  const isSeeker = user?.role === "jobseeker";
  const rec = useRecommendedJobsQuery(undefined, { skip: !isSeeker });
  const stats = overview.data?.stats;
  const preview = latest.data?.jobs?.slice(0, 3) || [];

  const go = (e) => {
    e.preventDefault();
    nav(
      `/jobs?${new URLSearchParams({ ...(q && { q }), ...(loc && { location: loc }) })}`,
    );
  };

  return (
    <div className="space-y-14 sm:space-y-20">
      {/* ---------------------------------------------------------------- hero */}
      <section className="hero-bg relative -mx-4 -mt-6 overflow-hidden px-4 pb-10 pt-10 sm:-mt-8 sm:pb-16 sm:pt-16">
        <div
          className="grid-dots pointer-events-none absolute inset-0"
          aria-hidden="true"
        />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-3 py-1 text-xs font-semibold text-muted backdrop-blur">
              <Radio className="h-3.5 w-3.5 text-emerald-500" />
              {stats
                ? `${fmt(stats.openJobs)} roles open right now`
                : "Live job board"}
            </span>
            <h1 className="mt-4 text-4xl font-bold leading-[1.05] sm:text-6xl">
              Find work that fits{" "}
              <span className="text-brand">your next step.</span>
            </h1>
            <p className="mt-4 max-w-xl text-base text-muted sm:text-lg">
              Every company is verified by our team, and you can follow each
              application from submitted to hired, with live updates.
            </p>

            <form
              onSubmit={go}
              className="card mt-7 flex max-w-2xl flex-col gap-1 p-2 shadow-pop sm:flex-row sm:gap-0"
            >
              <label className="flex flex-1 items-center gap-2 px-3">
                <Search className="h-5 w-5 shrink-0 text-muted" />
                <input
                  className="w-full bg-transparent py-3 text-base outline-none sm:text-sm"
                  placeholder="Job title, skill or keyword"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  aria-label="Keyword"
                />
              </label>
              <label className="flex flex-1 items-center gap-2 border-t border-line px-3 sm:border-l sm:border-t-0">
                <MapPin className="h-5 w-5 shrink-0 text-muted" />
                <input
                  className="w-full bg-transparent py-3 text-base outline-none sm:text-sm"
                  placeholder="City or remote"
                  value={loc}
                  onChange={(e) => setLoc(e.target.value)}
                  aria-label="Location"
                />
              </label>
              <button className="btn-primary px-6 py-3 sm:ml-1">Search</button>
            </form>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted">Popular:</span>
              {POPULAR.map((t) => (
                <Link
                  key={t}
                  to={`/jobs?q=${encodeURIComponent(t)}`}
                  className="rounded-full border border-line bg-surface/70 px-3 py-1 text-muted transition hover:border-brand hover:text-brand"
                >
                  {t}
                </Link>
              ))}
            </div>
          </div>

          {/* live preview of real jobs (desktop only) */}
          <div
            className="relative hidden lg:block"
            aria-hidden={preview.length === 0}
          >
            <div className="space-y-3">
              {latest.isLoading
                ? Array.from({ length: 3 }, (_, i) => (
                    <Skeleton key={i} className="h-24" />
                  ))
                : preview.map((j, i) => (
                    <Link
                      key={j._id}
                      to={`/jobs/${j._id}`}
                      className={`card flex items-center gap-3 p-4 shadow-pop transition hover:-translate-y-0.5 hover:border-brand ${i === 1 ? "translate-x-8" : i === 2 ? "-translate-x-2" : ""}`}
                    >
                      <Avatar
                        src={j.company?.logoUrl}
                        name={j.company?.name}
                        size="h-11 w-11"
                        square
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold">{j.title}</p>
                        <p className="truncate text-xs text-muted">
                          {j.company?.name} · {j.location}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand">
                        {formatSalary(j.salaryRange)}
                      </span>
                    </Link>
                  ))}
            </div>
            <div className="card absolute -bottom-5 -left-4 flex items-center gap-2 px-4 py-2.5 text-sm font-semibold shadow-pop">
              <BadgeCheck className="h-5 w-5 text-emerald-500" />
              Verified employers only
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- stats */}
      <section aria-label="Platform numbers" className="-mt-6 sm:-mt-10">
        <dl className="card grid grid-cols-2 sm:grid-cols-4 sm:divide-x sm:divide-line">
          {[
            [Briefcase, "Open jobs", stats?.openJobs],
            [Building2, "Verified companies", stats?.companies],
            [Globe2, "Remote roles", stats?.remoteJobs],
            [CheckCircle2, "People hired", stats?.hires],
          ].map(([Icon, label, value], i) => (
            <div
              key={label}
              className={`flex items-center gap-3 p-4 sm:p-5 ${i < 2 ? "border-b border-line sm:border-b-0" : ""} ${i % 2 === 0 ? "border-r border-line sm:border-r-0" : ""}`}
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <dd className="font-display text-2xl font-bold leading-none">
                  {overview.isLoading ? (
                    <Skeleton className="h-6 w-14" />
                  ) : (
                    fmt(value)
                  )}
                </dd>
                <dt className="mt-1 truncate text-xs text-muted">{label}</dt>
              </div>
            </div>
          ))}
        </dl>
      </section>

      {/* ---------------------------------------------------------------- categories */}
      {(overview.isLoading || overview.data?.categories?.length > 0) && (
        <section>
          <SectionHead
            title="Browse by category"
            subtitle="Jump straight to the kind of work you do."
            to="/jobs"
            cta="All jobs"
          />
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
            {overview.isLoading
              ? Array.from({ length: 8 }, (_, i) => (
                  <Skeleton key={i} className="h-24" />
                ))
              : overview.data.categories.map((c) => {
                  const Icon = CATEGORY_ICON[c.label] || Briefcase;
                  return (
                    <Link
                      key={c.label}
                      to={`/jobs?category=${encodeURIComponent(c.label)}`}
                      className="card group flex flex-col gap-3 p-4 transition hover:-translate-y-0.5 hover:border-brand hover:shadow-pop sm:p-5"
                    >
                      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-soft text-brand transition group-hover:bg-brand group-hover:text-brand-ink">
                        <Icon className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="font-bold leading-tight">{c.label}</p>
                        <p className="text-sm text-muted">
                          {c.count} open role{c.count === 1 ? "" : "s"}
                        </p>
                      </div>
                    </Link>
                  );
                })}
          </div>
        </section>
      )}

      {/* ---------------------------------------------------------------- personal */}
      {isSeeker && rec.data?.jobs?.length > 0 && (
        <section>
          <SectionHead
            title="Recommended for you"
            subtitle="Matched on your skills, location and experience."
            to="/profile"
            cta="Improve matches"
          />
          <div className="grid gap-4 lg:grid-cols-2">
            {rec.data.jobs.slice(0, 4).map((j) => (
              <div key={j._id} className="relative">
                {j.matchedSkills?.length > 0 && (
                  <span className="absolute right-3 top-3 z-10 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    {j.matchedSkills.length} skill match
                    {j.matchedSkills.length > 1 ? "es" : ""}
                  </span>
                )}
                <JobCard job={j} />
              </div>
            ))}
          </div>
        </section>
      )}

      {recent.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <Clock className="h-5 w-5 text-muted" />
              Recently viewed
            </h2>
            <button
              onClick={() => dispatch(clearRecent())}
              className="inline-flex items-center gap-1 text-sm text-muted hover:text-rose-600"
            >
              <X className="h-4 w-4" />
              Clear
            </button>
          </div>
          <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
            {recent.map((j) => (
              <li key={j._id} className="shrink-0 snap-start">
                <Link
                  to={`/jobs/${j._id}`}
                  className="card block w-60 p-4 transition hover:border-brand"
                >
                  <p className="truncate font-bold">{j.title}</p>
                  <p className="truncate text-sm text-muted">{j.company}</p>
                  <p className="truncate text-xs text-muted">{j.location}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ---------------------------------------------------------------- newest */}
      <section>
        <SectionHead
          title="Newest jobs"
          subtitle="Fresh from verified employers."
          to="/jobs"
        />
        <div className="grid gap-4 lg:grid-cols-2">
          {latest.isLoading
            ? Array.from({ length: 4 }, (_, i) => <JobCardSkeleton key={i} />)
            : latest.data?.jobs?.map((j) => <JobCard key={j._id} job={j} />)}
        </div>
        {!latest.isLoading && !latest.data?.jobs?.length && (
          <p className="card p-8 text-center text-muted">
            No jobs are open right now. Check back soon.
          </p>
        )}
      </section>

      {/* ---------------------------------------------------------------- top companies */}
      {overview.data?.topCompanies?.length > 0 && (
        <section>
          <SectionHead
            title="Top hiring companies"
            subtitle="Companies with the most open roles."
            to="/companies"
            cta="All companies"
          />
          <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
            {overview.data.topCompanies.slice(0, 8).map((c) => (
              <li key={c._id} className="w-64 shrink-0 snap-start sm:w-auto">
                <Link
                  to={`/companies/${c._id}`}
                  className="card flex h-full items-center gap-3 p-4 transition hover:-translate-y-0.5 hover:border-brand hover:shadow-pop"
                >
                  <Avatar
                    src={c.logoUrl}
                    name={c.name}
                    size="h-12 w-12"
                    square
                  />
                  <div className="min-w-0">
                    <p className="truncate font-bold">{c.name}</p>
                    <p className="truncate text-xs text-muted">
                      {c.industry || c.location}
                    </p>
                    <p className="mt-0.5 text-xs font-semibold text-brand">
                      {c.openJobs} open role{c.openJobs === 1 ? "" : "s"}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ---------------------------------------------------------------- how it works */}
      <section>
        <SectionHead
          title="How it works"
          subtitle="From profile to offer in three steps."
        />
        <ol className="grid gap-4 md:grid-cols-3">
          {[
            [
              UserPlus,
              "Create your profile",
              "Add your skills, experience and a PDF resume once. Reuse it on every application.",
            ],
            [
              Send,
              "Apply in a few taps",
              "Answer a screening question or two, add a cover letter and send. Duplicate applications are blocked for you.",
            ],
            [
              MessageSquare,
              "Track and talk",
              "Watch your status move from viewed to shortlisted to interview, and chat with the recruiter directly.",
            ],
          ].map(([Icon, title, text], i) => (
            <li key={title} className="card relative p-6">
              <span className="absolute right-5 top-4 font-display text-5xl font-bold text-line">
                {i + 1}
              </span>
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand text-brand-ink">
                <Icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-lg font-bold">{title}</h3>
              <p className="mt-1 text-sm text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------------------------------------------------------------- why us */}
      <section
        aria-label="Why Hirely"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        {[
          [
            BadgeCheck,
            "Verified companies",
            "An admin reviews every employer before a job goes live.",
          ],
          [
            Radio,
            "Live updates",
            "Instant notifications for views, shortlists and interviews.",
          ],
          [
            Sparkles,
            "Smart matches",
            "Recommendations based on your skills, not paid placement.",
          ],
          [
            Landmark,
            "Salary transparency",
            "See what roles actually pay with our salary insights.",
          ],
        ].map(([Icon, title, text]) => (
          <div
            key={title}
            className="rounded-xl border border-line bg-surface p-5"
          >
            <Icon className="h-6 w-6 text-brand" />
            <h3 className="mt-3 font-bold">{title}</h3>
            <p className="mt-1 text-sm text-muted">{text}</p>
          </div>
        ))}
      </section>

      {/* ---------------------------------------------------------------- CTAs */}
      {!user && (
        <section className="grid gap-4 md:grid-cols-2">
          <div className="relative overflow-hidden rounded-2xl bg-brand p-7 text-brand-ink sm:p-9">
            <h2 className="text-2xl font-bold sm:text-3xl">
              Looking for your next role?
            </h2>
            <p className="mt-2 max-w-sm opacity-90">
              Create a free profile, get matched to jobs and apply in seconds.
            </p>
            <Link
              to="/signup"
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-bold text-slate-900 hover:bg-slate-100"
            >
              Create profile
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Search
              className="absolute -bottom-6 -right-4 h-36 w-36 opacity-10"
              aria-hidden="true"
            />
          </div>
          <div className="relative overflow-hidden rounded-2xl border border-line bg-surface p-7 sm:p-9">
            <h2 className="text-2xl font-bold sm:text-3xl">
              Hiring? Post a job today.
            </h2>
            <p className="mt-2 max-w-sm text-muted">
              A built-in ATS with a kanban board, interview scheduling and
              direct messaging.
            </p>
            <Link to="/signup" className="btn-primary mt-6 px-5 py-2.5">
              Start hiring
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Building2
              className="absolute -bottom-6 -right-4 h-36 w-36 text-brand opacity-10"
              aria-hidden="true"
            />
          </div>
        </section>
      )}
    </div>
  );
}
