"use client";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import ImageKitImage from "@/components/ImageKitImage";
import { uploadToImageKit } from "@/lib/imagekit/upload";
import type { StoredImage } from "@/lib/imagekit/types";
import {
  deleteTeamEntry,
  reorderTeamEntries,
  saveTeamEntry,
  checkTeamSlug,
} from "../actions";
import TeamCard from "@/components/TeamCard";
import {
  teamLabelPositions,
  slugifyTeamName,
  toTeamColorHex,
  type TeamColor,
  type TeamLabelPosition,
} from "@/lib/team";
import type { MasterDataItem } from "@/lib/master-data";
export type TeamRow = {
  id: string;
  uid: string;
  name: string;
  titleRole: string;
  group: string;
  bio: string;
  photo: StoredImage | null;
  links: Record<string, string>;
  batch: string;
  session: string;
  order: number;
  visible: boolean;
  slug: string;
  color: TeamColor;
  labelPosition: TeamLabelPosition;
  photoFocus: { x: number; y: number };
  skills: string[];
  memberSince: string;
  email: string;
  showEmail: boolean;
};
type MemberOption = { uid: string; name: string; email: string };
const empty = (): Omit<TeamRow, "id"> => ({
  uid: "",
  name: "",
  titleRole: "",
  group: "",
  bio: "",
  photo: null,
  links: {},
  batch: "",
  session: "",
  order: 0,
  visible: true,
  slug: "",
  color: "blue",
  labelPosition: "top-left",
  photoFocus: { x: 50, y: 50 },
  skills: [],
  memberSince: "",
  email: "",
  showEmail: false,
});
export default function TeamManager({
  initialEntries,
  members,
  teamGroups,
  teamSessions,
}: {
  initialEntries: TeamRow[];
  members: MemberOption[];
  teamGroups: MasterDataItem[];
  teamSessions: MasterDataItem[];
}) {
  const [entries, setEntries] = useState(initialEntries);
  const [selectedSession, setSelectedSession] = useState(
    () => teamSessions[0]?.value ?? initialEntries[0]?.session ?? "",
  );
  const [form, setForm] = useState<TeamRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState("all");
  const [visibilityFilter, setVisibilityFilter] = useState("all");
  const [history, setHistory] = useState<TeamRow[][]>([]);
  const knownSessionValues = new Set(teamSessions.map((item) => item.value));
  const knownGroupValues = new Set(teamGroups.map((item) => item.value));
  const sessions = [
    ...teamSessions,
    ...[
      ...new Set(entries.map((entry) => entry.session).filter(Boolean)),
    ]
      .filter((value) => !knownSessionValues.has(value))
      .map((value) => ({ value, label: `${value} · not in master data` })),
  ];
  const groups = [
    ...teamGroups,
    ...[...new Set(entries.map((entry) => entry.group).filter(Boolean))]
      .filter((value) => !knownGroupValues.has(value))
      .map((value) => ({ value, label: `${value} · not in master data` })),
  ];
  const sessionEntries = entries.filter(
    (entry) => (entry.session || "Session not set") === selectedSession,
  ).sort((a, b) => a.order - b.order);
  const isFiltered = Boolean(search.trim()) || groupFilter !== "all" || visibilityFilter !== "all";
  const visibleEntries = useMemo(
    () => sessionEntries.filter((entry) =>
      `${entry.name} ${entry.titleRole}`.toLowerCase().includes(search.trim().toLowerCase()) &&
      (groupFilter === "all" || entry.group === groupFilter) &&
      (visibilityFilter === "all" || entry.visible === (visibilityFilter === "visible")),
    ),
    [sessionEntries, search, groupFilter, visibilityFilter],
  );

  function download(name: string, content: string, type: string) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = name;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportJson() {
    download(`team-${selectedSession}.json`, JSON.stringify(sessionEntries, null, 2), "application/json");
  }

  function exportCsv() {
    const cell = (raw: unknown) => {
      let value = String(raw ?? "");
      if (/^[=+\-@]/.test(value)) value = `'${value}`;
      return `"${value.replaceAll('"', '""')}"`;
    };
    const rows = [
      ["name", "role", "group", "session", "visible", "slug", "email", "member since", "batch", "bio", "skills"],
      ...sessionEntries.map((entry) => [entry.name, entry.titleRole, entry.group, entry.session, entry.visible, entry.slug, entry.showEmail ? entry.email : "", entry.memberSince, entry.batch, entry.bio, entry.skills.join("; ")]),
    ];
    download(`team-${selectedSession}.csv`, rows.map((row) => row.map(cell).join(",")).join("\n"), "text/csv");
  }

  async function toggleVisibility(entry: TeamRow) {
    const next = { ...entry, visible: !entry.visible };
    setBusy(true);
    setMessage("");
    try {
      const result = await saveTeamEntry({ ...next, photo: next.photo ?? undefined });
      if (!result.success) {
        setMessage(result.error);
        return;
      }
      setHistory((current) => [...current.slice(-49), entries]);
      setEntries((current) => current.map((item) => item.id === entry.id ? next : item));
      setMessage(`${entry.name} is now ${next.visible ? "visible" : "hidden"}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update visibility.");
    } finally {
      setBusy(false);
    }
  }

  async function copyToNextSession() {
    const match = selectedSession.match(/^(\d{4})-(\d{4})$/);
    if (!match) {
      setMessage("Choose a session in YYYY-YYYY format to copy it forward.");
      return;
    }
    const nextSession = `${Number(match[1]) + 1}-${Number(match[2]) + 1}`;
    if (!knownSessionValues.has(nextSession)) {
      setMessage(`Add ${nextSession} in Master data before copying this team.`);
      return;
    }
    const existingKeys = new Set(
      entries.filter((entry) => entry.session === nextSession).map((entry) => entry.uid || entry.slug),
    );
    const source = sessionEntries.filter((entry) => !existingKeys.has(entry.uid || entry.slug));
    if (!source.length) {
      setMessage(`There are no new entries to copy into ${nextSession}.`);
      return;
    }
    if (!window.confirm(`Copy ${source.length} entries into ${nextSession} as hidden profiles?`)) return;
    setBusy(true);
    setMessage("");
    try {
      const copied: TeamRow[] = [];
      for (const entry of source) {
        const result = await saveTeamEntry({
          ...entry,
          id: "",
          session: nextSession,
          order: copied.length,
          visible: false,
          photo: entry.photo ?? undefined,
        });
        if (!result.success) throw new Error(result.error);
        copied.push({ ...entry, id: result.id, slug: result.slug, session: nextSession, order: copied.length, visible: false });
      }
      setEntries((current) => [...current, ...copied]);
      setSelectedSession(nextSession);
      setMessage(`${copied.length} hidden entries copied into ${nextSession}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not copy this team session.");
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    if (!form) return;
    if (!form.name.trim() || !form.titleRole.trim()) {
      setMessage("Enter both a profile name and team title before saving.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const result = await saveTeamEntry({
        ...form,
        photo: form.photo ?? undefined,
      });
      if (!result.success) {
        setMessage(result.error);
        return;
      }
      setMessage("Team entry saved.");
      location.reload();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not save entry.");
    } finally {
      setBusy(false);
    }
  }
  async function photo(file?: File) {
    if (!file || !form) return;
    if (file.size > 2 * 1024 * 1024) {
      setMessage("Choose an image up to 2 MB.");
      return;
    }
    try {
      const image = await createImageBitmap(file);
      if (
        image.width < 600 ||
        image.height < 600 ||
        image.width !== image.height
      ) {
        image.close();
        setMessage(
          "Use a square image at least 600 × 600 px, with the face centered.",
        );
        return;
      }
      image.close();
    } catch {
      setMessage("Could not read that image file.");
      return;
    }
    setBusy(true);
    try {
      const uploaded = await uploadToImageKit(
        file,
        "/gdg-dbuu/team",
        `${
          form.name
            .trim()
            .replace(/[^\w-]+/g, "-")
            .toLowerCase() || "team-member"
        }-${Date.now()}`,
      );
      setForm({ ...form, photo: uploaded });
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Image upload failed.");
    } finally {
      setBusy(false);
    }
  }
  async function reorder(index: number, delta: number) {
    const sessionList = [...sessionEntries];
    const target = index + delta;
    if (target < 0 || target >= sessionList.length) return;
    [sessionList[index], sessionList[target]] = [
      sessionList[target],
      sessionList[index],
    ];
    const orderById = new Map(
      sessionList.map((entry, position) => [entry.id, position]),
    );
    const next = entries.map((entry) =>
      orderById.has(entry.id)
        ? { ...entry, order: orderById.get(entry.id)! }
        : entry,
    );
    setHistory((current) => [...current.slice(-49), entries]);
    setEntries(next);
    try {
      await reorderTeamEntries(sessionList.map((entry) => entry.id));
    } catch (error) {
      setEntries(entries);
      setHistory((current) => current.slice(0, -1));
      setMessage(error instanceof Error ? error.message : "Could not save this order.");
    }
  }

  async function undo() {
    const previous = history.at(-1);
    if (!previous) return;
    setBusy(true);
    setMessage("");
    try {
      const currentById = new Map(entries.map((entry) => [entry.id, entry]));
      const previousSession = previous
        .filter((entry) => entry.session === selectedSession)
        .sort((first, second) => first.order - second.order);
      await Promise.all(
        previousSession.map(async (entry) => {
          const current = currentById.get(entry.id);
          if (current && current.visible !== entry.visible) {
            const result = await saveTeamEntry({ ...entry, photo: entry.photo ?? undefined });
            if (!result.success) throw new Error(result.error);
          }
        }),
      );
      await reorderTeamEntries(previousSession.map((entry) => entry.id));
      setEntries(previous);
      setHistory((current) => current.slice(0, -1));
      setMessage("Last team change undone.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not undo this team change.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.18em] text-gblue">
            Public team page
          </p>
          <h1 className="mt-2 text-3xl font-bold text-ink">Manage team</h1>
          <p className="mt-2 text-sm text-mute">
            Visible entries appear on /team. Members can be linked to profiles
            or entered manually.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm font-medium text-ink">
            Team session / year
            <select
              value={selectedSession}
              onChange={(event) => setSelectedSession(event.target.value)}
              className="mt-1 block min-w-44 rounded-full border border-border bg-card px-4 py-2.5"
            >
              {sessions.map((session) => (
                <option key={session.value} value={session.value}>
                  {session.label}
                </option>
              ))}
            </select>
          </label>
          <button
            onClick={() =>
              setForm({
                ...empty(),
                id: "",
                group: teamGroups[0]?.value ?? "",
                session: selectedSession,
                order: sessionEntries.length,
              })
            }
            disabled={
              !teamSessions.length ||
              !teamGroups.length ||
              !knownSessionValues.has(selectedSession)
            }
            className="rounded-full bg-gblue px-4 py-2.5 text-sm font-semibold text-on-blue"
          >
            Add team entry
          </button>
        </div>
      </div>
      {(!teamSessions.length || !teamGroups.length) && (
        <p role="status" className="mt-4 rounded-xl bg-gyellow/10 p-3 text-sm">
          Add at least one team session and team group in Master data before
          creating a team entry.
        </p>
      )}
      {message && (
        <p role="status" className="mt-4 rounded-xl bg-gblue/10 p-3 text-sm">
          {message}
        </p>
      )}
      <div className="mt-6 grid gap-3">
        {sessionEntries.map((e, i) => (
          <article
            key={e.id}
            className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-card p-4"
          >
            <div className="flex size-14 items-center justify-center overflow-hidden rounded-full bg-gblue/10 font-semibold text-gblue">
              {e.photo ? (
                <ImageKitImage
                  src={e.photo.url}
                  alt=""
                  className="size-full object-cover"
                  width={56}
                  height={56}
                />
              ) : (
                e.name.slice(0, 1)
              )}
            </div>
            <div className="min-w-40 flex-1">
              <h2 className="font-semibold text-ink">{e.name}</h2>
              <p className="text-sm text-mute">
                {[
                  e.titleRole,
                  teamGroups.find((item) => item.value === e.group)?.label ??
                    e.group,
                  (sessions.find((item) => item.value === e.session)?.label ??
                    e.session) || "Session not set",
                  e.visible ? "Visible" : "Hidden",
                ].join(" · ")}
              </p>
            </div>
            <button
              onClick={() => void reorder(i, -1)}
              aria-label="Move up"
              className="rounded border border-border px-3 py-2"
            >
              <ArrowUp aria-hidden="true" className="size-4" />
            </button>
            <button
              onClick={() => void reorder(i, 1)}
              aria-label="Move down"
              className="rounded border border-border px-3 py-2"
            >
              <ArrowDown aria-hidden="true" className="size-4" />
            </button>
            <button
              onClick={() => setForm(e)}
              className="rounded-full border border-border px-3 py-2 text-sm"
            >
              Edit
            </button>
            <button
              onClick={() => {
                if (confirm(`Remove ${e.name} from the public team?`)) {
                  void deleteTeamEntry(e.id).then(() =>
                    setEntries((all) => all.filter((x) => x.id !== e.id)),
                  );
                }
              }}
              className="text-sm text-gred"
            >
              Remove
            </button>
          </article>
        ))}
        {!sessionEntries.length && (
          <p className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-mute">
            No entries for this session yet. Add a team entry to start this
            session’s public team.
          </p>
        )}
      </div>
      {form && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-overlay/50 p-4">
          <section
            role="dialog"
            aria-modal="true"
            className="my-8 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-card p-6"
          >
            <div className="flex justify-between">
              <h2 className="text-xl font-bold text-ink">
                {form.id ? "Edit team entry" : "Add team entry"}
              </h2>
              <button
                onClick={() => setForm(null)}
                className="rounded-full border border-border px-3 py-1"
              >
                Close
              </button>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl bg-wash p-4 sm:col-span-2">
                <p className="mb-2 text-sm font-medium">Live card preview</p>
                <div className="mx-auto max-w-[336px]">
                  <TeamCard
                    name={form.name || "Team member"}
                    role={form.titleRole || "Team role"}
                    color={form.color}
                    labelPosition={form.labelPosition}
                    photoUrl={form.photo?.url}
                    photoFocus={form.photoFocus}
                    showSrOnly={false}
                  />
                </div>
              </div>
              <label className="text-sm">
                Link member
                <select
                  value={form.uid}
                  onChange={(ev) => {
                    const m = members.find((x) => x.uid === ev.target.value);
                    setForm({
                      ...form,
                      uid: ev.target.value,
                      ...(m && !form.name
                        ? { name: m.name, slug: slugifyTeamName(m.name) }
                        : {}),
                    });
                  }}
                  className="mt-1 block w-full rounded-lg border border-border px-3 py-2"
                >
                  <option value="">Manual / alumni entry</option>
                  {members.map((m) => (
                    <option key={m.uid} value={m.uid}>
                      {m.name} · {m.email}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                Display name
                <input
                  value={form.name}
                  required
                  onChange={(e) =>
                    setForm({
                      ...form,
                      name: e.target.value,
                      slug: slugifyTeamName(e.target.value),
                    })
                  }
                  className="mt-1 block w-full rounded-lg border border-border px-3 py-2"
                />
              </label>
              <label className="text-sm">
                Team title
                <input
                  value={form.titleRole}
                  required
                  onChange={(e) =>
                    setForm({ ...form, titleRole: e.target.value })
                  }
                  className="mt-1 block w-full rounded-lg border border-border px-3 py-2"
                />
              </label>
              <label className="text-sm">
                Team session / academic year
                <select
                  value={form.session}
                  onChange={(event) =>
                    setForm({ ...form, session: event.target.value })
                  }
                  required
                  className="mt-1 block w-full rounded-lg border border-border px-3 py-2"
                >
                  <option value="">Choose a master session</option>
                  {sessions.map((session) => (
                    <option key={session.value} value={session.value}>
                      {session.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                Group
                <select
                  value={form.group}
                  onChange={(e) => setForm({ ...form, group: e.target.value })}
                  className="mt-1 block w-full rounded-lg border border-border px-3 py-2"
                >
                  <option value="">Choose a master group</option>
                  {groups.map((group) => (
                    <option key={group.value} value={group.value}>
                      {group.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                Profile slug
                <input
                  value={form.slug || slugifyTeamName(form.name)}
                  readOnly
                  onBlur={async (e) => {
                    const clean = slugifyTeamName(e.target.value);
                    if (!clean) return;
                    try {
                      const result = await checkTeamSlug(clean, form.id);
                      setMessage(
                        result.available
                          ? "Profile URL is available."
                          : "A number will be added to make the profile URL unique.",
                      );
                    } catch (error) {
                      setMessage(
                        error instanceof Error
                          ? error.message
                          : "Could not check profile URL.",
                      );
                    }
                  }}
                  className="mt-1 block w-full rounded-lg border border-border bg-wash px-3 py-2"
                />
                <span className="mt-1 block text-xs text-mute">
                  Generated from the profile name. A number is added if needed.
                </span>
              </label>
              <label className="text-sm">
                Circle color
                <input
                  type="color"
                  aria-label="Choose team card circle color"
                  value={toTeamColorHex(form.color)}
                  onChange={(e) => setForm({ ...form, color: e.target.value })}
                  className="mt-1 block h-11 w-full cursor-pointer rounded-lg border border-border bg-card p-1"
                />
                <span className="mt-1 block text-xs text-mute">
                  Choose any color for this member’s card.
                </span>
              </label>
              <label className="text-sm">
                Name label position
                <select
                  value={form.labelPosition}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      labelPosition: e.target.value as TeamLabelPosition,
                    })
                  }
                  className="mt-1 block w-full rounded-lg border border-border px-3 py-2"
                >
                  {teamLabelPositions.map((position) => (
                    <option key={position} value={position}>
                      {position}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm sm:col-span-2">
                Bio (160 characters)
                <textarea
                  maxLength={160}
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  className="mt-1 block w-full rounded-lg border border-border px-3 py-2"
                />
              </label>
              <label className="text-sm">
                Batch / year
                <input
                  value={form.batch}
                  onChange={(e) => setForm({ ...form, batch: e.target.value })}
                  className="mt-1 block w-full rounded-lg border border-border px-3 py-2"
                />
              </label>
              <label className="text-sm">
                Photo
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => void photo(e.target.files?.[0])}
                  className="mt-1 block w-full text-sm"
                />
              </label>
              <p className="text-xs text-mute sm:col-span-2">
                Use a square image, face centered, at least 600 × 600 px and no
                larger than 2 MB.
              </p>
              <div className="sm:col-span-2">
                <p className="text-sm">Photo focal point</p>
                <div className="mt-2 flex items-center gap-4">
                  <div className="size-28 overflow-hidden rounded-full bg-wash">
                    {form.photo && (
                      <ImageKitImage
                        src={form.photo.url}
                        alt=""
                        width={112}
                        height={112}
                        className="size-full object-cover"
                        style={{
                          objectPosition: `${form.photoFocus.x}% ${form.photoFocus.y}%`,
                        }}
                      />
                    )}
                  </div>
                  <div className="grid flex-1 gap-2">
                    <label className="text-xs">
                      Horizontal {form.photoFocus.x}%
                      <input
                        aria-label="Photo horizontal focal point"
                        type="range"
                        min="0"
                        max="100"
                        value={form.photoFocus.x}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            photoFocus: {
                              ...form.photoFocus,
                              x: Number(e.target.value),
                            },
                          })
                        }
                        className="block w-full"
                      />
                    </label>
                    <label className="text-xs">
                      Vertical {form.photoFocus.y}%
                      <input
                        aria-label="Photo vertical focal point"
                        type="range"
                        min="0"
                        max="100"
                        value={form.photoFocus.y}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            photoFocus: {
                              ...form.photoFocus,
                              y: Number(e.target.value),
                            },
                          })
                        }
                        className="block w-full"
                      />
                    </label>
                  </div>
                </div>
              </div>
              <label className="text-sm">
                Skills / focus areas (comma separated)
                <input
                  value={form.skills.join(", ")}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      skills: e.target.value
                        .split(",")
                        .map((x) => x.trim())
                        .filter(Boolean)
                        .slice(0, 12),
                    })
                  }
                  className="mt-1 block w-full rounded-lg border border-border px-3 py-2"
                />
              </label>
              <label className="text-sm">
                Member since
                <input
                  value={form.memberSince}
                  onChange={(e) =>
                    setForm({ ...form, memberSince: e.target.value })
                  }
                  className="mt-1 block w-full rounded-lg border border-border px-3 py-2"
                />
              </label>
              <label className="text-sm">
                Public email
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="mt-1 block w-full rounded-lg border border-border px-3 py-2"
                />
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.showEmail}
                  onChange={(e) =>
                    setForm({ ...form, showEmail: e.target.checked })
                  }
                />
                Allow public email link
              </label>
              {["github", "linkedin", "x", "instagram", "website"].map((k) => (
                <label key={k} className="text-sm capitalize">
                  {k} URL
                  <input
                    value={form.links[k] ?? ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        links: { ...form.links, [k]: e.target.value },
                      })
                    }
                    className="mt-1 block w-full rounded-lg border border-border px-3 py-2"
                  />
                </label>
              ))}
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.visible}
                  onChange={(e) =>
                    setForm({ ...form, visible: e.target.checked })
                  }
                />
                Show on public Team page
              </label>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                onClick={() => setForm(null)}
                className="rounded-full border border-border px-4 py-2"
              >
                Cancel
              </button>
              <button
                disabled={busy}
                onClick={() => void save()}
                className="rounded-full bg-gblue px-5 py-2 font-semibold text-on-blue disabled:opacity-50"
              >
                {busy ? "Saving…" : "Save entry"}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
