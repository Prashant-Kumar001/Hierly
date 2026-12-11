import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { useSelector } from "react-redux";
import { ArrowLeft, MessageSquare, Send } from "lucide-react";
import clsx from "clsx";
import toast from "react-hot-toast";
import {
  rtkErr,
  useSendMessageMutation,
  useThreadQuery,
  useThreadsQuery,
} from "../api/rtk";
import {
  Avatar,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
  Spinner,
} from "../components/ui";
import { timeAgo } from "../utils/format";

function Conversation({ id, onBack }) {
  const me = useSelector((s) => s.auth.user);
  const { data, isLoading, error } = useThreadQuery(id, {
    pollingInterval: 15000,
  }); // polling is only a fallback if the socket is down
  const [send, { isLoading: sending }] = useSendMessageMutation();
  const [text, setText] = useState("");
  const end = useRef(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [data?.messages?.length]);

  if (isLoading)
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner className="h-5 w-5 text-brand" />
      </div>
    );
  if (error) return <ErrorState message={rtkErr(error)} />;
  const { messages, context } = data;
  const lastMineId = [...messages]
    .reverse()
    .find((m) => String(m.sender) === String(me._id))?._id;

  const submit = async (e) => {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    try {
      await send({ id, body }).unwrap();
      setText("");
    } catch (err) {
      toast.error(rtkErr(err));
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex items-center gap-3 border-b border-line p-4">
        <button
          onClick={onBack}
          className="btn-ghost px-2 md:hidden"
          aria-label="Back to conversations"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <p className="truncate font-bold">{context.jobTitle}</p>
          <p className="truncate text-xs text-muted">
            {context.companyName} · {context.applicant.fullName}
          </p>
        </div>
      </header>
      <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
        {messages.length === 0 && (
          <p className="py-10 text-center text-sm text-muted">
            {context.canSend ? "Start the conversation." : "No messages yet."}
          </p>
        )}
        {messages.map((m) => {
          const mine = String(m.sender) === String(me._id);
          return (
            <div
              key={m._id}
              className={clsx("flex", mine ? "justify-end" : "justify-start")}
            >
              <div
                className={clsx(
                  "max-w-[80%] rounded-2xl px-4 py-2.5 text-sm",
                  mine
                    ? "rounded-br-sm bg-brand text-brand-ink"
                    : "rounded-bl-sm bg-line/70",
                )}
              >
                <p className="whitespace-pre-wrap wrap-break-word">{m.body}</p>
                <p
                  className={clsx(
                    "mt-1 text-[10px]",
                    mine ? "text-brand-ink/70" : "text-muted",
                  )}
                >
                  {timeAgo(m.createdAt)}
                  {mine &&
                    m._id === lastMineId &&
                    (m.readAt ? " · Seen" : " · Sent")}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={end} />
      </div>
      {context.canSend ? (
        <form onSubmit={submit} className="flex gap-2 border-t border-line p-3">
          <textarea
            className="input max-h-32 resize-none"
            rows={1}
            value={text}
            maxLength={2000}
            placeholder="Write a message"
            aria-label="Message"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit(e);
              }
            }}
          />
          <button
            className="btn-primary px-4"
            disabled={sending || !text.trim()}
            aria-label="Send"
          >
            {sending ? <Spinner /> : <Send className="h-4 w-4" />}
          </button>
        </form>
      ) : (
        <p className="border-t border-line p-4 text-center text-sm text-muted">
          You can reply once the recruiter messages you.
        </p>
      )}
    </div>
  );
}

export default function Messages() {
  const [sp, setSp] = useSearchParams();
  const active = sp.get("app");
  const { data, isLoading, error, refetch } = useThreadsQuery(undefined, {
    pollingInterval: 30000,
  });
  const threads = data?.threads || [];

  return (
    <div>
      <PageHeader
        title="Messages"
        subtitle="Conversations about your applications."
      />
      {error ? (
        <ErrorState message={rtkErr(error)} onRetry={refetch} />
      ) : (
        <div className="card grid h-[calc(100dvh-13rem)] min-h-104 overflow-hidden md:grid-cols-[20rem_1fr]">
          <aside
            className={clsx(
              "overflow-y-auto border-line md:border-r",
              active && "hidden md:block",
            )}
          >
            {isLoading ? (
              <div className="space-y-2 p-3">
                {Array.from({ length: 5 }, (_, i) => (
                  <Skeleton key={i} className="h-16" />
                ))}
              </div>
            ) : threads.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  icon={MessageSquare}
                  title="No conversations"
                  text="Recruiters can message you about your applications. Recruiters start from the Applicants page."
                />
              </div>
            ) : (
              threads.map((t) => (
                <button
                  key={t.applicationId}
                  onClick={() => setSp({ app: t.applicationId })}
                  className={clsx(
                    "flex w-full gap-3 border-b border-line px-4 py-3 text-left hover:bg-brand-soft/40",
                    active === String(t.applicationId) && "bg-brand-soft/60",
                  )}
                >
                  <Avatar
                    src={t.counterpart.avatarUrl}
                    name={t.counterpart.fullName}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-bold">
                        {t.counterpart.fullName}
                      </p>
                      <span className="shrink-0 text-[10px] text-muted">
                        {timeAgo(t.lastMessage.createdAt)}
                      </span>
                    </div>
                    <p className="truncate text-xs text-muted">
                      {t.jobTitle} · {t.companyName}
                    </p>
                    <p
                      className={clsx(
                        "truncate text-sm",
                        t.unread ? "font-semibold" : "text-muted",
                      )}
                    >
                      {t.lastMessage.mine && "You: "}
                      {t.lastMessage.body}
                    </p>
                  </div>
                  {t.unread > 0 && (
                    <span className="mt-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5 text-[10px] font-bold text-brand-ink">
                      {t.unread}
                    </span>
                  )}
                </button>
              ))
            )}
          </aside>
          <section
            className={clsx(
              "min-h-0",
              !active && "hidden md:flex md:items-center md:justify-center",
            )}
          >
            {active ? (
              <Conversation key={active} id={active} onBack={() => setSp({})} />
            ) : (
              <p className="text-sm text-muted">Select a conversation</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
