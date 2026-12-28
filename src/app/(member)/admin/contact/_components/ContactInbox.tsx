"use client";

import { useMemo, useState } from "react";
import { markContactMessageReadAction } from "../actions";

type ContactMessage = {
  id: string;
  topic: string;
  name: string;
  email: string;
  message: string;
  unread: boolean;
  createdAt: string;
};

export default function ContactInbox({
  messages,
}: {
  messages: ContactMessage[];
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [unreadIds, setUnreadIds] = useState(() =>
    messages.filter((message) => message.unread).map((message) => message.id),
  );
  const [markingIds, setMarkingIds] = useState<string[]>([]);
  const [status, setStatus] = useState("");
  const visibleMessages = useMemo(() => {
    const query = search.trim().toLowerCase();
    return messages.filter((message) => {
      const isUnread = unreadIds.includes(message.id);
      const matchesFilter = filter === "all" || isUnread;
      const matchesSearch =
        !query ||
        `${message.topic} ${message.name} ${message.email} ${message.message}`
          .toLowerCase()
          .includes(query);
      return matchesFilter && matchesSearch;
    });
  }, [filter, messages, search, unreadIds]);

  async function markRead(id: string) {
    if (!unreadIds.includes(id) || markingIds.includes(id)) return;
    setMarkingIds((current) => [...current, id]);
    setStatus("");
    try {
      await markContactMessageReadAction(id);
      setUnreadIds((current) =>
        current.filter((messageId) => messageId !== id),
      );
    } catch (error) {
      setStatus(
        error instanceof Error
          ? error.message
          : "Could not mark message as read.",
      );
    } finally {
      setMarkingIds((current) =>
        current.filter((messageId) => messageId !== id),
      );
    }
  }

  return (
    <div className="space-y-6">
      <div
        aria-hidden="true"
        className="grid h-1.5 grid-cols-4 overflow-hidden rounded-full"
      >
        <span className="bg-gblue" />
        <span className="bg-gred" />
        <span className="bg-gyellow" />
        <span className="bg-ggreen" />
      </div>
      <header>
        <p className="text-xs font-semibold uppercase tracking-[.16em] text-gblue">
          Messages from the public contact form
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Contact inbox
        </h1>
        <p className="mt-2 text-sm text-mute">
          Showing the latest {messages.length} messages, {unreadIds.length}{" "}
          unread.
        </p>
      </header>

      <section aria-label="Contact messages" className="space-y-4">
        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-56 flex-1 text-sm font-medium text-ink">
            Search messages
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Name, email, topic or message"
              className="mt-1.5 block min-h-11 w-full rounded-full border border-line bg-card px-4 py-2.5 text-ink placeholder:text-mute"
            />
          </label>
          <div className="flex gap-2" role="group" aria-label="Filter messages">
            <button
              type="button"
              aria-pressed={filter === "all"}
              onClick={() => setFilter("all")}
              className={`min-h-11 rounded-full border px-4 py-2.5 text-sm font-semibold ${filter === "all" ? "border-gblue bg-gblue/10 text-gblue" : "border-line text-ink hover:bg-wash"}`}
            >
              All ({messages.length})
            </button>
            <button
              type="button"
              aria-pressed={filter === "unread"}
              onClick={() => setFilter("unread")}
              className={`min-h-11 rounded-full border px-4 py-2.5 text-sm font-semibold ${filter === "unread" ? "border-gblue bg-gblue/10 text-gblue" : "border-line text-ink hover:bg-wash"}`}
            >
              Unread ({unreadIds.length})
            </button>
          </div>
        </div>

        {status && (
          <p
            role="status"
            className="rounded-xl bg-gred/10 px-4 py-3 text-sm text-gred"
          >
            {status}
          </p>
        )}
        <div className="space-y-3" aria-live="polite">
          {visibleMessages.map((item) => {
            const unread = unreadIds.includes(item.id);
            return (
              <details
                key={item.id}
                onToggle={(event) => {
                  if (event.currentTarget.open) void markRead(item.id);
                }}
                className={`group rounded-2xl border bg-card ${unread ? "border-gblue/50" : "border-line"}`}
              >
                <summary className="cursor-pointer list-none rounded-2xl p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gblue sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="break-words font-semibold text-ink">
                          {item.topic}
                        </h2>
                        {unread && (
                          <span className="rounded-full bg-gblue/10 px-2.5 py-1 text-xs font-semibold text-gblue">
                            Unread
                          </span>
                        )}
                      </div>
                      <p className="mt-1 break-all text-sm text-mute">
                        {item.name} &lt;{item.email}&gt;
                      </p>
                    </div>
                    <time className="shrink-0 text-sm text-mute">
                      {item.createdAt}
                    </time>
                  </div>
                  <p className="mt-3 line-clamp-2 whitespace-pre-wrap break-words text-sm leading-6 text-mute">
                    {item.message}
                  </p>
                  <span className="mt-3 inline-block text-xs font-semibold text-gblue group-open:hidden">
                    Open message
                  </span>
                </summary>
                <div className="border-t border-line px-4 pb-4 pt-3 sm:px-5 sm:pb-5">
                  <p className="whitespace-pre-wrap break-words text-sm leading-7 text-ink">
                    {item.message}
                  </p>
                  <a
                    href={`mailto:${encodeURIComponent(item.email)}?subject=${encodeURIComponent(`Re: ${item.topic}`)}`}
                    className="mt-4 inline-flex min-h-10 items-center rounded-full bg-gblue px-4 py-2 text-sm font-semibold text-on-blue hover:opacity-90"
                  >
                    Reply by email
                  </a>
                </div>
              </details>
            );
          })}
          {visibleMessages.length === 0 && (
            <div className="rounded-2xl border border-dashed border-line bg-card p-8 text-center">
              <h2 className="font-semibold text-ink">
                {messages.length
                  ? "No messages match this view"
                  : "No contact messages yet"}
              </h2>
              <p className="mt-2 text-sm text-mute">
                {messages.length
                  ? "Try All or change your search."
                  : "New messages from the public contact form will appear here."}
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
