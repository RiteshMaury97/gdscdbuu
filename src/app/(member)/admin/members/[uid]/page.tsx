import Link from "next/link";
import ImageKitImage from "@/components/ImageKitImage";
import { notFound } from "next/navigation";
import { getAdminFirestore, requireRole } from "@/lib/auth/server";
import { addMemberNote } from "../actions";
import { ArrowLeft } from "lucide-react";
import { formatDateTime } from "@/lib/date";
const show = (v: unknown) =>
  v == null || v === "" ? "—" : Array.isArray(v) ? v.join(", ") : String(v);
export default async function MemberDetail({
  params,
}: {
  params: Promise<{ uid: string }>;
}) {
  const actor = await requireRole(["admin", "lead"]);
  if (!actor) return null;
  const { uid } = await params,
    db = getAdminFirestore(),
    ref = db.collection("platforms/gdg/users").doc(uid),
    snap = await ref.get();
  if (!snap.exists) notFound();
  const p = snap.data()!;
  const [notes, logs, subs, access] = await Promise.all([
    ref.collection("adminNotes").orderBy("createdAt", "desc").limit(50).get(),
    db
      .collection("platforms/gdg/auditLog")
      .where("targetUid", "==", uid)
      .orderBy("createdAt", "desc")
      .limit(50)
      .get(),
    db
      .collection("platforms/gdg/subscribers")
      .where("uid", "==", uid)
      .limit(1)
      .get(),
    db.collection("platforms/gdg/userAccess").doc(uid).get(),
  ]);
  const role = String(
    access.data()?.organizations?.gdg?.role ?? p.role ?? "member",
  );
  const status = String(
    access.data()?.organizations?.gdg?.status ??
      access.data()?.status ??
      p.status ??
      "active",
  );
  const iso = (v: unknown) =>
    v && typeof (v as { toDate?: unknown }).toDate === "function"
      ? formatDateTime((v as { toDate: () => Date }).toDate())
      : "—";
  const events = Array.isArray(p.eventsAttended)
      ? (p.eventsAttended as string[])
      : [],
    certs = Array.isArray(p.certificates)
      ? (p.certificates as Record<string, unknown>[])
      : [];
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-7">
      <Link href="/admin/members" className="text-sm font-semibold text-gblue">
        <ArrowLeft aria-hidden="true" className="mr-1 inline size-4" />
        All members
      </Link>
      <header className="mt-5 flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-card p-5">
        <div className="flex size-16 items-center justify-center overflow-hidden rounded-full bg-gblue/10 text-xl font-bold text-gblue">
          {p.photoURL ? (
            <ImageKitImage
              src={String(p.photoURL)}
              alt=""
              className="size-full object-cover"
              width={64}
              height={64}
            />
          ) : (
            String(p.displayName ?? "M").slice(0, 1)
          )}
        </div>
        <div className="min-w-48 flex-1">
          <h1 className="text-2xl font-bold text-ink">{show(p.displayName)}</h1>
          <p className="text-sm text-mute">
            {show(p.email)} · {show(role)} · {show(status)}
          </p>
          <p className="mt-1 text-xs text-mute">
            Joined {iso(p.createdAt)} · Last active {iso(p.lastActiveAt)}
          </p>
        </div>
        <Link
          href={`/admin/certificates/issue?uid=${encodeURIComponent(uid)}`}
          className="rounded-full bg-gblue px-4 py-2 text-sm font-semibold text-on-blue"
        >
          Issue certificate
        </Link>
      </header>
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-lg font-bold">Profile</h2>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            {[
              "phone",
              "enrollmentNo",
              "course",
              "branch",
              "year",
              "section",
              "bio",
              "skills",
              "interests",
              "github",
              "linkedin",
              "portfolio",
              "newsletter",
            ].map((k) => (
              <div key={k}>
                <dt className="text-xs capitalize text-mute">{k}</dt>
                <dd className="mt-1 break-words">{show(p[k])}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-lg font-bold">Events</h2>
          {events.map((id) => (
            <Link
              key={id}
              href={`/admin/events/${id}`}
              className="mt-2 block rounded-lg bg-wash p-2 text-sm text-gblue"
            >
              Event {id}
            </Link>
          ))}
          {!events.length && (
            <p className="mt-2 text-sm text-mute">
              No attended events recorded.
            </p>
          )}
          <h2 className="mt-6 text-lg font-bold">Certificates</h2>
          {certs.map((c, i) => (
            <div
              key={String(c.certId ?? i)}
              className="mt-2 rounded-lg bg-wash p-3 text-sm"
            >
              {show(c.title)} · {show(c.date)}
              <p className="text-xs text-mute">{show(c.certId)}</p>
              {typeof c.url === "string" && (
                <a href={c.url} className="text-gblue underline">
                  View
                </a>
              )}
            </div>
          ))}
        </section>
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-lg font-bold">Communication</h2>
          <p className="mt-2 text-sm">
            Newsletter:{" "}
            {subs.empty
              ? show(p.newsletter ? "Member preference on" : "Not subscribed")
              : show(subs.docs[0].data().status)}
          </p>
          <p className="mt-1 text-xs text-mute">
            Campaign email history is not yet recorded.
          </p>
        </section>
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-lg font-bold">Private admin notes</h2>
          <form
            action={async (fd) => {
              "use server";
              await addMemberNote(uid, String(fd.get("text") ?? ""));
            }}
            className="mt-3"
          >
            <label className="text-sm">
              Add note
              <textarea
                name="text"
                required
                maxLength={2000}
                className="mt-1 block w-full rounded-xl border border-border p-3"
              />
            </label>
            <button className="mt-2 rounded-full border border-border px-4 py-2 text-sm">
              Save note
            </button>
          </form>
          {notes.docs.map((n) => (
            <article key={n.id} className="mt-3 rounded-lg bg-wash p-3 text-sm">
              <p className="whitespace-pre-wrap">
                {String(n.data().text ?? "")}
              </p>
              <p className="mt-2 text-xs text-mute">
                {String(n.data().authorName ?? "Staff")} ·{" "}
                {iso(n.data().createdAt)}
              </p>
            </article>
          ))}
        </section>
        <section className="rounded-2xl border border-border bg-card p-5 lg:col-span-2">
          <h2 className="text-lg font-bold">Activity log</h2>
          {logs.docs.map((l) => (
            <p key={l.id} className="mt-2 rounded-lg bg-wash px-3 py-2 text-sm">
              <strong>{String(l.data().action)}</strong> ·{" "}
              {String(l.data().actorUid)} · {iso(l.data().createdAt)}
            </p>
          ))}
          {logs.empty && (
            <p className="mt-2 text-sm text-mute">
              No administrative activity recorded.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
