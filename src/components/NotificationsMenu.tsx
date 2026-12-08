"use client";

import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import Dropdown from "@/components/Dropdown";

export type Notice = {
  id: string;
  title: string;
  time: string;
  href: string;
  read: boolean;
};

export default function NotificationsMenu({
  items,
  onMarkAllRead,
}: {
  items: Notice[];
  onMarkAllRead: () => void;
}) {
  const unread = items.filter((item) => !item.read).length;

  return (
    <Dropdown
      label={`Notifications${unread ? `, ${unread} unread` : ""}`}
      width="w-80"
      triggerClassName="relative flex size-10 shrink-0 items-center justify-center rounded-full text-mute hover:bg-wash"
      trigger={
        <>
          <Bell aria-hidden="true" className="size-5" />
          {unread > 0 && (
            <span className="absolute right-0 top-0 grid h-4 min-w-4 place-items-center rounded-full bg-gred px-1 text-[10px] font-semibold text-on-red">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </>
      }
    >
      {(close) => (
        <section aria-label="Notifications">
          <div className="flex items-center justify-between px-4 py-3">
            <h2 className="text-sm font-semibold">Notifications</h2>
            {unread > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="flex items-center gap-1 text-xs font-medium text-gblue hover:underline"
              >
                <CheckCheck aria-hidden="true" className="size-3.5" />
                Mark all read
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <div className="border-t border-border px-4 py-8 text-center">
              <p className="text-sm text-mute">You’re all caught up.</p>
              <Link
                href="/settings#notifications"
                onClick={close}
                className="mt-2 inline-block text-xs text-gblue hover:underline"
              >
                Notification preferences
              </Link>
            </div>
          ) : (
            <ul className="max-h-80 overflow-y-auto">
              {items.map((item) => (
                <li key={item.id} className="border-t border-border">
                  <Link
                    href={item.href}
                    onClick={close}
                    className="flex gap-3 px-4 py-3 text-sm hover:bg-wash"
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-1.5 size-2 shrink-0 rounded-full ${item.read ? "bg-transparent" : "bg-gblue"}`}
                    />
                    <span className="min-w-0">
                      <span className="block leading-snug">{item.title}</span>
                      <span className="text-xs text-mute">{item.time}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </Dropdown>
  );
}
