import { Link, Outlet, useLocation } from 'react-router';
import { useEffect } from 'react';
import Navbar from './Navbar';

export default function Layout() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8"><Outlet /></main>
      <footer className="border-t border-line py-6 text-center text-sm text-muted">
        <p>© {new Date().getFullYear()} Hirely. <Link to="/jobs" className="hover:text-brand">Browse jobs</Link></p>
      </footer>
    </div>
  );
}
