import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/server";
import {
  getCurrentLegalDocuments,
  getDocumentAcceptance,
} from "@/lib/team-documents.server";
import PolicyDocumentView from "../_components/PolicyDocumentView";

export const metadata: Metadata = { title: "Team privacy policy" };
export const dynamic = "force-dynamic";

export default async function TeamPrivacyPolicyPage() {
  const user = await requireUser();
  const document =
    (await getCurrentLegalDocuments()).find(
      (item) => item.id === "privacy-policy",
    ) ?? null;
  const acceptance = document
    ? await getDocumentAcceptance(
        user.uid,
        "legal",
        document.id,
        document.publishedVersionId,
      )
    : null;
  const acceptedValue = acceptance?.data()?.acceptedAt;
  const acceptedAt =
    acceptedValue && typeof acceptedValue.toDate === "function"
      ? acceptedValue.toDate().toISOString()
      : "";
  return <PolicyDocumentView document={document} acceptedAt={acceptedAt} />;
}
