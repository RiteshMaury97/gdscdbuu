import { FieldValue } from "firebase-admin/firestore";
import { getAdminFirestore, verifyRequestUser } from "@/lib/auth/server";
import { hasSameOrigin, readJsonBody } from "@/lib/request-security";
import { gdgPaths } from "@/lib/firestore-paths";
import { logInvitationActivity } from "@/lib/invitations";

export async function POST(request: Request) {
  if (!hasSameOrigin(request))
    return Response.json({ error: "Request rejected." }, { status: 403 });
  const identity = await verifyRequestUser(request);
  if (!identity)
    return Response.json({ error: "Sign-in required." }, { status: 401 });
  const db = getAdminFirestore();
  const profileRef = db.doc(gdgPaths.user(identity.uid));
  const profile = await profileRef.get();
  if (!profile.exists)
    return Response.json({ error: "Profile not found." }, { status: 404 });
  const data = profile.data()!;
  if (data.onboardingStatus !== "profile-incomplete")
    return Response.json({ ok: true });
  const parsed = await readJsonBody(request, 8192);
  if (!parsed.ok)
    return Response.json(
      { error: "Profile fields are invalid." },
      { status: parsed.status },
    );
  const body = parsed.value as {
    bio?: unknown;
    skills?: unknown;
    linkedin?: unknown;
    photo?: unknown;
  } | null;
  if (
    !body ||
    Object.keys(body).some(
      (key) => !["bio", "skills", "linkedin", "photo"].includes(key),
    )
  )
    return Response.json(
      { error: "Profile fields are invalid." },
      { status: 400 },
    );
  const bio = typeof body.bio === "string" ? body.bio.trim() : "";
  const linkedin =
    typeof body.linkedin === "string" ? body.linkedin.trim() : "";
  const skills = Array.isArray(body.skills) ? body.skills : null;
  if (
    bio.length < 10 ||
    bio.length > 200 ||
    !skills ||
    skills.length > 10 ||
    skills.some(
      (item) => typeof item !== "string" || item.trim().length > 40,
    ) ||
    linkedin.length > 300
  )
    return Response.json(
      {
        error:
          "Enter a bio of 10 to 200 characters, up to 10 skills, and a valid LinkedIn URL.",
      },
      { status: 400 },
    );
  if (linkedin) {
    try {
      const url = new URL(linkedin);
      if (
        url.protocol !== "https:" ||
        !["linkedin.com", "www.linkedin.com"].includes(url.hostname)
      )
        throw new Error();
    } catch {
      return Response.json(
        {
          error:
            "Enter a LinkedIn URL beginning with https://www.linkedin.com/.",
        },
        { status: 400 },
      );
    }
  }
  let photo:
    | {
        url: string;
        fileId: string;
        filePath: string;
        width: number;
        height: number;
        name: string;
      }
    | undefined;
  if (body.photo !== undefined) {
    if (
      !body.photo ||
      typeof body.photo !== "object" ||
      Array.isArray(body.photo)
    )
      return Response.json(
        { error: "Profile photo is invalid." },
        { status: 400 },
      );
    const value = body.photo as Record<string, unknown>;
    const folder = `/gdg-dbuu/profiles/${identity.uid}/`;
    if (
      typeof value.url !== "string" ||
      !/^https:\/\/ik\.imagekit\.io\/[^ ]+$/.test(value.url) ||
      typeof value.fileId !== "string" ||
      value.fileId.length > 200 ||
      typeof value.filePath !== "string" ||
      !value.filePath.startsWith(folder) ||
      typeof value.name !== "string" ||
      value.name.length > 120 ||
      typeof value.width !== "number" ||
      typeof value.height !== "number" ||
      value.width < 0 ||
      value.width > 20000 ||
      value.height < 0 ||
      value.height > 20000
    )
      return Response.json(
        { error: "Profile photo is invalid." },
        { status: 400 },
      );
    photo = {
      url: value.url,
      fileId: value.fileId,
      filePath: value.filePath,
      name: value.name,
      width: value.width,
      height: value.height,
    };
  }
  const cleanSkills = [
    ...new Set((skills as string[]).map((item) => item.trim()).filter(Boolean)),
  ];
  const teamQuery = db
    .collection("platforms/gdg/teamMembers")
    .where("uid", "==", identity.uid)
    .limit(1);
  await db.runTransaction(async (transaction) => {
    const [current, team] = await Promise.all([
      transaction.get(profileRef),
      transaction.get(teamQuery),
    ]);
    if (
      !current.exists ||
      current.data()?.onboardingStatus !== "profile-incomplete"
    )
      return;
    transaction.update(profileRef, {
      bio,
      skills: cleanSkills,
      linkedin,
      ...(photo ? { photo, photoURL: photo.url } : {}),
      onboardingStatus: "active",
      profileCompletedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    if (!team.empty)
      transaction.update(team.docs[0].ref, {
        visible: true,
        bio: bio.slice(0, 160),
        skills: cleanSkills.slice(0, 12),
        ...(photo ? { photo } : {}),
        "links.linkedin": linkedin || FieldValue.delete(),
        updatedAt: FieldValue.serverTimestamp(),
      });
  });
  await logInvitationActivity({
    action: "profile_completed",
    actorUid: identity.uid,
    actorName: "GDG member",
    targetId: identity.uid,
    success: true,
    description: "Member completed the GDG profile onboarding step.",
  });
  return Response.json({ ok: true });
}
