import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import clsx from 'clsx';
import toast from 'react-hot-toast';
import { rtkErr, useDeleteNotificationMutation, useNotificationsQuery, useReadAllNotificationsMutation, useReadNotificationMutation } from '../api/rtk';
import { Button, EmptyState, ErrorState, PageHeader, Pagination, Skeleton, Tabs } from '../components/ui';
import { timeAgo } from '../utils/format';

export default function Notifications() {
  const nav = useNavigate();
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState('');
  const { data, isLoading, error, refetch } = useNotificationsQuery({ page, limit: 15, unread: unreadOnly });
  const [read] = useReadNotificationMutation();
  const [readAll] = useReadAllNotificationsMutation();
  const [remove] = useDeleteNotificationMutation();

  const open = async (n) => {
    if (!n.isRead) read(n._id);
    if (n.link) nav(n.link);
  };
  const markAll = async () => { await readAll(); };
  const del = async (id) => { try { await remove(id).unwrap(); } catch (e) { toast.error(rtkErr(e)); } };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Notifications" action={data?.unreadCount > 0 && <Button variant="outline" onClick={markAll}><CheckCheck className="h-4 w-4" />Mark all read</Button>} />
      <Tabs value={unreadOnly} onChange={(v) => { setUnreadOnly(v); setPage(1); }} tabs={[{ value: '', label: 'All' }, { value: 'true', label: 'Unread', count: data?.unreadCount }]} />
      <div className="mt-4">
        {error ? <ErrorState message={rtkErr(error)} onRetry={refetch} /> : isLoading ? <div className="space-y-2">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
          : !data.notifications.length ? <EmptyState icon={Bell} title={unreadOnly ? 'You are all caught up' : 'Nothing here yet'} text="Updates on your applications, interviews and messages will show up here." />
          : (
            <ul className="card divide-y divide-line overflow-hidden">
              {data.notifications.map((n) => (
                <li key={n._id} className={clsx('flex items-center gap-3 px-4 py-3', !n.isRead && 'bg-brand-soft/40')}>
                  <button className="flex flex-1 items-start gap-3 text-left" onClick={() => open(n)}>
                    <span className={clsx('mt-2 h-2 w-2 shrink-0 rounded-full', n.isRead ? 'bg-transparent' : 'bg-brand')} />
                    <span><span className="block text-sm">{n.message}</span><span className="text-xs text-muted">{timeAgo(n.createdAt)}</span></span>
                  </button>
                  <button onClick={() => del(n._id)} className="rounded-md p-2 text-muted hover:bg-rose-500/10 hover:text-rose-600" aria-label="Delete notification"><Trash2 className="h-4 w-4" /></button>
                </li>))}
            </ul>)}
        <Pagination pagination={data?.pagination} onPage={setPage} />
      </div>
    </div>
  );
}
