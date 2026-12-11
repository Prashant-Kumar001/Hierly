import { useEffect } from "react";
import { Link, Outlet, useLocation } from "react-router";
import { Briefcase } from "lucide-react";
import Navbar from "./Navbar";

const COLUMNS = [
  {
    title: "Job seekers",
    links: [
      ["/jobs", "Browse jobs"],
      ["/companies", "Companies"],
      ["/insights", "Salary insights"],
      ["/signup", "Create a profile"],
    ],
  },
  {
    title: "Employers",
    links: [
      ["/signup", "Post a job"],
      ["/login", "Recruiter login"],
      ["/insights", "Market salaries"],
    ],
  },
  {
    title: "Account",
    links: [
      ["/login", "Log in"],
      ["/signup", "Sign up"],
      ["/forgot-password", "Reset password"],
      ["/settings", "Settings"],
    ],
  },
];

export default function Layout() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return (
    <div className="flex min-h-dvh flex-col">
      <Navbar />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:py-8">
        <Outlet />
      </main>
      <footer className="mt-8 border-t border-line bg-surface">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Link
              to="/"
              className="flex items-center gap-2 font-display text-xl font-bold"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-brand-ink">
                <Briefcase className="h-4 w-4" />
              </span>
              Hirely
            </Link>
            <p className="mt-3 max-w-xs text-sm text-muted">
              Verified companies, transparent hiring and live updates on every
              application.
            </p>
          </div>
          {COLUMNS.map((c) => (
            <nav key={c.title} aria-label={c.title}>
              <h2 className="mb-3 text-sm font-bold">{c.title}</h2>
              <ul className="space-y-2 text-sm text-muted">
                {c.links.map(([to, label]) => (
                  <li key={label}>
                    <Link to={to} className="hover:text-brand">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <p className="border-t border-line py-4 text-center text-xs text-muted">
          © {new Date().getFullYear()} Hirely. All rights reserved.
        </p>
      </footer>
    </div>
  );
}
