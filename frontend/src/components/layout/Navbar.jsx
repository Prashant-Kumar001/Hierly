import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router";
import { useDispatch, useSelector } from "react-redux";
import {
  BarChart3,
  Bookmark,
  Briefcase,
  Building2,
  CalendarDays,
  FileText,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Settings,
  ShieldCheck,
  Sun,
  User,
  X,
} from "lucide-react";
import clsx from "clsx";
import toast from "react-hot-toast";
import { api, useLogoutMutation, useUnreadMessagesQuery } from "../../api/rtk";
import { clearUser } from "../../features/authSlice";
import { toggleTheme } from "../../features/themeSlice";
import NotificationBell from "../NotificationBell";
import { Avatar } from "../ui";

const MENUS = {
  jobseeker: [
    { to: "/profile", label: "My profile", icon: User },
    { to: "/saved", label: "Saved", icon: Bookmark },
    { to: "/applications", label: "My applications", icon: FileText },
    { to: "/interviews", label: "Interviews", icon: CalendarDays },
  ],
  recruiter: [
    { to: "/recruiter/dashboard", label: "Dashboard", icon: BarChart3 },
    { to: "/recruiter/jobs", label: "My jobs", icon: Briefcase },
    { to: "/interviews", label: "Interviews", icon: CalendarDays },
    { to: "/recruiter/company", label: "Company", icon: Building2 },
  ],
  admin: [{ to: "/admin", label: "Admin panel", icon: ShieldCheck }],
};

export default function Navbar() {
  const dispatch = useDispatch();
  const nav = useNavigate();
  const user = useSelector((s) => s.auth.user);
  const [logout] = useLogoutMutation();
  const { data: unreadData } = useUnreadMessagesQuery(undefined, {
    skip: !user || user.role === "admin",
    pollingInterval: 30000,
  });
  const unreadMsgs = unreadData?.count || 0;
  const [menu, setMenu] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const close = (e) =>
      ref.current && !ref.current.contains(e.target) && setMenu(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const doLogout = async () => {
    await logout();
    dispatch(clearUser());
    dispatch(api.util.resetApiState());
    setMenu(false);
    nav("/");
    toast.success("Logged out");
  };
  const links = [
    { to: "/jobs", label: "Find jobs" },
    { to: "/companies", label: "Companies" },
    { to: "/insights", label: "Salaries" },
    ...(user
      ? (MENUS[user.role] || []).map((m) => ({ to: m.to, label: m.label }))
      : []),
  ];
  const linkCls = ({ isActive }) =>
    clsx(
      "rounded-lg px-3 py-2 text-sm font-semibold transition",
      isActive ? "bg-brand-soft text-brand" : "text-muted hover:text-ink",
    );

  return (
    <header className="sticky top-0 z-30 border-b border-line before:absolute before:inset-0 before:-z-10 before:bg-surface/85 before:backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-3 sm:gap-4 sm:px-4">
        <Link
          to="/"
          className="flex items-center gap-2 font-display text-xl font-bold"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-brand-ink">
            <Briefcase className="h-4 w-4" />
          </span>
          Hirely
        </Link>
        <nav className="ml-4 hidden items-center gap-1 lg:flex">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.to === "/jobs"}
              className={linkCls}
            >
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
          <button
            onClick={() => dispatch(toggleTheme())}
            className="btn-ghost hidden px-2.5 sm:inline-flex"
            aria-label="Toggle dark mode"
          >
            <Sun className="hidden h-5 w-5 dark:block" />
            <Moon className="h-5 w-5 dark:hidden" />
          </button>
          {user ? (
            <>
              {user.role !== "admin" && (
                <Link
                  to="/messages"
                  className="btn-ghost relative px-2.5"
                  aria-label={`Messages${unreadMsgs ? `, ${unreadMsgs} unread` : ""}`}
                >
                  <MessageSquare className="h-5 w-5" />
                  {unreadMsgs > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-brand-ink">
                      {unreadMsgs > 9 ? "9+" : unreadMsgs}
                    </span>
                  )}
                </Link>
              )}
              <NotificationBell />
              <div className="relative" ref={ref}>
                <button
                  onClick={() => setMenu((m) => !m)}
                  className="ml-1 flex items-center gap-2 rounded-full p-0.5 hover:ring-2 hover:ring-brand/30"
                  aria-label="Account menu"
                  aria-expanded={menu}
                >
                  <Avatar
                    src={user.profile?.avatarUrl}
                    name={user.fullName}
                    size="h-9 w-9"
                  />
                </button>
                {menu && (
                  <div className="absolute right-0 mt-2 w-60 animate-rise rounded-xl border border-line bg-surface p-1.5 shadow-pop">
                    <div className="border-b border-line px-3 py-2">
                      <p className="truncate font-semibold">{user.fullName}</p>
                      <p className="truncate text-xs text-muted">
                        {user.email}
                      </p>
                    </div>
                    {(MENUS[user.role] || []).map((m) => (
                      <Link
                        key={m.to}
                        to={m.to}
                        onClick={() => setMenu(false)}
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-brand-soft"
                      >
                        <m.icon className="h-4 w-4 text-muted" />
                        {m.label}
                      </Link>
                    ))}
                    <Link
                      to="/settings"
                      onClick={() => setMenu(false)}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-brand-soft"
                    >
                      <Settings className="h-4 w-4 text-muted" />
                      Settings
                    </Link>
                    <button
                      onClick={doLogout}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-rose-600 hover:bg-rose-500/10"
                    >
                      <LogOut className="h-4 w-4" />
                      Log out
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-ghost">
                Log in
              </Link>
              <Link to="/signup" className="btn-primary hidden sm:inline-flex">
                Sign up
              </Link>
            </>
          )}
          <button
            className="btn-ghost px-2.5 lg:hidden"
            onClick={() => setDrawer((d) => !d)}
            aria-label="Menu"
          >
            {drawer ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      {drawer && (
        <nav className="border-t border-line bg-surface px-4 py-3 lg:hidden">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              onClick={() => setDrawer(false)}
              className={({ isActive }) =>
                clsx(
                  "block rounded-lg px-3 py-2.5 text-sm font-semibold",
                  isActive ? "bg-brand-soft text-brand" : "text-muted",
                )
              }
            >
              {l.label}
            </NavLink>
          ))}
          <button
            onClick={() => dispatch(toggleTheme())}
            className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-muted"
          >
            <Sun className="hidden h-4 w-4 dark:block" />
            <Moon className="h-4 w-4 dark:hidden" />
            Switch theme
          </button>
          {!user && (
            <Link
              to="/signup"
              onClick={() => setDrawer(false)}
              className="btn-primary mt-2 w-full"
            >
              Sign up
            </Link>
          )}
        </nav>
      )}
    </header>
  );
}
