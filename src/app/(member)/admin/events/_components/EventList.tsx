"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CalendarDays, Users } from "lucide-react";
import type { EventRecord } from "@/lib/events";
import { eventDate } from "@/lib/events";
import { changeEventStatus, deleteEvent, duplicateEvent } from "../actions";
import type { MasterDataItem } from "@/lib/master-data";

function validDate(value: string) {
  const parsed = new Date(value);
  return value && !Number.isNaN(parsed.getTime()) ? parsed : null;
}

function dateParts(value: string, timeZone: string) {
  const parsed = validDate(value);
  if (!parsed) return { day: "—", month: "TBD", year: "Date to be set" };
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: timeZone || "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).formatToParts(parsed);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return { day: part("day"), month: part("month"), year: part("year") };
}

const statusStyle: Record<string, string> = {
  published: "bg-ggreen/10 text-ggreen",
  draft: "bg-gyellow/20 text-ink",
  cancelled: "bg-gred/10 text-gred",
  completed: "bg-gblue/10 text-gblue",
};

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
      events
        .filter((event) => {
          const start = validDate(event.startAt)?.getTime() ?? 0;
          const end = validDate(event.endAt)?.getTime() ?? 0;
          return (
            `${event.title} ${event.summary ?? ""}`.toLowerCase().includes(search.toLowerCase()) &&
            (status === "all" || event.status === status) &&
            (type === "all" || event.type === type) &&
            (when === "all" || (when === "upcoming" ? start >= Date.now() : end > 0 && end < Date.now())) &&
            (!from || start >= new Date(`${from}T00:00:00`).getTime()) &&
            (!to || start <= new Date(`${to}T23:59:59.999`).getTime())
          );
        })
        .sort((first, second) =>
          when === "past"
            ? String(second.startAt).localeCompare(String(first.startAt))
            : String(first.startAt).localeCompare(String(second.startAt)),
        ),
    [events, search, status, when, type, from, to],
  );

  async function act(action: () => Promise<void>, success: string) {
    setNotice("");
    try {
      await action();
      setNotice(success);
    } catch (error) {
      if (error && typeof error === "object" && "digest" in error && String(error.digest).startsWith("NEXT_REDIRECT")) throw error;
      setNotice(error instanceof Error ? error.message : "Action failed.");
    }
  }

  return (
    <section>
      <div className="flex flex-wrap gap-2.5 rounded-2xl border border-line bg-card p-4">
        <label className="min-w-48 flex-[2] text-xs font-medium text-mute">Search by title<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search events" className="mt-1.5 h-11 w-full rounded-full border border-line bg-paper px-4 text-sm text-ink" /></label>
        <label className="min-w-36 flex-1 text-xs font-medium text-mute">Status<select value={status} onChange={(event) => setStatus(event.target.value)} className="mt-1.5 h-11 w-full rounded-full border border-line bg-paper px-4 text-sm capitalize text-ink"><option value="all">All statuses</option>{["published", "draft", "cancelled", "completed"].map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
        <label className="min-w-36 flex-1 text-xs font-medium text-mute">Event type<select value={type} onChange={(event) => setType(event.target.value)} className="mt-1.5 h-11 w-full rounded-full border border-line bg-paper px-4 text-sm text-ink"><option value="all">All types</option>{eventTypes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
        <label className="min-w-32 flex-1 text-xs font-medium text-mute">Date<select value={when} onChange={(event) => setWhen(event.target.value)} className="mt-1.5 h-11 w-full rounded-full border border-line bg-paper px-4 text-sm text-ink"><option value="all">Any date</option><option value="upcoming">Upcoming</option><option value="past">Past</option></select></label>
        <label className="min-w-36 flex-1 text-xs font-medium text-mute">From<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="mt-1.5 h-11 w-full rounded-full border border-line bg-paper px-3 text-sm text-ink" /></label>
        <label className="min-w-36 flex-1 text-xs font-medium text-mute">To<input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="mt-1.5 h-11 w-full rounded-full border border-line bg-paper px-3 text-sm text-ink" /></label>
        {(search || status !== "all" || type !== "all" || when !== "all" || from || to) && <button type="button" onClick={() => { setSearch(""); setStatus("all"); setType("all"); setWhen("all"); setFrom(""); setTo(""); }} className="h-11 self-end rounded-full border border-line px-4 text-sm font-semibold text-ink hover:bg-wash">Clear filters</button>}
      </div>
      {notice && <p role="status" className="mt-3 rounded-xl bg-gblue/10 px-4 py-3 text-sm text-ink">{notice}</p>}
      {filtered.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-line bg-card px-6 py-12 text-center">
          <h2 className="text-lg font-semibold text-ink">{events.length ? "No matching events" : "Your first event starts here"}</h2>
          <p className="mt-2 text-sm text-mute">{events.length ? "Try another search or clear the filters." : "Create an event to share it with your community."}</p>
          {!events.length && <Link href="/admin/events/new" className="mt-4 inline-flex rounded-full bg-gblue px-5 py-2.5 text-sm font-semibold text-on-blue">Create event</Link>}
        </div>
      ) : (
        <div aria-live="polite" className="mt-4 space-y-3">
          {filtered.map((event) => {
            const parts = dateParts(event.startAt, event.timeZone);
            const place = event.mode === "online" ? event.online?.platform || "Online" : event.venue?.name || event.mode || "Place to be announced";
            const typeLabel = eventTypes.find((item) => item.value === event.type)?.label ?? event.type;
            return (
              <article key={event.id} className="grid gap-4 rounded-2xl border border-line bg-card p-4 sm:p-5 lg:grid-cols-[4.5rem_minmax(0,1fr)_auto] lg:items-center">
                <time dateTime={event.startAt || undefined} className="grid w-20 grid-cols-2 items-center gap-1 rounded-xl bg-gblue/10 px-2 py-2 text-center text-gblue sm:w-24 sm:grid-cols-1">
                  <span className="text-2xl font-bold leading-none sm:text-3xl">{parts.day}</span><span className="text-xs font-semibold uppercase">{parts.month}</span><span className="col-span-2 text-[10px] text-mute sm:col-span-1">{parts.year}</span>
                </time>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold text-ink">{event.title}</h2><span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusStyle[event.status] ?? "bg-wash text-mute"}`}>{event.status}</span></div>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-mute"><CalendarDays aria-hidden="true" className="size-4" />{eventDate(event.startAt, event.timeZone)}<span aria-hidden="true">·</span><span>{place}</span><span aria-hidden="true">·</span><span>{typeLabel}</span></p>
                  {event.summary && <p className="mt-2 line-clamp-2 text-sm text-mute">{event.summary}</p>}
                  <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-ink"><Users aria-hidden="true" className="size-3.5 text-gblue" />{event.counts?.registered ?? 0}{event.registration?.capacity ? ` / ${event.registration.capacity}` : ""} registrations</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3 lg:max-w-[25rem] lg:justify-end lg:border-0 lg:pt-0">
                  <Link href={`/admin/events/${event.id}`} className="rounded-full border border-line px-3.5 py-2 text-xs font-semibold text-gblue hover:bg-gblue/5">Edit</Link>
                  <Link href={`/admin/events/${event.id}/registrations`} className="rounded-full border border-line px-3.5 py-2 text-xs font-semibold text-ink hover:bg-wash">People</Link>
                  <button type="button" onClick={() => void act(() => duplicateEvent(event.id), "Draft copy created.")} className="rounded-full border border-line px-3.5 py-2 text-xs font-semibold text-ink hover:bg-wash">Duplicate</button>
                  <button type="button" onClick={() => void act(() => changeEventStatus(event.id, event.status === "published" ? "draft" : "published"), "Event status updated.")} className="rounded-full border border-line px-3.5 py-2 text-xs font-semibold text-ink hover:bg-wash">{event.status === "published" ? "Unpublish" : "Publish"}</button>
                  {event.status !== "cancelled" && event.status !== "completed" && <button type="button" onClick={() => { if (window.confirm(`Cancel “${event.title}”?`)) void act(() => changeEventStatus(event.id, "cancelled"), "Event cancelled."); }} className="rounded-full border border-gred/40 px-3.5 py-2 text-xs font-semibold text-gred hover:bg-gred/5">Cancel</button>}
                  <button type="button" onClick={() => { if (window.confirm(`Delete “${event.title}”? This cannot be undone.`)) void act(() => deleteEvent(event.id), "Event deleted."); }} className="rounded-full border border-gred/40 px-3.5 py-2 text-xs font-semibold text-gred hover:bg-gred/5">Delete</button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      <p className="mt-3 text-xs text-mute">Showing {filtered.length} of {events.length} events.</p>
    </section>
  );
}
