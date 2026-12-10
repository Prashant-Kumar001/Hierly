import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Bell, CheckCheck } from 'lucide-react';
import clsx from 'clsx';
import { useNotificationsQuery, useReadAllNotificationsMutation, useReadNotificationMutation } from '../api/rtk';
import { timeAgo } from '../utils/format';

export default function NotificationBell() {
  const nav = useNavigate();
  const { data } = useNotificationsQuery({ limit: 10 }); // refetched automatically when the socket invalidates 'Notifications'
  const [read] = useReadNotificationMutation();
  const [readAll] = useReadAllNotificationsMutation();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const items = data?.notifications || [];
  const unread = data?.unreadCount || 0;

  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const openItem = (n) => { setOpen(false); if (!n.isRead) read(n._id); if (n.link) nav(n.link); };

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="btn-ghost relative px-2.5" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} aria-expanded={open}>
        <Bell className="h-5 w-5" />
        {unread > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-88 max-w-[92vw] animate-rise overflow-hidden rounded-xl border border-line bg-surface shadow-pop">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h3 className="font-bold">Notifications</h3>
            {unread > 0 && <button onClick={() => readAll()} className="inline-flex items-center gap-1 text-xs font-semibold text-brand"><CheckCheck className="h-3.5 w-3.5" />Mark all read</button>}
          </div>
          <ul className="max-h-96 divide-y divide-line overflow-y-auto">
            {items.length === 0 && <li className="px-4 py-10 text-center text-sm text-muted">You are all caught up.</li>}
            {items.map((n) => (
              <li key={n._id}>
                <button onClick={() => openItem(n)} className={clsx('flex w-full gap-3 px-4 py-3 text-left hover:bg-brand-soft/50', !n.isRead && 'bg-brand-soft/40')}>
                  <span className={clsx('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.isRead ? 'bg-transparent' : 'bg-brand')} />
                  <span><span className="block text-sm">{n.message}</span><span className="text-xs text-muted">{timeAgo(n.createdAt)}</span></span>
                </button>
              </li>
            ))}
          </ul>
          <Link to="/notifications" onClick={() => setOpen(false)} className="block border-t border-line px-4 py-2.5 text-center text-sm font-semibold text-brand">View all</Link>
        </div>
      )}
    </div>
  );
}
