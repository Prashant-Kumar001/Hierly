const CUR = { INR: '₹', USD: '$', EUR: '€', GBP: '£' };
const short = (n, cur) => {
  if (cur === 'INR') return n >= 1e7 ? `${+(n / 1e7).toFixed(1)}Cr` : n >= 1e5 ? `${+(n / 1e5).toFixed(1)}L` : n.toLocaleString('en-IN');
  return n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${+(n / 1e3).toFixed(0)}K` : String(n);
};
export const formatSalary = (r) => {
  if (!r || (r.min == null && r.max == null)) return 'Not disclosed';
  const s = CUR[r.currency] || `${r.currency} `;
  if (r.min != null && r.max != null) return `${s}${short(r.min, r.currency)} - ${s}${short(r.max, r.currency)}`;
  return r.min != null ? `From ${s}${short(r.min, r.currency)}` : `Up to ${s}${short(r.max, r.currency)}`;
};
export const formatDate = (d, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => (d ? new Date(d).toLocaleDateString('en-IN', opts) : '');
export const timeAgo = (d) => {
  const s = Math.floor((Date.now() - new Date(d)) / 1000);
  if (s < 60) return 'just now';
  const t = [[60, 'min'], [3600, 'hr'], [86400, 'day'], [2592000, 'month'], [31536000, 'year']];
  let unit = 'min', div = 60;
  for (const [limit, u] of t) { if (s >= limit) { unit = u; div = limit; } }
  const n = Math.floor(s / div);
  return `${n} ${unit}${n > 1 ? 's' : ''} ago`;
};
export const daysLeft = (d) => Math.ceil((new Date(d) - Date.now()) / 864e5);
export const initials = (name = '') => name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');
export const toInputDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
