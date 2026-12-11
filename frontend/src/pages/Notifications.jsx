import { useState } from "react";
import { useNavigate } from "react-router";
import { Bell, CheckCheck } from "lucide-react";
import toast from "react-hot-toast";
import {
  rtkErr,
  useDeleteNotificationMutation,
  useNotificationsQuery,
  useReadAllNotificationsMutation,
  useReadNotificationMutation,
} from "../api/rtk";
import NotificationItem from "../components/NotificationItem";
import {
  Button,
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
  Skeleton,
  Tabs,
} from "../components/ui";

export default function Notifications() {
  const nav = useNavigate();
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState("");
  const { data, isLoading, error, refetch } = useNotificationsQuery({
    page,
    limit: 15,
    unread: unreadOnly,
  });
  const [read] = useReadNotificationMutation();
  const [readAll, { isLoading: markingAll }] =
    useReadAllNotificationsMutation();
  const [remove] = useDeleteNotificationMutation();

  const open = (n) => {
    if (!n.isRead) read(n._id);
    if (n.link) nav(n.link);
  };
  const del = async (id) => {
    try {
      await remove(id).unwrap();
    } catch (e) {
      toast.error(rtkErr(e));
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Notifications"
        action={
          data?.unreadCount > 0 && (
            <Button
              variant="outline"
              className="w-full sm:w-auto"
              loading={markingAll}
              onClick={() => readAll()}
            >
              <CheckCheck className="h-4 w-4" />
              Mark all read
            </Button>
          )
        }
      />
      <Tabs
        value={unreadOnly}
        onChange={(v) => {
          setUnreadOnly(v);
          setPage(1);
        }}
        tabs={[
          { value: "", label: "All" },
          { value: "true", label: "Unread", count: data?.unreadCount },
        ]}
      />
      <div className="mt-4">
        {error ? (
          <ErrorState message={rtkErr(error)} onRetry={refetch} />
        ) : isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-20 w-full" />
            ))}
          </div>
        ) : !data.notifications.length ? (
          <EmptyState
            icon={Bell}
            title={unreadOnly ? "You are all caught up" : "Nothing here yet"}
            text="Updates on your applications, interviews and messages will show up here."
          />
        ) : (
          <div className="card divide-y divide-line overflow-hidden">
            {data.notifications.map((n) => (
              <NotificationItem
                key={n._id}
                n={n}
                onOpen={open}
                onDelete={del}
              />
            ))}
          </div>
        )}
        <Pagination pagination={data?.pagination} onPage={setPage} />
      </div>
    </div>
  );
}
