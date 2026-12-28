import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminFirestore } from "@/lib/auth/server";
import type { PlatformId } from "@/lib/firestore-paths";

export type FirstRegistration = {
  uid: string;
  name: string;
  email: string;
  firstPlatform: string;
  firstRegisteredAt: string | null;
  platforms: string[];
};

export async function recordVerifiedSsoPlatform(
  uid: string,
  platform: PlatformId,
  identityCreatedAt?: unknown,
) {
  const ref = getAdminFirestore().doc(`memberSources/${uid}`);
  await getAdminFirestore().runTransaction(async (transaction) => {
    const source = await transaction.get(ref);
    if (source.exists) {
      transaction.set(
        ref,
        {
          ...(source.data()?.firstPlatformPending === true
            ? {
                firstPlatform: platform,
                firstPlatformPending: FieldValue.delete(),
              }
            : {}),
          platforms: FieldValue.arrayUnion(platform),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true },
      );
      return;
    }
    transaction.create(ref, {
      firstPlatform: "Unknown",
      firstRegisteredAt: identityCreatedAt ?? FieldValue.serverTimestamp(),
      platforms: [platform],
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
}

function timestamp(value: unknown): string | null {
  if (!value || typeof value !== "object") return null;
  const date =
    "toDate" in value && typeof value.toDate === "function"
      ? value.toDate()
      : null;
  return date instanceof Date && Number.isFinite(date.getTime())
    ? date.toISOString()
    : null;
}

export async function listFirstRegistrations(): Promise<FirstRegistration[]> {
  const db = getAdminFirestore();
  const members = await db.collection("globalUsers").limit(500).get();
  if (members.empty) return [];
  const sources = await db.getAll(
    ...members.docs.map((member) => db.doc(`memberSources/${member.id}`)),
  );
  return members.docs
    .map((member, index) => {
      const identity = member.data();
      const source = sources[index]?.data();
      const firstPlatform =
        source?.firstPlatform === "gdg" || source?.firstPlatform === "awsSbgl"
          ? source.firstPlatform
          : "Unknown";
      return {
        uid: member.id,
        name:
          typeof identity.displayName === "string" &&
          identity.displayName.trim()
            ? identity.displayName.trim()
            : "Unnamed member",
        email: typeof identity.email === "string" ? identity.email : "",
        firstPlatform,
        firstRegisteredAt:
          timestamp(source?.firstRegisteredAt) ?? timestamp(identity.createdAt),
        platforms: Array.isArray(source?.platforms)
          ? source.platforms.filter(
              (platform: unknown): platform is string =>
                platform === "gdg" || platform === "awsSbgl",
            )
          : [],
      };
    })
    .sort((a, b) =>
      (b.firstRegisteredAt ?? "").localeCompare(a.firstRegisteredAt ?? ""),
    );
}
