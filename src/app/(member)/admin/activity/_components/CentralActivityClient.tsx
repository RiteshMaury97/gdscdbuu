"use client";

import { useEffect, useMemo, useState } from "react";

type ActivityRow = {
  id: string;
  uid: string;
  memberName: string;
  memberEmail: string;
  platform: string;
  website: string;
  type: string;
  description: string;
  targetType: string;
  targetId: string;
  success: boolean;
  createdAt: string | null;
};
type ActivityResponse = {
  items: ActivityRow[];
  page: number;
  limit: number;
  total: number;
};

const dateHeading = (value: string) =>
  new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00.000Z`));

const timeLabel = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
        timeZone: "UTC",
      }).format(new Date(value))
    : "—";

function pageNumbers(current: number, total: number) {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
  const values = new Set([1, total, current - 1, current, current + 1]);
  return [...values]
    .filter((page) => page >= 1 && page <= total)
    .sort((a, b) => a - b);
}

export default function CentralActivityClient() {
  const [query, setQuery] = useState("");
  const [platform, setPlatform] = useState("all");
  const [type, setType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<ActivityResponse>({
    items: [],
    page: 1,
    limit: 10,
    total: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      const params = new URLSearchParams({ page: String(page) });
      if (query.trim()) params.set("q", query.trim());
      if (platform !== "all") params.set("platform", platform);
      if (type.trim()) params.set("type", type.trim());
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      setLoading(true);
      setError("");
      try {
        const response = await fetch(`/api/admin/activity?${params}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = (await response.json()) as ActivityResponse & {
          error?: string;
        };
        if (!response.ok)
          throw new Error(data.error || "Could not load central activity.");
        setResult(data);
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === "AbortError")
          return;
        setError(
          cause instanceof Error
            ? cause.message
            : "Could not load central activity.",
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [page, query, platform, type, from, to]);

  const totalPages = Math.max(1, Math.ceil(result.total / result.limit));
  const groups = useMemo(() => {
    const grouped = new Map<string, ActivityRow[]>();
    for (const item of result.items) {
      const dateKey = item.createdAt?.slice(0, 10) ?? "unknown";
      const rows = grouped.get(dateKey) ?? [];
      rows.push(item);
      grouped.set(dateKey, rows);
    }
    return [...grouped.entries()];
  }, [result.items]);

  function clearFilters() {
    setQuery("");
    setPlatform("all");
    setType("");
    setFrom("");
    setTo("");
    setPage(1);
  }
  function updateFilter(setter: (value: string) => void, value: string) {
    setter(value);
    setPage(1);
  }

  return (
    <main className="mx-auto max-w-[70rem] space-y-5 px-4 py-8 sm:px-7">
      <div
        aria-hidden="true"
        className="grid h-1 grid-cols-4 overflow-hidden rounded-full"
      >
        <span className="bg-gblue" />
        <span className="bg-gred" />
        <span className="bg-gyellow" />
        <span className="bg-ggreen" />
      </div>
      <header>
        <p className="text-xs font-semibold uppercase tracking-[.16em] text-gblue">
          Organization-wide records
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">
          Central activity
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-mute">
          Login and recorded actions across connected platforms. Visible only to
          the configured superadmin.
        </p>
      </header>

      <form
        onSubmit={(event) => event.preventDefault()}
        className="grid gap-3 rounded-2xl border border-line bg-card p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-6"
      >
        <label className="text-xs font-medium text-ink lg:col-span-2">
          Search
          <input
            value={query}
            onChange={(event) => updateFilter(setQuery, event.target.value)}
            maxLength={100}
            placeholder="Member or action"
            className="mt-1.5 h-11 w-full rounded-xl border border-line bg-paper px-3 text-sm"
          />
        </label>
        <label className="text-xs font-medium text-ink">
          Platform
          <select
            value={platform}
            onChange={(event) => updateFilter(setPlatform, event.target.value)}
            className="mt-1.5 h-11 w-full rounded-xl border border-line bg-paper px-3 text-sm"
          >
            <option value="all">All platforms</option>
            <option value="gdg">GDG on Campus DBUU</option>
            <option value="awsSbgl">AWS SBGL</option>
          </select>
        </label>
        <label className="text-xs font-medium text-ink">
          Activity type
          <input
            value={type}
            onChange={(event) => updateFilter(setType, event.target.value)}
            maxLength={50}
            placeholder="For example LOGIN"
            className="mt-1.5 h-11 w-full rounded-xl border border-line bg-paper px-3 text-sm"
          />
        </label>
        <label className="text-xs font-medium text-ink">
          From
          <input
            type="date"
            value={from}
            onChange={(event) => updateFilter(setFrom, event.target.value)}
            className="mt-1.5 h-11 w-full rounded-xl border border-line bg-paper px-3 text-sm"
          />
        </label>
        <label className="text-xs font-medium text-ink">
          To
          <input
            type="date"
            value={to}
            onChange={(event) => updateFilter(setTo, event.target.value)}
            className="mt-1.5 h-11 w-full rounded-xl border border-line bg-paper px-3 text-sm"
          />
        </label>
        <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-6">
          <button
            type="button"
            onClick={clearFilters}
            className="h-11 rounded-full border border-line px-5 text-sm font-semibold text-ink hover:bg-wash"
          >
            Clear filters
          </button>
        </div>
      </form>

      <div
        className="flex min-h-6 flex-wrap items-center justify-between gap-2 text-sm text-mute"
        aria-live="polite"
      >
        <span>
          {loading
            ? "Loading activity…"
            : result.total
              ? `Showing ${(page - 1) * result.limit + 1}–${Math.min(page * result.limit, result.total)} of ${result.total} records`
              : "0 records"}
        </span>
        <span>Times shown in UTC.</span>
      </div>
      {error && (
        <p
          role="alert"
          className="rounded-2xl border border-gred/30 bg-gred/5 p-4 text-sm text-gred"
        >
          {error}
        </p>
      )}

      {!error && result.items.length > 0 && (
        <div aria-busy={loading} className="space-y-4">
          {groups.map(([day, rows]) => (
            <section
              key={day}
              className="overflow-hidden rounded-2xl border border-line bg-card shadow-sm"
            >
              <h2 className="bg-gblue/5 px-4 py-3 text-sm font-semibold text-gblue sm:px-5">
                {day === "unknown" ? "Date unavailable" : dateHeading(day)}
              </h2>
              <div className="divide-y divide-line">
                {rows.map((item) => (
                  <article
                    key={item.id}
                    className="flex flex-wrap items-start gap-x-4 gap-y-2 px-4 py-4 text-sm sm:px-5"
                  >
                    <time className="w-20 shrink-0 font-semibold tabular-nums text-ink">
                      {timeLabel(item.createdAt)}
                    </time>
                    <div className="min-w-48 flex-[1.2]">
                      <p className="font-semibold text-ink">
                        {item.memberName}
                      </p>
                      <p className="mt-0.5 break-all text-xs text-mute">
                        {item.memberEmail || item.uid || "Email unavailable"}
                      </p>
                    </div>
                    <div className="min-w-52 flex-[2]">
                      <p className="whitespace-pre-wrap break-words text-ink">
                        {item.description || item.type}
                      </p>
                      <p className="mt-1 break-words text-xs text-mute">
                        {item.type}
                        {item.website ? ` · ${item.website}` : ""}
                        {item.targetType ? ` · ${item.targetType}` : ""}
                        {item.targetId ? ` · ${item.targetId}` : ""}
                      </p>
                      <p className="mt-1 text-[11px] capitalize text-mute">
                        {item.platform}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${item.success ? "bg-ggreen/10 text-ggreen" : "bg-gred/10 text-gred"}`}
                    >
                      {item.success ? "Succeeded" : "Failed"}
                    </span>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
      {!loading && !error && result.items.length === 0 && (
        <div className="rounded-2xl border border-line bg-card px-6 py-12 text-center">
          <p className="font-semibold text-ink">
            No matching activity was found.
          </p>
          <p className="mt-1 text-sm text-mute">
            Clear the filters to see all activity.
          </p>
        </div>
      )}

      {!error && (
        <nav
          aria-label="Activity pagination"
          className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-line bg-card p-3 sm:flex-row"
        >
          <span className="text-sm text-mute">
            Page {page} of {totalPages}
          </span>
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="h-11 rounded-xl border border-line px-4 text-sm font-medium disabled:opacity-40"
            >
              Previous
            </button>
            {pageNumbers(page, totalPages).map((value, index, pages) => (
              <span key={value} className="contents">
                {index > 0 && pages[index - 1] !== value - 1 && (
                  <span aria-hidden="true" className="px-1 text-mute">
                    …
                  </span>
                )}
                <button
                  type="button"
                  aria-current={page === value ? "page" : undefined}
                  disabled={loading}
                  onClick={() => setPage(value)}
                  className={`size-11 rounded-xl border text-sm font-semibold disabled:opacity-50 ${page === value ? "border-gblue bg-gblue text-on-blue" : "border-line bg-card text-ink hover:bg-wash"}`}
                >
                  {value}
                </button>
              </span>
            ))}
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() =>
                setPage((current) => Math.min(totalPages, current + 1))
              }
              className="h-11 rounded-xl border border-line px-4 text-sm font-medium disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </nav>
      )}
    </main>
  );
}
