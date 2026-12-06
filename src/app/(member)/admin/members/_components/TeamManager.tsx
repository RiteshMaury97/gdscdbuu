"use client";
import { useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import ImageKitImage from "@/components/ImageKitImage";
import { uploadToImageKit } from "@/lib/imagekit/upload";
import type { StoredImage } from "@/lib/imagekit/types";
import { deleteTeamEntry, reorderTeamEntries, saveTeamEntry } from "../actions";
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
  order: number;
  visible: boolean;
};
type MemberOption = { uid: string; name: string; email: string };
const empty = (): Omit<TeamRow, "id"> => ({
  uid: "",
  name: "",
  titleRole: "",
  group: "core",
  bio: "",
  photo: null,
  links: {},
  batch: "",
  order: 0,
  visible: true,
});
export default function TeamManager({
  initialEntries,
  members,
}: {
  initialEntries: TeamRow[];
  members: MemberOption[];
}) {
  const [entries, setEntries] = useState(initialEntries);
  const [form, setForm] = useState<TeamRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function save() {
    if (!form) return;
    setBusy(true);
    setMessage("");
    try {
      await saveTeamEntry({
        ...form,
        group: form.group as "lead" | "core" | "alumni",
        photo: form.photo ?? undefined,
      });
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
    const next = [...entries];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setEntries(next);
    await reorderTeamEntries(next.map((x) => x.id));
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
        <button
          onClick={() => setForm({ ...empty(), id: "", order: entries.length })}
          className="rounded-full bg-gblue px-4 py-2.5 text-sm font-semibold text-on-blue"
        >
          Add team entry
        </button>
      </div>
      {message && (
        <p role="status" className="mt-4 rounded-xl bg-gblue/10 p-3 text-sm">
          {message}
        </p>
      )}
      <div className="mt-6 grid gap-3">
        {entries.map((e, i) => (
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
                {e.titleRole} · {e.group} · {e.visible ? "Visible" : "Hidden"}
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
        {!entries.length && (
          <p className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-mute">
            No team entries yet. Public page will use its existing fallback
            until the first entry is saved.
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
              <label className="text-sm">
                Link member
                <select
                  value={form.uid}
                  onChange={(ev) => {
                    const m = members.find((x) => x.uid === ev.target.value);
                    setForm({
                      ...form,
                      uid: ev.target.value,
                      ...(m && !form.name ? { name: m.name } : {}),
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
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="mt-1 block w-full rounded-lg border border-border px-3 py-2"
                />
              </label>
              <label className="text-sm">
                Team title
                <input
                  value={form.titleRole}
                  onChange={(e) =>
                    setForm({ ...form, titleRole: e.target.value })
                  }
                  className="mt-1 block w-full rounded-lg border border-border px-3 py-2"
                />
              </label>
              <label className="text-sm">
                Group
                <select
                  value={form.group}
                  onChange={(e) => setForm({ ...form, group: e.target.value })}
                  className="mt-1 block w-full rounded-lg border border-border px-3 py-2"
                >
                  <option value="lead">Lead</option>
                  <option value="core">Core</option>
                  <option value="alumni">Alumni</option>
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
