import { randomUUID } from "node:crypto";
import { verifyFirebaseIdToken } from "@/lib/auth/server";
import { recordCentralActivity } from "@/lib/identity.server";
import {
  acceptLegalDocument,
  acceptOfferLetter,
  getPendingMemberDocuments,
} from "@/lib/team-documents.server";
import { applyInvitationRateLimit } from "@/lib/invitations";
import { clientEnv } from "@/lib/env";
import { hasSameOrigin, requestIdentity } from "@/lib/request-security";

export const runtime = "nodejs";

type AcceptanceRequest = {
  type?: unknown;
  documentId?: unknown;
  versionId?: unknown;
  contentHash?: unknown;
  consent?: unknown;
};

export async function POST(request: Request) {
  if (!hasSameOrigin(request))
    return Response.json(
      { error: "Acceptance could not be recorded." },
      { status: 403 },
    );
  const bearer = request.headers
    .get("authorization")
    ?.match(/^Bearer (.+)$/i)?.[1];
  const body = (await request
    .json()
    .catch(() => null)) as AcceptanceRequest | null;
  if (!bearer || !body || body.consent !== true)
    return Response.json(
      { error: "Explicit consent is required." },
      { status: 400 },
    );
  if (
    (body.type !== "legal" && body.type !== "offer-letter") ||
    typeof body.documentId !== "string" ||
    body.documentId.length < 1 ||
    body.documentId.length > 150 ||
    typeof body.versionId !== "string" ||
    body.versionId.length < 1 ||
    body.versionId.length > 150 ||
    typeof body.contentHash !== "string" ||
    !/^[a-f0-9]{64}$/.test(body.contentHash)
  )
    return Response.json(
      { error: "Document acceptance details are invalid." },
      { status: 400 },
    );
  try {
    const identity = await verifyFirebaseIdToken(bearer);
    if (!identity.email || identity.email_verified !== true)
      return Response.json(
        { error: "A verified email address is required." },
        { status: 403 },
      );
    if (
      !(await applyInvitationRateLimit(
        "document-accept",
        `${identity.uid}:${requestIdentity(request)}`,
        20,
        60 * 60 * 1000,
      ))
    )
      return Response.json(
        { error: "Too many document acceptance attempts. Try again later." },
        { status: 429 },
      );
    const correlationId = randomUUID();
    if (body.type === "legal") {
      if (
        body.documentId !== "privacy-policy" &&
        body.documentId !== "terms-and-conditions"
      )
        return Response.json(
          { error: "Legal document not found." },
          { status: 404 },
        );
      await acceptLegalDocument({
        uid: identity.uid,
        email: identity.email,
        documentId: body.documentId,
        versionId: body.versionId,
        contentHash: body.contentHash,
        consent: true,
        correlationId,
      });
    } else {
      await acceptOfferLetter({
        uid: identity.uid,
        email: identity.email,
        offerLetterId: body.documentId,
        versionId: body.versionId,
        contentHash: body.contentHash,
        consent: true,
        correlationId,
      });
    }
    if (
      !(await getPendingMemberDocuments(identity.uid, undefined, false)).some(
        (document) => document.type === "offer-letter",
      )
    ) {
      await recordCentralActivity({
        uid: identity.uid,
        memberEmail: identity.email,
        platform: "gdg",
        website: new URL(clientEnv.siteUrl).hostname,
        type: "DOCUMENT_CONSENT_COMPLETED",
        description: "Completed currently required member document acceptance.",
        targetType: "member_document_consent",
        targetId: identity.uid,
        correlationId,
        success: true,
      }).catch(() => undefined);
    }
    return Response.json(
      { success: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const identity = await verifyFirebaseIdToken(bearer).catch(() => null);
    if (identity) {
      await recordCentralActivity({
        uid: identity.uid,
        memberEmail: identity.email ?? "",
        platform: "gdg",
        website: new URL(clientEnv.siteUrl).hostname,
        type:
          body.type === "offer-letter"
            ? "OFFER_LETTER_ACCEPTED"
            : "DOCUMENT_ACCEPTED",
        description:
          "Document acceptance request failed validation or could not be completed.",
        targetType:
          body.type === "offer-letter" ? "offer_letter" : "legal_document",
        targetId: body.documentId,
        correlationId: randomUUID(),
        success: false,
      }).catch(() => undefined);
    }
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Acceptance could not be recorded.",
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }
}
