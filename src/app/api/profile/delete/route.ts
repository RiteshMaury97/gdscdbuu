import { getAuth } from "firebase-admin/auth";
import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { getAdminFirestore, verifyRequestUser } from "@/lib/auth/server";
import { isSuperadmin } from "@/lib/admin-access";
import { hasSameOrigin } from "@/lib/request-security";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!hasSameOrigin(request))
    return NextResponse.json({ error: "Request rejected." }, { status: 403 });
  const user = await verifyRequestUser(request);
  if (!user)
    return NextResponse.json(
      { error: "Sign in again to remove your GDG profile." },
      { status: 401 },
    );
  if (isSuperadmin(user.uid))
    return NextResponse.json(
      { error: "The configured superadmin profile cannot be removed here." },
      { status: 403 },
    );

  const idToken = request.headers
    .get("authorization")
    ?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!idToken)
    return NextResponse.json(
      { error: "Recent sign-in is required." },
      { status: 401 },
    );
  try {
    const decoded = await getAuth().verifyIdToken(idToken, true);
    const authenticatedAt = Number(decoded.auth_time ?? 0) * 1000;
    if (
      decoded.uid !== user.uid ||
      Date.now() - authenticatedAt > 5 * 60 * 1000
    )
      return NextResponse.json(
        { error: "Sign in again to remove your GDG profile." },
        { status: 401 },
      );
  } catch {
    return NextResponse.json(
      { error: "Recent sign-in is required." },
      { status: 401 },
    );
  }

  const db = getAdminFirestore();
  const memberRef = db.doc(`platforms/gdg/users/${user.uid}`);
  const accessRef = db.doc(`platforms/gdg/userAccess/${user.uid}`);
  const [member, access] = await Promise.all([
    memberRef.get(),
    accessRef.get(),
  ]);
  if (!member.exists)
    return NextResponse.json(
      { error: "GDG profile not found." },
      { status: 404 },
    );

  const organizations = access.data()?.organizations;
  const otherOrganizations =
    organizations && typeof organizations === "object"
      ? Object.keys(organizations).filter(
          (organizationId) => organizationId !== "gdg",
        )
      : [];
  const notes = await memberRef.collection("adminNotes").get();
  for (let offset = 0; offset < notes.docs.length; offset += 400) {
    const batch = db.batch();
    notes.docs
      .slice(offset, offset + 400)
      .forEach((note) => batch.delete(note.ref));
    await batch.commit();
  }

  const batch = db.batch();
  batch.delete(memberRef);
  if (otherOrganizations.length) {
    batch.update(accessRef, {
      "organizations.gdg": FieldValue.delete(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  } else {
    batch.delete(accessRef);
    batch.delete(db.doc(`platforms/gdg/users/${user.uid}`));
  }
  await batch.commit();

  if (!otherOrganizations.length) await getAuth().deleteUser(user.uid);
  return NextResponse.json({
    ok: true,
    sharedAccountPreserved: otherOrganizations.length > 0,
  });
}
