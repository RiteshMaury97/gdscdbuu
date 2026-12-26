"use client";

import Link from "next/link";
import Image from "next/image";
import { useMemo, useState } from "react";
import type { EventRecord } from "@/lib/events";
import { eventDate } from "@/lib/events";
import { changeEventStatus, deleteEvent, duplicateEvent } from "../actions";
import type { MasterDataItem } from "@/lib/master-data";

export default function EventList({
  events,
  eventTypes,
}: {
  events: EventRecord[];
  eventTypes: MasterDataItem[];
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [when, setWhen] = useState("all");
  const [type, setType] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [notice, setNotice] = useState("");
  const filtered = useMemo(
    () =>
      events.filter(
        (event) =>
          event.title.toLowerCase().includes(search.toLowerCase()) &&
          (status === "all" || event.status === status) &&
          (type === "all" || event.type === type) &&
          (when === "all" ||
            (when === "upcoming"
              ? new Date(event.startAt).getTime() >= Date.now()
              : new Date(event.endAt).getTime() < Date.now())) &&
          (!from ||
            new Date(event.startAt).getTime() >= new Date(from).getTime()) &&
          (!to ||
            new Date(event.startAt).getTime() <=
              new Date(`${to}T23:59:59`).getTime()),
      ),
    [events, search, status, when, type, from, to],
  );
  async function act(action: () => Promise<void>, success: string) {
    setNotice("");
    try {
      await action();
      setNotice(success);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Action failed.");
    }
  }
  return (
    <section className="rounded-2xl border border-border bg-card p-4 sm:p-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <label className="sr-only" htmlFor="event-search">
          Search events
        </label>
        <input
          id="event-search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by title"
          className="min-w-0 flex-1 rounded-xl border border-border px-3 py-2.5"
        />
        <label className="sr-only" htmlFor="event-status">
          Filter status
        </label>
        <select
          id="event-status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-xl border border-border px-3 py-2.5"
        >
          <option value="all">All statuses</option>
          {["draft", "published", "cancelled", "completed"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <label className="sr-only" htmlFor="event-type">
          Filter type
        </label>
        <select
          id="event-type"
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="rounded-xl border border-border px-3 py-2.5"
        >
          <option value="all">All types</option>
          {eventTypes.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="event-when">
          Upcoming or past
        </label>
        <select
          id="event-when"
          value={when}
          onChange={(e) => setWhen(e.target.value)}
          className="rounded-xl border border-border px-3 py-2.5"
        >
          <option value="all">Any date</option>
          <option value="upcoming">Upcoming</option>
          <option value="past">Past</option>
        </select>
        <label className="sr-only" htmlFor="event-from">
          Start date
        </label>
        <input
          id="event-from"
          aria-label="From date"
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className="rounded-xl border border-border px-3 py-2.5"
        />
        <label className="sr-only" htmlFor="event-to">
          End date
        </label>
        <input
          id="event-to"
          aria-label="To date"
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="rounded-xl border border-border px-3 py-2.5"
        />
      </div>
      {notice && (
        <p role="status" className="mt-3 text-sm text-gblue">
          {notice}
        </p>
      )}
      {filtered.length === 0 ? (
        <div className="py-12 text-center">
          <h2 className="text-lg font-semibold">
            {events.length
              ? "No matching events"
              : "Your first event starts here"}
          </h2>
          <p className="mt-2 text-sm text-mute">
            {events.length
              ? "Try another search or status."
              : "Create an event to share it with your community."}
          </p>
          {!events.length && (
            <Link
              href="/admin/events/new"
              className="mt-4 inline-flex rounded-full bg-gblue px-5 py-2.5 text-sm text-on-blue"
            >
              Create event
            </Link>
          )}
        </div>
      ) : (
        <div className="mt-5 hidden overflow-x-auto rounded-xl border border-border md:block">
          <table className="w-full min-w-[850px] border-collapse text-left text-sm">
            <thead className="bg-wash text-mute">
              <tr>
                {[
                  "Cover",
                  "Event",
                  "Date and time",
                  "Place / mode",
                  "Status",
                  "Registrations",
                  "Actions",
                ].map((x) => (
                  <th key={x} className="px-4 py-3 font-medium">
                    {x}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((event) => (
                <tr key={event.id} className="border-t border-border">
                  <td className="px-4 py-3">
                    {event.cover?.url ? (
                      <Image
                        src={event.cover.url}
                        alt=""
                        width={64}
                        height={48}
                        className="h-12 w-16 rounded-lg object-cover"
                      />
                    ) : (
                      <span className="grid h-12 w-16 place-items-center rounded-lg bg-wash text-xs text-mute">
                        No cover
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-medium">{event.title}</td>
                  <td className="px-4 py-3">
                    {eventDate(event.startAt, event.timeZone)}
                  </td>
                  <td className="px-4 py-3">
                    {event.venue?.name ?? event.mode}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-wash px-2.5 py-1 capitalize">
                      {event.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {event.counts?.registered ?? 0}
                    {event.registration?.capacity
                      ? ` / ${event.registration.capacity}`
                      : ""}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      <Link
                        href={`/admin/events/${event.id}`}
                        className="text-gblue"
                      >
                        Edit
                      </Link>
                      <Link
                        href={`/admin/events/${event.id}/registrations`}
                        className="text-gblue"
                      >
                        People
                      </Link>
                      <button
                        onClick={() =>
                          void act(
                            () => duplicateEvent(event.id),
                            "Draft copy created.",
                          )
                        }
                        className="text-mute"
                      >
                        Duplicate
                      </button>
                      <button
                        onClick={() =>
                          void act(
                            () =>
                              changeEventStatus(
                                event.id,
                                event.status === "published"
                                  ? "draft"
                                  : "published",
                              ),
                            "Event status updated.",
                          )
                        }
                        className="text-mute"
                      >
                        {event.status === "published" ? "Unpublish" : "Publish"}
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm(`Cancel “${event.title}”?`))
                            void act(
                              () => changeEventStatus(event.id, "cancelled"),
                              "Event cancelled.",
                            );
                        }}
                        className="text-gred"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => {
                          if (
                            window.confirm(
                              `Delete “${event.title}”? This cannot be undone.`,
                            )
                          )
                            void act(
                              () => deleteEvent(event.id),
                              "Event deleted.",
                            );
                        }}
                        className="text-gred"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {filtered.length > 0 && (
        <div className="mt-4 space-y-3 md:hidden">
          {filtered.map((event) => (
            <article
              key={event.id}
              className="rounded-xl border border-border p-4"
            >
              <div className="flex gap-3">
                {event.cover?.url && (
                  <Image
                    src={event.cover.url}
                    alt=""
                    width={64}
                    height={64}
                    className="size-16 rounded-lg object-cover"
                  />
                )}
                <div>
                  <h2 className="font-semibold">{event.title}</h2>
                  <p className="mt-1 text-sm text-mute">
                    {eventDate(event.startAt, event.timeZone)}
                  </p>
                  <p className="text-sm text-mute">
                    {event.status} · {event.counts?.registered ?? 0}{" "}
                    registrations
                  </p>
                </div>
              </div>
              <div className="mt-3 flex gap-4 text-sm">
                <Link className="text-gblue" href={`/admin/events/${event.id}`}>
                  Edit
                </Link>
                <Link
                  className="text-gblue"
                  href={`/admin/events/${event.id}/registrations`}
                >
                  Registrations
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
