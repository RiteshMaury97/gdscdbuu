"use server";
import { FieldValue } from "firebase-admin/firestore";
import { revalidatePath } from "next/cache";
import { getAdminFirestore, requireUser } from "@/lib/auth/server";

export async function markDashboardCertificateSeen(certId: string) {
  const user = await requireUser();
  if (!/^[A-Za-z0-9_-]{1,150}$/.test(certId))
    throw new Error("Certificate not found.");
  const certificate = await getAdminFirestore()
    .collection("platforms/gdg/certificates")
    .doc(certId)
    .get();
  if (
    !certificate.exists ||
    certificate.data()?.recipientUid !== user.uid ||
    certificate.data()?.status !== "valid"
  )
    throw new Error("Certificate not found.");
  await getAdminFirestore()
    .collection("platforms/gdg/certificateSeen")
    .doc(user.uid)
    .set(
      {
        seenCertIds: FieldValue.arrayUnion(certId),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
  revalidatePath("/dashboard");
}
