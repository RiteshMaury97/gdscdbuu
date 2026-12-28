import { FieldValue } from "firebase-admin/firestore";
import { getAdminFirestore, verifyRequestUser } from "@/lib/auth/server";
import { gdgPaths } from "@/lib/firestore-paths";
import { hasSameOrigin, readJsonBody } from "@/lib/request-security";
import { applyInvitationRateLimit } from "@/lib/invitations";
import { parsePersonalProfileInput } from "@/lib/profile-update";
import { recordCentralActivity } from "@/lib/identity.server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";

export async function GET(request: Request) {
  const identity = await verifyRequestUser(request);
  if (!identity)
    return Response.json({ error: "Sign-in required." }, { status: 401 });
  const team = await getAdminFirestore()
    .collection("platforms/gdg/teamMembers")
    .where("uid", "==", identity.uid)
    .limit(1)
    .get();
  const entry = team.docs[0]?.data();
  const slug = entry?.visible === true ? entry.slug : null;
  const profileUrl =
    typeof slug === "string" && /^[a-z0-9-]{1,70}$/.test(slug)
      ? `/team/${slug}`
      : null;
  return Response.json({ profileUrl });
}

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
  const parsed = await readJsonBody(request, 16 * 1024);
  if (!parsed.ok)
    return Response.json(
      { error: "Profile request is invalid or too large." },
      { status: parsed.status },
    );
  let profile;
  try {
    profile = parsePersonalProfileInput(parsed.value, identity.uid);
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
  let previousLinkedin = "";
  let visibilityChanged = false;
  let publicTeamSlug = "";
  try {
    await db.runTransaction(async (transaction) => {
      const [user, team] = await Promise.all([
        transaction.get(userRef),
        transaction.get(teamQuery),
      ]);
      if (!user.exists || user.data()?.status === "suspended")
        throw new Error("Profile unavailable.");
      previousLinkedin = String(user.data()?.linkedin ?? "");
      visibilityChanged =
        profile.hasProfessionalFields &&
        JSON.stringify(user.data()?.professionalVisibility ?? {}) !==
          JSON.stringify(profile.professionalVisibility);
      const patch = {
        bio: profile.bio,
        skills: profile.skills,
        linkedin: profile.linkedin,
        ...(profile.hasProfessionalFields
          ? {
              headline: profile.headline,
              expertise: profile.expertise,
              projects: profile.projects,
              achievements: profile.achievements,
              education: profile.education,
              github: profile.github,
              portfolio: profile.portfolio,
              professionalVisibility: profile.professionalVisibility,
            }
          : {}),
        photo: profile.photo ?? FieldValue.delete(),
        photoURL: profile.photo?.url ?? "",
        updatedAt: FieldValue.serverTimestamp(),
      };
      transaction.update(userRef, patch);
      if (!team.empty) publicTeamSlug = String(team.docs[0].data().slug ?? "");
      if (!team.empty)
        transaction.update(team.docs[0].ref, {
          bio: profile.bio.slice(0, 160),
          skills: profile.skills,
          ...(profile.hasProfessionalFields
            ? {
                headline: profile.headline,
                expertise: profile.expertise,
                projects: profile.projects,
                achievements: profile.achievements,
                education: profile.education,
                professionalVisibility: profile.professionalVisibility,
              }
            : {}),
          ...(profile.photo
            ? { photo: profile.photo }
            : { photo: FieldValue.delete() }),
          "links.linkedin": profile.linkedin || FieldValue.delete(),
          ...(profile.hasProfessionalFields
            ? {
                "links.github": profile.github || FieldValue.delete(),
                "links.website": profile.portfolio || FieldValue.delete(),
              }
            : {}),
          updatedAt: FieldValue.serverTimestamp(),
        });
    });
    await recordCentralActivity({
      uid: identity.uid,
      platform: "gdg",
      website: "gdgdbuu",
      type: "PROFILE_UPDATED",
      description: "Member updated their professional profile.",
      targetType: "member_profile",
      targetId: identity.uid,
      targetMemberUid: identity.uid,
      correlationId:
        request.headers.get("x-request-id")?.slice(0, 128) ?? randomUUID(),
      success: true,
    });
    if (previousLinkedin !== profile.linkedin)
      await recordCentralActivity({
        uid: identity.uid,
        platform: "gdg",
        website: "gdgdbuu",
        type: "LINKEDIN_PROFILE_LINK_UPDATED",
        description: profile.linkedin
          ? "Member added or changed their LinkedIn profile link."
          : "Member removed their LinkedIn profile link.",
        targetType: "member_profile",
        targetId: identity.uid,
        targetMemberUid: identity.uid,
        correlationId:
          request.headers.get("x-request-id")?.slice(0, 128) ?? randomUUID(),
        success: true,
      });
    if (visibilityChanged)
      await recordCentralActivity({
        uid: identity.uid,
        platform: "gdg",
        website: "gdgdbuu",
        type: "PROFILE_VISIBILITY_UPDATED",
        description: "Member changed professional profile visibility settings.",
        targetType: "member_profile",
        targetId: identity.uid,
        targetMemberUid: identity.uid,
        correlationId:
          request.headers.get("x-request-id")?.slice(0, 128) ?? randomUUID(),
        success: true,
      });
    revalidatePath("/team");
    if (publicTeamSlug) revalidatePath(`/team/${publicTeamSlug}`);
  } catch {
    return Response.json(
      { error: "Profile could not be updated." },
      { status: 500 },
    );
  }
  return Response.json({ ok: true });
}
