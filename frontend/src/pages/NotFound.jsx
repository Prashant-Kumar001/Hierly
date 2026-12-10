import { Link } from 'react-router';

export default function NotFound() {
  return (
    <div className="py-24 text-center">
      <p className="font-display text-7xl font-bold text-brand">404</p>
      <h1 className="mt-3 text-2xl font-bold">This page does not exist</h1>
      <p className="mt-1 text-muted">The link may be broken, or the job may have been removed.</p>
      <Link to="/jobs" className="btn-primary mt-6">Browse jobs</Link>
    </div>
  );
}
