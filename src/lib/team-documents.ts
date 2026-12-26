export const OFFER_PLACEHOLDERS = [
  "memberName",
  "memberEmail",
  "memberId",
  "memberRole",
  "memberTitle",
  "memberDepartment",
  "organizationName",
  "issueDate",
  "startDate",
  "endDate",
  "offerLetterNumber",
] as const;

export type OfferPlaceholder = (typeof OFFER_PLACEHOLDERS)[number];
export type LegalDocumentType = "privacy-policy" | "terms-and-conditions";
export type DocumentSection = { title: string; body: string };
export type OfferTemplateContent = {
  letterTitle: string;
  introduction: string;
  body: string;
  responsibilities: string;
  terms: string;
  closing: string;
  signatoryName: string;
  signatoryDesignation: string;
  organizationName: string;
  logoUrl: string;
  signatureUrl: string;
};
export type OfferLetterSnapshot = {
  offerLetterNumber: string;
  version: number;
  issuedAt: string;
  startDate: string;
  endDate: string;
  organizationName: string;
  letterTitle: string;
  introduction: string;
  body: string;
  responsibilities: string;
  terms: string;
  closing: string;
  signatoryName: string;
  signatoryDesignation: string;
  logoUrl: string;
  signatureUrl: string;
  member: {
    uid: string;
    memberId: string;
    name: string;
    email: string;
    role: string;
    title: string;
    department: string;
  };
  template: { id: string; versionId: string; version: number };
};
export type OfferLetterTemplateSummary = {
  id: string;
  name: string;
  description: string;
  status: "draft" | "active" | "archived";
  activeVersionId: string;
  draftVersionId: string;
  nextVersion: number;
  activeContent: OfferTemplateContent | null;
  draftContent: OfferTemplateContent | null;
};
export type IssuedOfferLetter = {
  id: string;
  memberId: string;
  memberUid: string;
  memberName: string;
  memberEmail: string;
  offerLetterNumber: string;
  version: number;
  status: "pending" | "accepted" | "replaced" | "revoked";
  issuedAt: string;
  startDate: string;
  endDate: string;
  contentHash: string;
  snapshot: OfferLetterSnapshot;
  templateId: string;
  templateVersionId: string;
  replacesId: string;
  replacedBy: string;
  acceptedAt: string;
};
export type PublishedLegalDocument = {
  id: LegalDocumentType;
  title: string;
  required: boolean;
  active: boolean;
  publishedVersionId: string;
  version: number;
  effectiveDate: string;
  sections: DocumentSection[];
  contentHash: string;
};

export const OFFER_ACCEPTANCE_STATEMENT_VERSION = "offer-acceptance-v1";
export const DOCUMENT_ACCEPTANCE_STATEMENT_VERSION = "document-acceptance-v1";

export function validateOfferTemplateContent(
  value: unknown,
): OfferTemplateContent {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Offer template content is invalid.");
  const input = value as Record<string, unknown>;
  const fields: (keyof OfferTemplateContent)[] = [
    "letterTitle",
    "introduction",
    "body",
    "responsibilities",
    "terms",
    "closing",
    "signatoryName",
    "signatoryDesignation",
    "organizationName",
    "logoUrl",
    "signatureUrl",
  ];
  const content = {} as OfferTemplateContent;
  for (const field of fields) {
    const raw = input[field];
    if (typeof raw !== "string")
      throw new Error(`Offer template field ${field} must be text.`);
    const limit =
      field === "body" || field === "responsibilities" || field === "terms"
        ? 8000
        : 2000;
    const text = raw.trim();
    if (text.length > limit)
      throw new Error(`Offer template field ${field} is too long.`);
    content[field] = text;
  }
  for (const urlField of ["logoUrl", "signatureUrl"] as const) {
    const url = content[urlField];
    if (url) {
      let parsed: URL;
      try {
        parsed = new URL(url);
      } catch {
        throw new Error(`${urlField} must be an approved ImageKit URL.`);
      }
      if (
        parsed.protocol !== "https:" ||
        parsed.hostname !== "ik.imagekit.io" ||
        parsed.search ||
        parsed.hash ||
        !/^\/[^/]+\/gdg-dbuu\/certificate-assets\/[\w./-]+$/.test(
          parsed.pathname,
        ) ||
        parsed.pathname.split("/").includes("..")
      )
        throw new Error(
          `${urlField} must be an approved ImageKit certificate asset URL.`,
        );
    }
  }
  validateTemplatePlaceholders(content);
  return content;
}

export function validateTemplatePlaceholders(content: OfferTemplateContent) {
  const allowed = new Set<string>(OFFER_PLACEHOLDERS);
  for (const [field, value] of Object.entries(content)) {
    if (field === "logoUrl" || field === "signatureUrl") continue;
    const matches = value.match(/{{\s*([^{}]+?)\s*}}/g) ?? [];
    for (const match of matches) {
      const key = match.slice(2, -2).trim();
      if (!allowed.has(key))
        throw new Error(`Unknown offer letter placeholder: {{${key}}}.`);
    }
    const withoutCompletePlaceholders = value.replace(/{{\s*[^{}]+?\s*}}/g, "");
    if (
      withoutCompletePlaceholders.includes("{{") ||
      withoutCompletePlaceholders.includes("}}")
    )
      throw new Error(
        `Offer template field ${field} contains an incomplete placeholder.`,
      );
  }
}

export function renderOfferTemplateText(
  value: string,
  values: Record<OfferPlaceholder, string>,
) {
  return value.replace(
    /{{\s*([A-Za-z]+)\s*}}/g,
    (_match, key: OfferPlaceholder) => {
      if (!OFFER_PLACEHOLDERS.includes(key))
        throw new Error(`Unknown offer letter placeholder: {{${key}}}.`);
      return values[key];
    },
  );
}

export function hashDocumentContent(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

export function isValidIsoDate(value: string, optional = false) {
  if (!value && optional) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

export function documentAcceptanceId(
  uid: string,
  type: "legal" | "offer-letter",
  documentId: string,
  versionId: string,
) {
  const identity = JSON.stringify([uid, type, documentId, versionId]);
  return `acceptance_${createHash("sha256").update(identity).digest("hex")}`;
}

export function requiredDocumentIsAccepted(input: {
  required: boolean;
  currentVersionId: string;
  acceptedVersionId?: string;
}) {
  return (
    !input.required ||
    Boolean(
      input.currentVersionId &&
      input.acceptedVersionId === input.currentVersionId,
    )
  );
}

export function shouldRestrictMemberForDocuments(input: {
  superadmin: boolean;
  profileIncomplete: boolean;
  hasPendingConsent: boolean;
  pathname: string;
}) {
  if (input.superadmin || input.profileIncomplete || !input.hasPendingConsent)
    return false;
  return !new Set([
    "/team/documents",
    "/team/privacy-policy",
    "/team/terms-and-conditions",
    "/team/offer-letter",
  ]).has(input.pathname);
}
import { createHash } from "node:crypto";
