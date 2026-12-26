"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/server";
import { isSuperadmin } from "@/lib/admin-access";
import { clientEnv } from "@/lib/env";
import { recordCentralActivity } from "@/lib/identity.server";
import {
  archiveLegalDocument,
  archiveOfferTemplate,
  issueOfferLetter,
  notifyMembersOfPublishedDocument,
  previewOfferLetter,
  publishLegalDocument,
  publishOfferTemplate,
  saveLegalDocumentDraft,
  saveOfferTemplateDraft,
} from "@/lib/team-documents.server";
import type { LegalDocumentType } from "@/lib/team-documents";

async function superadmin() {
  const actor = await requireUser();
  if (!isSuperadmin(actor.uid))
    throw new Error(
      "Only the configured superadmin can manage team documents.",
    );
  return actor;
}

async function audit(
  actor: Awaited<ReturnType<typeof superadmin>>,
  input: {
    type:
      | "OFFER_TEMPLATE_CREATED"
      | "OFFER_TEMPLATE_DRAFT_SAVED"
      | "OFFER_TEMPLATE_PUBLISHED"
      | "OFFER_TEMPLATE_ARCHIVED"
      | "LEGAL_DOCUMENT_DRAFT_CREATED"
      | "LEGAL_DOCUMENT_DRAFT_SAVED"
      | "LEGAL_DOCUMENT_PUBLISHED"
      | "LEGAL_DOCUMENT_ARCHIVED";
    targetType: string;
    targetId: string;
    description: string;
  },
) {
  await recordCentralActivity({
    uid: actor.uid,
    memberName: actor.name,
    memberEmail: actor.email,
    platform: "gdg",
    website: new URL(clientEnv.siteUrl).hostname,
    type: input.type,
    description: input.description,
    targetType: input.targetType,
    targetId: input.targetId,
    success: true,
  }).catch(() => undefined);
}

export async function saveOfferTemplateAction(input: {
  id?: string;
  name: string;
  description: string;
  content: unknown;
}) {
  const actor = await superadmin();
  const result = await saveOfferTemplateDraft({
    ...input,
    actorUid: actor.uid,
  });
  await audit(actor, {
    type: result.created
      ? "OFFER_TEMPLATE_CREATED"
      : "OFFER_TEMPLATE_DRAFT_SAVED",
    targetType: "offer_template",
    targetId: result.id,
    description: `Saved offer letter template draft version ${result.version}.`,
  });
  revalidatePath("/admin/offer-letters");
  revalidatePath("/admin/documents");
  return result;
}

export async function publishOfferTemplateAction(
  id: string,
  versionId: string,
) {
  const actor = await superadmin();
  await publishOfferTemplate(id, versionId);
  await audit(actor, {
    type: "OFFER_TEMPLATE_PUBLISHED",
    targetType: "offer_template",
    targetId: id,
    description: `Published offer template version ${versionId}.`,
  });
  revalidatePath("/admin/offer-letters");
  return { success: true };
}

export async function archiveOfferTemplateAction(id: string) {
  const actor = await superadmin();
  await archiveOfferTemplate(id);
  await audit(actor, {
    type: "OFFER_TEMPLATE_ARCHIVED",
    targetType: "offer_template",
    targetId: id,
    description: "Archived an offer letter template.",
  });
  revalidatePath("/admin/offer-letters");
  return { success: true };
}

export async function previewOfferLetterAction(input: {
  memberId: string;
  templateId: string;
  startDate: string;
  endDate: string;
  offeredTitle: string;
  department: string;
  responsibilities: string;
  additionalConditions: string;
  signatoryName: string;
  signatoryDesignation: string;
}) {
  await superadmin();
  return previewOfferLetter(input);
}

export async function issueOfferLetterAction(input: {
  memberId: string;
  templateId: string;
  startDate: string;
  endDate: string;
  offeredTitle: string;
  department: string;
  responsibilities: string;
  additionalConditions: string;
  signatoryName: string;
  signatoryDesignation: string;
  expectedTemplateVersionId?: string;
  replacesId?: string;
}) {
  const actor = await superadmin();
  const result = await issueOfferLetter({ ...input, actorUid: actor.uid });
  revalidatePath("/admin/offer-letters");
  revalidatePath("/admin/documents");
  revalidatePath("/team/offer-letter");
  return result;
}

export async function saveLegalDraftAction(input: {
  type: LegalDocumentType;
  title: string;
  effectiveDate: string;
  required: boolean;
  sections: unknown;
}) {
  const actor = await superadmin();
  const result = await saveLegalDocumentDraft({
    ...input,
    actorUid: actor.uid,
  });
  await audit(actor, {
    type: result.wasCreated
      ? "LEGAL_DOCUMENT_DRAFT_CREATED"
      : "LEGAL_DOCUMENT_DRAFT_SAVED",
    targetType: "legal_document",
    targetId: input.type,
    description: `Saved ${input.type} draft version ${result.version}.`,
  });
  revalidatePath("/admin/documents");
  return result;
}

export async function publishLegalAction(input: {
  type: LegalDocumentType;
  versionId: string;
  required: boolean;
}) {
  const actor = await superadmin();
  const result = await publishLegalDocument({ ...input, actorUid: actor.uid });
  const notifications = input.required
    ? await notifyMembersOfPublishedDocument(
        input.type,
        result.title,
        input.versionId,
      ).catch(() => ({ attempted: 0, sent: 0, failed: 0 }))
    : { attempted: 0, sent: 0, failed: 0 };
  await audit(actor, {
    type: "LEGAL_DOCUMENT_PUBLISHED",
    targetType: "legal_document",
    targetId: `${input.type}:${input.versionId}`,
    description: `Published ${input.type} version ${result.version}.`,
  });
  revalidatePath("/admin/documents");
  revalidatePath("/team/documents");
  revalidatePath("/team/privacy-policy");
  revalidatePath("/team/terms-and-conditions");
  revalidatePath("/dashboard");
  return {
    success: true,
    title: result.title,
    version: result.version,
    notifications,
  };
}

export async function archiveLegalAction(type: LegalDocumentType) {
  const actor = await superadmin();
  await archiveLegalDocument(type);
  await audit(actor, {
    type: "LEGAL_DOCUMENT_ARCHIVED",
    targetType: "legal_document",
    targetId: type,
    description: `Archived ${type}.`,
  });
  revalidatePath("/admin/documents");
  revalidatePath("/team/documents");
  return { success: true };
}
