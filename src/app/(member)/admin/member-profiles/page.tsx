import Link from "next/link";
import {
  FieldPath,
  type DocumentData,
  type DocumentSnapshot,
} from "firebase-admin/firestore";
import { requireRole, getAdminFirestore } from "@/lib/auth/server";
import {
  canReviewProfessionalProfile,
  profileCompletion,
} from "@/lib/profile-visibility";
import ProfessionalDirectory, {
  type ProfessionalMember,
} from "./_components/ProfessionalDirectory";

export default async function AdminProfessionalProfilesPage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string }>;
}) {
  const actor = await requireRole(["admin", "lead"]);
  if (!actor) return null;
  const db = getAdminFirestore();
  const userCollection = db.collection("platforms/gdg/users");
  const { cursor } = await searchParams;
  let docs: DocumentSnapshot<DocumentData>[];
  let nextCursor: string | undefined;
  let leadGroup = "";
  const officialByUid = new Map<string, DocumentData>();

  if (actor.role === "lead") {
    const ownEntries = await db
      .collection("platforms/gdg/teamMembers")
      .where("uid", "==", actor.uid)
      .limit(10)
      .get();
    const ownGroup = ownEntries.docs
      .map((item) => String(item.data().group ?? ""))
      .find(Boolean);
    leadGroup = ownGroup ?? "";
    if (!ownGroup) docs = [];
    else {
      const scopedEntries = await db
        .collection("platforms/gdg/teamMembers")
        .where("group", "==", ownGroup)
        .limit(100)
        .get();
      for (const entry of scopedEntries.docs) {
        const uid = entry.data().uid;
        if (typeof uid === "string") officialByUid.set(uid, entry.data());
      }
      const memberUids = [
        ...new Set(
          scopedEntries.docs
            .map((item) => item.data().uid)
            .filter(
              (uid): uid is string => typeof uid === "string" && uid.length > 0,
            ),
        ),
      ];
      const profiles = await Promise.all(
        memberUids.map((uid) => userCollection.doc(uid).get()),
      );
      docs = profiles.filter(
        (item) => item.exists && item.data()?.status !== "suspended",
      );
    }
  } else {
    let query = userCollection.orderBy(FieldPath.documentId());
    if (cursor) {
      const cursorDoc = await userCollection.doc(cursor).get();
      if (cursorDoc.exists) query = query.startAfter(cursorDoc);
    }
    const result = await query.limit(51).get();
    docs = result.docs.slice(0, 50);
    if (result.docs.length > 50) nextCursor = docs.at(-1)?.id;
  }

  if (actor.role === "admin" || actor.role === "superadmin") {
    const teamCollection = db.collection("platforms/gdg/teamMembers");
    const officialResults = await Promise.all(
      Array.from({ length: Math.ceil(docs.length / 30) }, (_, index) =>
        teamCollection
          .where(
            "uid",
            "in",
            docs.slice(index * 30, index * 30 + 30).map((item) => item.id),
          )
          .limit(30)
          .get(),
      ),
    );
    for (const result of officialResults)
      for (const entry of result.docs)
        officialByUid.set(String(entry.data().uid), entry.data());
  }
  const accessEntries = await Promise.all(
    docs.map((item) => db.doc(`platforms/gdg/userAccess/${item.id}`).get()),
  );
  const activeDocs = docs.filter((item) => {
    const access = accessEntries.find((entry) => entry.id === item.id)?.data();
    return (
      item.data()?.status !== "suspended" &&
      access?.organizations?.gdg?.status !== "suspended"
    );
  });
  const members: ProfessionalMember[] = activeDocs
    .map((item) => {
      const data = item.data() ?? {};
      const official = officialByUid.get(item.id);
      if (
        !canReviewProfessionalProfile({
          actorRole: actor.role,
          actorUid: actor.uid,
          memberUid: item.id,
          actorGroup: leadGroup,
          memberGroup: String(official?.group ?? ""),
        })
      )
        return null;
      const missing = [
        !data.headline ? "headline" : "",
        !data.bio ? "bio" : "",
        !Array.isArray(data.skills) || !data.skills.length ? "skills" : "",
        !data.linkedin ? "LinkedIn link" : "",
      ].filter(Boolean);
      return {
        name: String(data.displayName ?? "Member"),
        role: official
          ? `${String(official.titleRole ?? "Team member")} · ${String(official.group ?? "")}`
          : "Member",
        publicUrl:
          official?.visible === true && typeof official.slug === "string"
            ? `/team/${encodeURIComponent(official.slug)}`
            : "",
        headline: String(data.headline ?? ""),
        completion: profileCompletion({
          photo: data.photo ?? data.photoURL,
          headline: data.headline,
          bio: data.bio,
          skills: Array.isArray(data.skills)
            ? data.skills.filter(
                (value: unknown): value is string => typeof value === "string",
              )
            : [],
          expertise: Array.isArray(data.expertise)
            ? data.expertise.filter(
                (value: unknown): value is string => typeof value === "string",
              )
            : [],
          linkedin: String(data.linkedin ?? ""),
          github: String(data.github ?? ""),
          portfolio: String(data.portfolio ?? ""),
        }),
        linkedinAdded: Boolean(data.linkedin),
        missing,
      };
    })
    .filter((member): member is ProfessionalMember => member !== null);

  return (
    <main className="mx-auto max-w-6xl space-y-7 px-4 py-8 sm:px-7 lg:py-10">
      <header className="overflow-hidden rounded-2xl border border-line bg-card">
        <div aria-hidden="true" className="flex h-1">
          <span className="flex-1 bg-gblue" />
          <span className="flex-1 bg-gred" />
          <span className="flex-1 bg-gyellow" />
          <span className="flex-1 bg-ggreen" />
        </div>
        <div className="px-5 py-6 sm:px-8 sm:py-8">
          <p className="text-sm font-medium text-gblue">
            Member administration
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Professional profiles
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-mute sm:text-base">
            Review profile readiness and help members fill in missing sections.
            Personal fields remain member-managed.
          </p>
        </div>
      </header>
      <ProfessionalDirectory members={members} />
      {(actor.role === "admin" || actor.role === "superadmin") &&
        nextCursor && (
          <div className="flex justify-end">
            <Link
              href={`/admin/member-profiles?cursor=${encodeURIComponent(nextCursor)}`}
              className="inline-flex min-h-11 items-center rounded-full bg-gblue px-5 py-2.5 text-sm font-semibold text-on-blue hover:opacity-90"
            >
              Next 50 profiles
            </Link>
          </div>
        )}
    </main>
  );
}
