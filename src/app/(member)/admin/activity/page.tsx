import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Timestamp } from "firebase-admin/firestore";
import { getAdminFirestore, requireUser } from "@/lib/auth/server";
import { isSuperadmin } from "@/lib/admin-access";
import { globalActivityPath, PLATFORM_IDS } from "@/lib/firestore-paths";

export const metadata: Metadata = { title: "Central activity" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<{
  cursor?: string;
  platform?: string;
  type?: string;
  from?: string;
  to?: string;
  q?: string;
}>;

function validDate(value: string | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
    ? null
    : date;
}

function asDate(value: unknown) {
  if (value instanceof Date) return value;
  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof value.toDate === "function"
  ) {
    return (value.toDate as () => Date)();
  }
  return null;
}

function queryUrl(values: Record<string, string | undefined>, cursor?: string) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (key !== "cursor" && value) params.set(key, value);
  }
  if (cursor) params.set("cursor", cursor);
  const query = params.toString();
  return `/admin/activity${query ? `?${query}` : ""}`;
}

export default async function CentralActivityPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const actor = await requireUser();
  if (!isSuperadmin(actor.uid)) redirect("/forbidden");

  const params = await searchParams;
  const platform = PLATFORM_IDS.find((id) => id === params.platform);
  const from = validDate(params.from);
  const to = validDate(params.to);
  const text = (params.q ?? "").trim().slice(0, 100);
  const db = getAdminFirestore();
  let query = db.collection(globalActivityPath()).orderBy("createdAt", "desc");
  if (from) query = query.where("createdAt", ">=", Timestamp.fromDate(from));
  if (to) {
    const end = new Date(to.getTime() + 24 * 60 * 60 * 1000);
    query = query.where("createdAt", "<", Timestamp.fromDate(end));
  }

  if (params.cursor && /^[A-Za-z0-9_-]{1,150}$/.test(params.cursor)) {
    const cursor = await db
      .collection(globalActivityPath())
      .doc(params.cursor)
      .get();
    if (cursor.exists) query = query.startAfter(cursor);
  }
  const snapshot = await query.limit(100).get();
  const entries = snapshot.docs
    .map((doc) => {
      const data = doc.data();
      const createdAt = asDate(data.createdAt);
      return {
        id: doc.id,
        uid: String(data.uid ?? ""),
        memberName: String(data.memberName ?? "Member"),
        memberEmail: String(data.memberEmail ?? ""),
        platform: String(data.platform ?? "unknown"),
        website: String(data.website ?? ""),
        type: String(data.activityType ?? "ACTIVITY"),
        description: String(data.description ?? ""),
        targetType: String(data.targetType ?? ""),
        targetId: String(data.targetId ?? ""),
        success: data.success === true,
        createdAt,
      };
    })
    .filter((entry) => !platform || entry.platform === platform)
    .filter((entry) => !params.type || entry.type === params.type)
    .filter((entry) => {
      if (!text) return true;
      return `${entry.memberName} ${entry.memberEmail} ${entry.uid} ${entry.type} ${entry.description} ${entry.targetType} ${entry.targetId}`
        .toLowerCase()
        .includes(text.toLowerCase());
    });
  const lastId = snapshot.docs.at(-1)?.id;
  const filters = {
    platform: params.platform,
    type: params.type,
    from: params.from,
    to: params.to,
    q: params.q,
  };

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-7">
      <header>
        <p className="text-sm font-medium text-mute">
          Organization-wide records
        </p>
        <h1 className="mt-1 text-3xl font-semibold text-ink">
          Central activity
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-mute">
          Login and other recorded actions across connected platforms. Only the
          configured superadmin can view this timeline.
        </p>
      </header>

      <form
        action="/admin/activity"
        className="grid gap-3 rounded-2xl border border-line bg-card p-4 sm:grid-cols-2 lg:grid-cols-6"
      >
        <label className="text-sm text-ink">
          Search
          <input
            name="q"
            defaultValue={params.q}
            maxLength={100}
            placeholder="Member, action or record"
            className="mt-1 block h-10 w-full rounded-xl border border-line bg-paper px-3"
          />
        </label>
        <label className="text-sm text-ink">
          Platform
          <select
            name="platform"
            defaultValue={platform ?? "all"}
            className="mt-1 block h-10 w-full rounded-xl border border-line bg-paper px-3"
          >
            <option value="all">All platforms</option>
            <option value="gdg">GDG on Campus DBUU</option>
            <option value="awsSbgl">AWS SBGL</option>
          </select>
        </label>
        <label className="text-sm text-ink">
          Activity type
          <input
            name="type"
            defaultValue={params.type}
            maxLength={50}
            placeholder="For example LOGIN"
            className="mt-1 block h-10 w-full rounded-xl border border-line bg-paper px-3"
          />
        </label>
        <label className="text-sm text-ink">
          From
          <input
            name="from"
            type="date"
            defaultValue={from?.toISOString().slice(0, 10)}
            className="mt-1 block h-10 w-full rounded-xl border border-line bg-paper px-3"
          />
        </label>
        <label className="text-sm text-ink">
          To
          <input
            name="to"
            type="date"
            defaultValue={to?.toISOString().slice(0, 10)}
            className="mt-1 block h-10 w-full rounded-xl border border-line bg-paper px-3"
          />
        </label>
        <div className="flex items-end gap-2">
          <button className="h-10 rounded-full bg-gblue px-5 text-sm font-semibold text-on-blue">
            Apply filters
          </button>
          <Link
            href="/admin/activity"
            className="inline-flex h-10 items-center rounded-full border border-line px-4 text-sm"
          >
            Clear
          </Link>
        </div>
      </form>

      <p className="text-sm text-mute">
        Showing {entries.length} matching records from a page of up to 100.
        Search, platform and activity type apply to this page.
      </p>

      {entries.length ? (
        <div className="overflow-x-auto rounded-2xl border border-line bg-card">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead className="bg-wash text-xs uppercase tracking-wide text-mute">
              <tr>
                <th className="px-4 py-3 font-semibold">Member</th>
                <th className="px-4 py-3 font-semibold">Platform</th>
                <th className="px-4 py-3 font-semibold">Activity</th>
                <th className="px-4 py-3 font-semibold">Result</th>
                <th className="px-4 py-3 font-semibold">Time (UTC)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {entries.map((entry) => (
                <tr key={entry.id} className="align-top">
                  <td className="px-4 py-4">
                    <p className="font-semibold text-ink">{entry.memberName}</p>
                    <p className="mt-1 text-xs text-mute">
                      {entry.memberEmail || entry.uid}
                    </p>
                    {entry.website && (
                      <p className="mt-1 text-xs text-mute">{entry.website}</p>
                    )}
                  </td>
                  <td className="px-4 py-4 text-ink">{entry.platform}</td>
                  <td className="max-w-xl px-4 py-4">
                    <p className="font-semibold text-ink">{entry.type}</p>
                    <p className="mt-1 whitespace-pre-wrap text-mute">
                      {entry.description}
                    </p>
                    {entry.targetType && (
                      <p className="mt-2 text-xs text-mute">
                        {entry.targetType}
                        {entry.targetId ? ` · ${entry.targetId}` : ""}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-4">
                    <span
                      className={entry.success ? "text-ggreen" : "text-gred"}
                    >
                      {entry.success ? "Succeeded" : "Failed"}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 text-mute">
                    {entry.createdAt
                      ? `${entry.createdAt.toISOString().slice(0, 19).replace("T", " ")} UTC`
                      : "Time unavailable"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-2xl border border-line bg-card p-8 text-center text-mute">
          No matching activity was found on this page.
        </div>
      )}

      {snapshot.size === 100 && lastId && (
        <div className="flex justify-end">
          <Link
            href={queryUrl(filters, lastId)}
            className="rounded-full bg-gblue px-5 py-2.5 text-sm font-semibold text-on-blue"
          >
            Next 100 records
          </Link>
        </div>
      )}
    </main>
  );
}
