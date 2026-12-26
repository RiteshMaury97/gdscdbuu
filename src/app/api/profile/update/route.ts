import { FieldValue } from "firebase-admin/firestore";
import { getAdminFirestore, verifyRequestUser } from "@/lib/auth/server";
import { gdgPaths } from "@/lib/firestore-paths";
import { hasSameOrigin } from "@/lib/request-security";
import {
  applyInvitationRateLimit,
  logInvitationActivity,
} from "@/lib/invitations";
import { parsePersonalProfileInput } from "@/lib/profile-update";

export async function PUT(request: Request) {
  if (!hasSameOrigin(request))
    return Response.json({ error: "Request rejected." }, { status: 403 });
  const identity = await verifyRequestUser(request);
  if (!identity)
    return Response.json({ error: "Sign-in required." }, { status: 401 });
  if (
    !(await applyInvitationRateLimit(
      "profile-update",
      identity.uid,
      30,
      60 * 60 * 1000,
    ))
  )
    return Response.json(
      { error: "Please wait before updating your profile again." },
      { status: 429 },
    );
  const body = await request.json().catch(() => null);
  let profile;
  try {
    profile = parsePersonalProfileInput(body, identity.uid);
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Profile fields are invalid.",
      },
      { status: 400 },
    );
  }
  const db = getAdminFirestore();
  const userRef = db.doc(gdgPaths.user(identity.uid));
  const teamQuery = db
    .collection("platforms/gdg/teamMembers")
    .where("uid", "==", identity.uid)
    .limit(1);
  try {
    await db.runTransaction(async (transaction) => {
      const [user, team] = await Promise.all([
        transaction.get(userRef),
        transaction.get(teamQuery),
      ]);
      if (!user.exists || user.data()?.status === "suspended")
        throw new Error("Profile unavailable.");
      const patch = {
        bio: profile.bio,
        skills: profile.skills,
        linkedin: profile.linkedin,
        photo: profile.photo ?? FieldValue.delete(),
        photoURL: profile.photo?.url ?? "",
        updatedAt: FieldValue.serverTimestamp(),
      };
      transaction.update(userRef, patch);
      if (!team.empty)
        transaction.update(team.docs[0].ref, {
          bio: profile.bio.slice(0, 160),
          skills: profile.skills,
          ...(profile.photo
            ? { photo: profile.photo }
            : { photo: FieldValue.delete() }),
          "links.linkedin": profile.linkedin || FieldValue.delete(),
          updatedAt: FieldValue.serverTimestamp(),
        });
    });
    await logInvitationActivity({
      action: "profile_updated",
      actorUid: identity.uid,
      actorName: "GDG member",
      targetId: identity.uid,
      success: true,
      description: "Member updated allowed personal profile fields.",
    });
  } catch {
    return Response.json(
      { error: "Profile could not be updated." },
      { status: 500 },
    );
  }
  return Response.json({ ok: true });
}
