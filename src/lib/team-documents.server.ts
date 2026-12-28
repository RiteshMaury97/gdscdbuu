import "server-only";
import { randomUUID } from "node:crypto";
import {
  FieldPath,
  FieldValue,
  Timestamp,
  type Firestore,
} from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { getAdminFirestore } from "@/lib/auth/server";
import { clientEnv } from "@/lib/env";
import { legalHtmlText, sanitizeLegalHtml } from "@/lib/legal-document-html";
import { gdgPaths } from "@/lib/firestore-paths";
import { recordCentralActivity } from "@/lib/identity.server";
import { sendMail } from "@/lib/mail/send";
import {
  documentAcceptanceId,
  DOCUMENT_ACCEPTANCE_STATEMENT_VERSION,
  hashDocumentContent,
  isValidIsoDate,
  OFFER_ACCEPTANCE_STATEMENT_VERSION,
  renderOfferTemplateText,
  validateOfferTemplateContent,
  type DocumentSection,
  type IssuedOfferLetter,
  type LegalDocumentType,
  type OfferLetterSnapshot,
  type OfferLetterTemplateSummary,
  type OfferPlaceholder,
  type OfferTemplateContent,
  type PublishedLegalDocument,
} from "@/lib/team-documents";
import {
  documentPublishedTemplate,
  offerLetterNotificationTemplate,
} from "@/lib/mail/templates";

const root = "platforms/gdg";
const templates = gdgPaths.offerLetterTemplates();
const templateVersions = gdgPaths.offerLetterTemplateVersions();
const offerLetters = gdgPaths.offerLetters();
const offerAcceptances = gdgPaths.offerLetterAcceptances();
const legalDocuments = gdgPaths.legalDocuments();
const legalVersions = gdgPaths.legalDocumentVersions();
const documentAcceptances = gdgPaths.documentAcceptances();
const documentCounters = gdgPaths.documentCounters();

function dateIso(value: unknown) {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  return typeof value === "string" ? value : "";
}

function text(value: unknown, limit: number, field: string) {
  if (typeof value !== "string") throw new Error(`${field} must be text.`);
  const result = value.trim();
  if (result.length > limit) throw new Error(`${field} is too long.`);
  return result;
}

function offerLetterFromDoc(
  id: string,
  data: FirebaseFirestore.DocumentData,
): IssuedOfferLetter {
  const snapshot = data.snapshot as OfferLetterSnapshot;
  return {
    id,
    memberId: String(data.memberId ?? ""),
    memberUid: String(data.memberUid ?? ""),
    memberName: String(snapshot.member?.name ?? "Member"),
    memberEmail: String(snapshot.member?.email ?? ""),
    offerLetterNumber: String(data.offerLetterNumber ?? ""),
    version: Number(data.version ?? 1),
    status:
      data.status === "accepted" ||
      data.status === "replaced" ||
      data.status === "revoked"
        ? data.status
        : "pending",
    issuedAt: dateIso(data.issuedAt),
    startDate: String(snapshot.startDate ?? ""),
    endDate: String(snapshot.endDate ?? ""),
    contentHash: String(data.contentHash ?? ""),
    snapshot,
    templateId: String(data.templateId ?? ""),
    templateVersionId: String(data.templateVersionId ?? ""),
    replacesId: String(data.replacesId ?? ""),
    replacedBy: String(data.replacedBy ?? ""),
    acceptedAt: dateIso(data.acceptedAt),
  };
}

export async function getOfferLetterTemplates(): Promise<
  OfferLetterTemplateSummary[]
> {
  const db = getAdminFirestore();
  const snapshot = await db
    .collection(templates)
    .orderBy("updatedAt", "desc")
    .limit(100)
    .get();
  return Promise.all(
    snapshot.docs.map(async (doc) => {
      const data = doc.data();
      const versionIds = [
        String(data.activeVersionId ?? ""),
        String(data.draftVersionId ?? ""),
      ].filter(Boolean);
      const versions = await Promise.all(
        versionIds.map((id) => db.collection(templateVersions).doc(id).get()),
      );
      const contentById = new Map(
        versions.map((version) => [
          version.id,
          version.data()?.content as OfferTemplateContent | undefined,
        ]),
      );
      const activeVersionId = String(data.activeVersionId ?? "");
      const draftVersionId = String(data.draftVersionId ?? "");
      const status =
        data.status === "active" || data.status === "archived"
          ? data.status
          : "draft";
      return {
        id: doc.id,
        name: String(data.name ?? "Untitled template"),
        description: String(data.description ?? ""),
        status,
        activeVersionId,
        draftVersionId,
        nextVersion: Number(data.nextVersion ?? 1),
        activeContent: contentById.get(activeVersionId) ?? null,
        draftContent: contentById.get(draftVersionId) ?? null,
      };
    }),
  );
}

export async function saveOfferTemplateDraft(input: {
  id?: string;
  name: string;
  description: string;
  content: unknown;
  actorUid: string;
}) {
  const name = text(input.name, 120, "Template name");
  const description = text(input.description, 500, "Template description");
  if (name.length < 3)
    throw new Error("Template name must contain at least 3 characters.");
  const content = validateOfferTemplateContent(input.content);
  const db = getAdminFirestore();
  const templateRef = input.id
    ? db.collection(templates).doc(input.id)
    : db.collection(templates).doc();
  const versionRef = db.collection(templateVersions).doc();
  const result = await db.runTransaction(async (tx) => {
    if (input.id) {
      const current = await tx.get(templateRef);
      if (!current.exists) throw new Error("Offer letter template not found.");
      if (current.data()?.status === "archived")
        throw new Error("Archived templates cannot be edited.");
      const version = Math.max(1, Number(current.data()?.nextVersion ?? 1));
      tx.create(versionRef, {
        templateId: templateRef.id,
        version,
        content,
        contentHash: hashDocumentContent(content),
        createdBy: input.actorUid,
        createdAt: FieldValue.serverTimestamp(),
      });
      tx.update(templateRef, {
        name,
        description,
        draftVersionId: versionRef.id,
        nextVersion: version + 1,
        updatedAt: FieldValue.serverTimestamp(),
      });
      return { version, created: false };
    }
    tx.create(versionRef, {
      templateId: templateRef.id,
      version: 1,
      content,
      contentHash: hashDocumentContent(content),
      createdBy: input.actorUid,
      createdAt: FieldValue.serverTimestamp(),
    });
    tx.create(templateRef, {
      name,
      description,
      organizationId: "gdg",
      status: "draft",
      activeVersionId: "",
      draftVersionId: versionRef.id,
      nextVersion: 2,
      createdBy: input.actorUid,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return { version: 1, created: true };
  });
  return { id: templateRef.id, versionId: versionRef.id, ...result };
}

export async function publishOfferTemplate(id: string, versionId: string) {
  const db = getAdminFirestore();
  const ref = db.collection(templates).doc(id);
  await db.runTransaction(async (tx) => {
    const template = await tx.get(ref);
    const version = await tx.get(
      db.collection(templateVersions).doc(versionId),
    );
    if (
      !template.exists ||
      !version.exists ||
      version.data()?.templateId !== id ||
      template.data()?.draftVersionId !== versionId
    )
      throw new Error("Save a current draft before publishing this template.");
    tx.update(ref, {
      activeVersionId: versionId,
      draftVersionId: "",
      status: "active",
      publishedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
}

export async function archiveOfferTemplate(id: string) {
  const ref = getAdminFirestore().collection(templates).doc(id);
  const snapshot = await ref.get();
  if (!snapshot.exists) throw new Error("Offer letter template not found.");
  await ref.update({
    status: "archived",
    archivedAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
}

type IssueInput = {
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
  replacesId?: string;
  expectedTemplateVersionId?: string;
};

function validateIssueInput(input: IssueInput) {
  if (
    !/^[A-Za-z0-9_-]{1,150}$/.test(input.memberId) ||
    !/^[A-Za-z0-9_-]{1,150}$/.test(input.templateId)
  )
    throw new Error("Choose an existing member and template.");
  if (!isValidIsoDate(input.startDate) || !isValidIsoDate(input.endDate, true))
    throw new Error("Enter valid offer dates.");
  if (input.endDate && input.endDate < input.startDate)
    throw new Error("End date must be on or after the start date.");
  return {
    ...input,
    offeredTitle: text(input.offeredTitle, 120, "Position/title"),
    department: text(input.department, 120, "Department"),
    responsibilities: text(input.responsibilities, 8000, "Responsibilities"),
    additionalConditions: text(
      input.additionalConditions,
      8000,
      "Additional conditions",
    ),
    signatoryName: text(input.signatoryName, 120, "Signatory name"),
    signatoryDesignation: text(
      input.signatoryDesignation,
      120,
      "Signatory designation",
    ),
  };
}

function buildSnapshot(input: {
  number: string;
  version: number;
  issuedAt: string;
  startDate: string;
  endDate: string;
  templateId: string;
  templateVersionId: string;
  templateVersion: number;
  template: OfferTemplateContent;
  member: OfferLetterSnapshot["member"];
  responsibilities: string;
  additionalConditions: string;
  signatoryName: string;
  signatoryDesignation: string;
}) {
  const values: Record<OfferPlaceholder, string> = {
    memberName: input.member.name,
    memberEmail: input.member.email,
    memberId: input.member.memberId,
    memberRole: input.member.role,
    memberTitle: input.member.title,
    memberDepartment: input.member.department,
    organizationName: input.template.organizationName,
    issueDate: input.issuedAt.slice(0, 10),
    startDate: input.startDate,
    endDate: input.endDate || "Not specified",
    offerLetterNumber: input.number,
  };
  const render = (value: string) => renderOfferTemplateText(value, values);
  const snapshot: OfferLetterSnapshot = {
    offerLetterNumber: input.number,
    version: input.version,
    issuedAt: input.issuedAt,
    startDate: input.startDate,
    endDate: input.endDate,
    organizationName: render(input.template.organizationName),
    letterTitle: render(input.template.letterTitle),
    introduction: render(input.template.introduction),
    body: render(input.template.body),
    responsibilities: render(
      input.responsibilities || input.template.responsibilities,
    ),
    terms: render(input.additionalConditions || input.template.terms),
    closing: render(input.template.closing),
    signatoryName: render(input.signatoryName || input.template.signatoryName),
    signatoryDesignation: render(
      input.signatoryDesignation || input.template.signatoryDesignation,
    ),
    logoUrl: input.template.logoUrl,
    signatureUrl: input.template.signatureUrl,
    member: input.member,
    template: {
      id: input.templateId,
      versionId: input.templateVersionId,
      version: input.templateVersion,
    },
  };
  return { snapshot, contentHash: hashDocumentContent(snapshot) };
}

async function readVerifiedMember(db: Firestore, memberId: string) {
  const memberSnap = await db
    .collection(`${root}/teamMembers`)
    .doc(memberId)
    .get();
  if (!memberSnap.exists) throw new Error("Team member not found.");
  const member = memberSnap.data() ?? {};
  const uid = String(member.uid ?? "");
  if (!uid)
    throw new Error(
      "Link this team member to an account before issuing an offer letter.",
    );
  const [profileSnap, accessSnap, authUser] = await Promise.all([
    db.doc(gdgPaths.user(uid)).get(),
    db.doc(gdgPaths.access(uid)).get(),
    getAuth().getUser(uid),
  ]);
  if (!profileSnap.exists || !authUser.emailVerified || !authUser.email)
    throw new Error(
      "The member must have an account with a verified email before an offer letter can be issued.",
    );
  const profile = profileSnap.data() ?? {};
  if (
    String(profile.email ?? "").toLowerCase() !== authUser.email.toLowerCase()
  )
    throw new Error(
      "The member profile email does not match the verified Firebase account.",
    );
  if (
    profile.status === "suspended" ||
    accessSnap.data()?.organizations?.gdg?.status === "suspended"
  )
    throw new Error("Suspended accounts cannot receive offer letters.");
  return {
    uid,
    name: String(profile.displayName ?? member.name ?? "Member"),
    email: authUser.email.toLowerCase(),
    role: String(accessSnap.data()?.organizations?.gdg?.role ?? "member"),
    title: String(member.titleRole ?? "Member"),
    department: String(member.department ?? member.group ?? ""),
  };
}

export async function getOfferLetterCandidates() {
  const db = getAdminFirestore();
  const snapshot = await db.collection(`${root}/teamMembers`).limit(500).get();
  const candidates = await Promise.all(
    snapshot.docs.map(async (doc) => {
      const member = doc.data();
      const uid = String(member.uid ?? "");
      if (!uid) return null;
      try {
        const [profile, access, authUser] = await Promise.all([
          db.doc(gdgPaths.user(uid)).get(),
          db.doc(gdgPaths.access(uid)).get(),
          getAuth().getUser(uid),
        ]);
        const data = profile.data() ?? {};
        if (
          !profile.exists ||
          !authUser.emailVerified ||
          !authUser.email ||
          data.status === "suspended" ||
          access.data()?.organizations?.gdg?.status === "suspended"
        )
          return null;
        if (
          String(data.email ?? "").toLowerCase() !==
          authUser.email.toLowerCase()
        )
          return null;
        return {
          memberId: doc.id,
          uid,
          name: String(data.displayName ?? member.name ?? "Member"),
          email: authUser.email.toLowerCase(),
          title: String(member.titleRole ?? "Member"),
          department: String(member.department ?? member.group ?? ""),
        };
      } catch {
        return null;
      }
    }),
  );
  return candidates.filter(
    (item): item is NonNullable<typeof item> => item !== null,
  );
}

export async function previewOfferLetter(input: IssueInput) {
  const valid = validateIssueInput(input);
  const db = getAdminFirestore();
  const member = await readVerifiedMember(db, valid.memberId);
  const templateSnap = await db
    .collection(templates)
    .doc(valid.templateId)
    .get();
  if (!templateSnap.exists || templateSnap.data()?.status !== "active")
    throw new Error("Choose an active offer letter template.");
  const versionId = String(templateSnap.data()?.activeVersionId ?? "");
  if (
    input.expectedTemplateVersionId &&
    input.expectedTemplateVersionId !== versionId
  )
    throw new Error(
      "The active template changed after preview. Generate a fresh preview.",
    );
  const versionSnap = await db
    .collection(templateVersions)
    .doc(versionId)
    .get();
  if (!versionSnap.exists)
    throw new Error("The active template version could not be found.");
  const template = validateOfferTemplateContent(versionSnap.data()?.content);
  const issuedAt = new Date().toISOString();
  const built = buildSnapshot({
    number: "Assigned when issued",
    version: 1,
    issuedAt,
    startDate: valid.startDate,
    endDate: valid.endDate,
    templateId: valid.templateId,
    templateVersionId: versionId,
    templateVersion: Number(versionSnap.data()?.version ?? 1),
    template,
    member: {
      ...member,
      memberId: valid.memberId,
      title: valid.offeredTitle || member.title,
      department: valid.department || member.department,
    },
    responsibilities: valid.responsibilities,
    additionalConditions: valid.additionalConditions,
    signatoryName: valid.signatoryName,
    signatoryDesignation: valid.signatoryDesignation,
  });
  return built.snapshot;
}

export async function issueOfferLetter(
  input: IssueInput & { actorUid: string },
) {
  const valid = validateIssueInput(input);
  const db = getAdminFirestore();
  const verifiedMember = await readVerifiedMember(db, valid.memberId);
  const letterRef = db.collection(offerLetters).doc();
  const now = new Date();
  const year = now.getUTCFullYear();
  const counterRef = db
    .collection(documentCounters)
    .doc(`offer-letter-${year}`);
  const memberRef = db.collection(`${root}/teamMembers`).doc(valid.memberId);
  const profileRef = db.doc(gdgPaths.user(verifiedMember.uid));
  const accessRef = db.doc(gdgPaths.access(verifiedMember.uid));
  const templateRef = db.collection(templates).doc(valid.templateId);
  const replaceRef = valid.replacesId
    ? db.collection(offerLetters).doc(valid.replacesId)
    : null;
  const result = await db.runTransaction(async (tx) => {
    const [
      memberSnap,
      profileSnap,
      accessSnap,
      templateSnap,
      counterSnap,
      replaceSnap,
    ] = await Promise.all([
      tx.get(memberRef),
      tx.get(profileRef),
      tx.get(accessRef),
      tx.get(templateRef),
      tx.get(counterRef),
      replaceRef ? tx.get(replaceRef) : Promise.resolve(null),
    ]);
    const member = memberSnap.data() ?? {};
    const profile = profileSnap.data() ?? {};
    if (
      !memberSnap.exists ||
      String(member.uid ?? "") !== verifiedMember.uid ||
      !profileSnap.exists
    )
      throw new Error(
        "Member identity changed; reload the admin page and try again.",
      );
    if (
      String(profile.email ?? "").toLowerCase() !== verifiedMember.email ||
      profile.status === "suspended" ||
      accessSnap.data()?.organizations?.gdg?.status === "suspended"
    )
      throw new Error(
        "Member account details changed. Refresh and confirm the member is still eligible.",
      );
    if (!templateSnap.exists || templateSnap.data()?.status !== "active")
      throw new Error("Choose an active offer letter template.");
    const versionId = String(templateSnap.data()?.activeVersionId ?? "");
    if (
      !valid.expectedTemplateVersionId ||
      valid.expectedTemplateVersionId !== versionId
    )
      throw new Error(
        "The active template changed after preview. Generate a fresh preview.",
      );
    const versionRef = db.collection(templateVersions).doc(versionId);
    const versionSnap = await tx.get(versionRef);
    if (
      !versionSnap.exists ||
      versionSnap.data()?.templateId !== valid.templateId
    )
      throw new Error("The active template version could not be found.");
    if (
      replaceRef &&
      (!replaceSnap?.exists ||
        replaceSnap.data()?.memberUid !== verifiedMember.uid ||
        replaceSnap.data()?.status === "replaced")
    )
      throw new Error(
        "The offer letter selected for replacement is not available.",
      );
    const sequence = Number(counterSnap.data()?.nextSequence ?? 1);
    const number = `GDG-OL-${year}-${String(sequence).padStart(5, "0")}`;
    const issuedAt = now.toISOString();
    const memberData = {
      uid: verifiedMember.uid,
      memberId: valid.memberId,
      name: String(profile.displayName ?? member.name ?? "Member"),
      email: verifiedMember.email,
      role: String(accessSnap.data()?.organizations?.gdg?.role ?? "member"),
      title: valid.offeredTitle || String(member.titleRole ?? "Member"),
      department:
        valid.department || String(member.department ?? member.group ?? ""),
    };
    const built = buildSnapshot({
      number,
      version: replaceSnap?.exists
        ? Number(replaceSnap.data()?.version ?? 1) + 1
        : 1,
      issuedAt,
      startDate: valid.startDate,
      endDate: valid.endDate,
      templateId: valid.templateId,
      templateVersionId: versionId,
      templateVersion: Number(versionSnap.data()?.version ?? 1),
      template: validateOfferTemplateContent(versionSnap.data()?.content),
      member: memberData,
      responsibilities: valid.responsibilities,
      additionalConditions: valid.additionalConditions,
      signatoryName: valid.signatoryName,
      signatoryDesignation: valid.signatoryDesignation,
    });
    tx.set(
      counterRef,
      { nextSequence: sequence + 1, updatedAt: FieldValue.serverTimestamp() },
      { merge: true },
    );
    tx.create(letterRef, {
      memberId: valid.memberId,
      memberUid: verifiedMember.uid,
      offerLetterNumber: number,
      version: built.snapshot.version,
      status: "pending",
      issuedAt: Timestamp.fromDate(now),
      snapshot: built.snapshot,
      contentHash: built.contentHash,
      templateId: valid.templateId,
      templateVersionId: versionId,
      createdBy: input.actorUid,
      replacesId: valid.replacesId ?? "",
      replacedBy: "",
    });
    if (replaceRef)
      tx.update(replaceRef, {
        status: "replaced",
        replacedBy: letterRef.id,
        updatedAt: FieldValue.serverTimestamp(),
      });
    return {
      number,
      memberName: memberData.name,
      memberEmail: memberData.email,
      wasReplacement: Boolean(replaceRef),
    };
  });
  await recordCentralActivity({
    uid: input.actorUid,
    platform: "gdg",
    website: new URL(clientEnv.siteUrl).hostname,
    type: result.wasReplacement
      ? "OFFER_LETTER_REPLACED"
      : "OFFER_LETTER_ISSUED",
    description: result.wasReplacement
      ? `Replaced offer letter ${result.number}.`
      : `Issued offer letter ${result.number}.`,
    targetType: "offer_letter",
    targetId: letterRef.id,
    success: true,
  }).catch(() => undefined);
  const notify = offerLetterNotificationTemplate(
    result.memberName,
    result.number,
    `${clientEnv.siteUrl.replace(/\/$/, "")}/team/offer-letter`,
    result.wasReplacement,
  );
  await sendMail({
    to: result.memberEmail,
    subject: result.wasReplacement
      ? "Your replacement GDG offer letter is ready"
      : "Your GDG offer letter is ready",
    ...notify,
  }).catch(() => undefined);
  return { id: letterRef.id, number: result.number };
}

export async function getMemberOfferLetters(uid: string) {
  const snapshot = await getAdminFirestore()
    .collection(offerLetters)
    .where("memberUid", "==", uid)
    .limit(200)
    .get();
  return snapshot.docs
    .map((doc) => offerLetterFromDoc(doc.id, doc.data()))
    .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));
}

export async function getAdminOfferLetters() {
  const snapshot = await getAdminFirestore()
    .collection(offerLetters)
    .orderBy("issuedAt", "desc")
    .limit(500)
    .get();
  return snapshot.docs.map((doc) => offerLetterFromDoc(doc.id, doc.data()));
}

function validateLegalSections(sectionsInput: unknown): DocumentSection[] {
  if (
    !Array.isArray(sectionsInput) ||
    sectionsInput.length < 1 ||
    sectionsInput.length > 24
  )
    throw new Error("Add between 1 and 24 policy sections.");
  return sectionsInput.map((section, index) => {
    if (!section || typeof section !== "object")
      throw new Error("Policy section is invalid.");
    const record = section as Record<string, unknown>;
    const title = text(record.title, 120, `Section ${index + 1} title`);
    const bodyInput = text(record.body, 12000, `Section ${index + 1} text`);
    const body = sanitizeLegalHtml(bodyInput);
    if (!title || !legalHtmlText(body))
      throw new Error("Every policy section needs a title and content.");
    return { title, body };
  });
}

export async function saveLegalDocumentDraft(input: {
  type: LegalDocumentType;
  title: string;
  effectiveDate: string;
  required: boolean;
  sections: unknown;
  actorUid: string;
}) {
  if (input.type !== "privacy-policy" && input.type !== "terms-and-conditions")
    throw new Error("Choose a supported legal document.");
  const title = text(input.title, 160, "Document title");
  if (
    !title ||
    (input.effectiveDate !== "" && !isValidIsoDate(input.effectiveDate))
  )
    throw new Error(
      "Enter a title and valid effective date, or leave it blank for a draft.",
    );
  const sections = validateLegalSections(input.sections);
  const db = getAdminFirestore();
  const docRef = db.collection(legalDocuments).doc(input.type);
  const versionRef = db.collection(legalVersions).doc();
  const result = await db.runTransaction(async (tx) => {
    const current = await tx.get(docRef);
    const currentData = current.data();
    if (
      !current.exists ||
      (!String(currentData?.draftVersionId ?? "") &&
        !String(currentData?.publishedVersionId ?? ""))
    )
      throw new Error(
        "This policy is not initialized. Existing privacy and terms policies can be updated, but new policies cannot be created here.",
      );
    const version = Math.max(1, Number(current.data()?.nextVersion ?? 1));
    tx.create(versionRef, {
      documentId: input.type,
      version,
      title,
      effectiveDate: input.effectiveDate,
      sections,
      contentHash: hashDocumentContent({
        title,
        effectiveDate: input.effectiveDate,
        sections,
      }),
      createdBy: input.actorUid,
      createdAt: FieldValue.serverTimestamp(),
    });
    tx.set(
      docRef,
      {
        title,
        required: input.required,
        active: current.data()?.active !== false,
        publishedVersionId: String(current.data()?.publishedVersionId ?? ""),
        draftVersionId: versionRef.id,
        nextVersion: version + 1,
        createdAt: current.data()?.createdAt ?? FieldValue.serverTimestamp(),
        createdBy: current.data()?.createdBy ?? input.actorUid,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    return { version, wasCreated: !current.exists };
  });
  return { id: input.type, versionId: versionRef.id, ...result };
}

export async function publishLegalDocument(input: {
  type: LegalDocumentType;
  versionId: string;
  required: boolean;
  actorUid: string;
}) {
  if (input.type !== "privacy-policy" && input.type !== "terms-and-conditions")
    throw new Error("Choose a supported legal document.");
  const db = getAdminFirestore();
  const docRef = db.collection(legalDocuments).doc(input.type);
  const result = await db.runTransaction(async (tx) => {
    const docSnap = await tx.get(docRef);
    if (!docSnap.exists || docSnap.data()?.draftVersionId !== input.versionId)
      throw new Error("Save the current draft before publishing.");
    const versionSnap = await tx.get(
      db.collection(legalVersions).doc(input.versionId),
    );
    const version = versionSnap.data();
    if (!versionSnap.exists || version?.documentId !== input.type)
      throw new Error("The policy version was not found.");
    const sections = validateLegalSections(version.sections);
    if (!isValidIsoDate(String(version.effectiveDate ?? "")))
      throw new Error(
        "Set a valid effective date before publishing this policy.",
      );
    const placeholder = sections.some((section) =>
      /\[\s*draft\b|replace with approved|\btodo\b/i.test(section.body),
    );
    if (placeholder)
      throw new Error(
        "Replace draft placeholders with reviewed, approved policy text before publishing.",
      );
    tx.update(docRef, {
      publishedVersionId: input.versionId,
      draftVersionId: "",
      required: input.required,
      active: true as const,
      publishedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return {
      title: String(version.title ?? "Policy"),
      version: Number(version.version ?? 1),
    };
  });
  return result;
}

export async function notifyMembersOfPublishedDocument(
  type: LegalDocumentType,
  title: string,
  versionId: string,
) {
  const db = getAdminFirestore();
  const [users, acceptances] = await Promise.all([
    db.collection(gdgPaths.users()).limit(1000).get(),
    db
      .collection(documentAcceptances)
      .where("documentId", "==", type)
      .where("versionId", "==", versionId)
      .get(),
  ]);
  const accepted = new Set(
    acceptances.docs.map((doc) => String(doc.data().uid ?? "")),
  );
  const members = users.docs.filter((doc) => {
    const profile = doc.data();
    return (
      !accepted.has(doc.id) &&
      profile.status !== "suspended" &&
      typeof profile.email === "string" &&
      profile.email.includes("@")
    );
  });
  const url = `${clientEnv.siteUrl.replace(/\/$/, "")}${legalDocumentPath(type)}`;
  const results = await Promise.allSettled(
    members.map((doc) => {
      const profile = doc.data();
      const email = String(profile.email);
      const message = buildPolicyNotification(
        String(profile.displayName ?? "Member"),
        title,
        url,
      );
      return sendMail({
        to: email,
        subject: `A required GDG document was updated: ${title}`,
        ...message,
      });
    }),
  );
  return {
    attempted: members.length,
    sent: results.filter((result) => result.status === "fulfilled").length,
    failed: results.filter((result) => result.status === "rejected").length,
  };
}

export async function archiveLegalDocument(type: LegalDocumentType) {
  if (type !== "privacy-policy" && type !== "terms-and-conditions")
    throw new Error("Unsupported legal document.");
  await getAdminFirestore().collection(legalDocuments).doc(type).update({
    active: false,
    required: false,
    archivedAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
}

export async function getLegalDocumentAdminData() {
  const db = getAdminFirestore();
  const [snapshot, historySnapshot] = await Promise.all([
    db.collection(legalDocuments).get(),
    db.collection(legalVersions).get(),
  ]);
  return Promise.all(
    snapshot.docs.map(async (doc) => {
      const data = doc.data();
      const draftId = String(data.draftVersionId ?? "");
      const publishedId = String(data.publishedVersionId ?? "");
      const [draftSnap, publishedSnap] = await Promise.all([
        draftId
          ? db.collection(legalVersions).doc(draftId).get()
          : Promise.resolve(null),
        publishedId
          ? db.collection(legalVersions).doc(publishedId).get()
          : Promise.resolve(null),
      ]);
      const history = historySnapshot.docs
        .filter((item) => item.data().documentId === doc.id)
        .sort(
          (a, b) =>
            Number(b.data().version ?? 1) - Number(a.data().version ?? 1),
        )
        .slice(0, 50);
      const getVersion = (snap: FirebaseFirestore.DocumentSnapshot | null) =>
        snap?.exists
          ? {
              id: snap.id,
              version: Number(snap.data()?.version ?? 1),
              title: String(snap.data()?.title ?? data.title ?? "Policy"),
              effectiveDate: String(snap.data()?.effectiveDate ?? ""),
              createdAt: dateIso(snap.data()?.createdAt),
              sections: Array.isArray(snap.data()?.sections)
                ? (snap.data()?.sections as DocumentSection[])
                : [],
              contentHash: String(snap.data()?.contentHash ?? ""),
            }
          : null;
      return {
        id: doc.id as LegalDocumentType,
        title: String(data.title ?? doc.id),
        required: data.required === true,
        active: data.active !== false,
        draft: getVersion(draftSnap),
        published: getVersion(publishedSnap),
        history: history.map((item) => ({
          id: item.id,
          version: Number(item.data().version ?? 1),
          title: String(item.data().title ?? "Policy"),
          effectiveDate: String(item.data().effectiveDate ?? ""),
          createdAt: dateIso(item.data().createdAt),
          contentHash: String(item.data().contentHash ?? ""),
          sections: Array.isArray(item.data().sections)
            ? (item.data().sections as DocumentSection[])
            : [],
        })),
      };
    }),
  );
}

export async function getCurrentLegalDocuments(): Promise<
  PublishedLegalDocument[]
> {
  const db = getAdminFirestore();
  const snapshot = await db.collection(legalDocuments).get();
  const results = await Promise.all(
    snapshot.docs.map(async (doc) => {
      const data = doc.data();
      const versionId = String(data.publishedVersionId ?? "");
      if (!versionId || data.active === false) return null;
      const version = await db.collection(legalVersions).doc(versionId).get();
      if (!version.exists) return null;
      const v = version.data() ?? {};
      return {
        id: doc.id as LegalDocumentType,
        title: String(v.title ?? data.title ?? doc.id),
        required: data.required === true,
        active: true as boolean,
        publishedVersionId: versionId,
        version: Number(v.version ?? 1),
        effectiveDate: String(v.effectiveDate ?? ""),
        sections: Array.isArray(v.sections)
          ? (v.sections as DocumentSection[])
          : [],
        contentHash: String(v.contentHash ?? ""),
      } satisfies PublishedLegalDocument;
    }),
  );
  return results.filter(
    (item): item is PublishedLegalDocument => item !== null,
  );
}

export type PendingMemberDocument = {
  type: "legal" | "offer-letter";
  id: string;
  versionId: string;
  version?: number;
  title: string;
  effectiveDate?: string;
  offerLetterNumber?: string;
};

export async function getPendingMemberDocuments(
  uid: string,
  db = getAdminFirestore(),
  includeLegal = true,
): Promise<PendingMemberDocument[]> {
  const [legal, letters] = await Promise.all([
    includeLegal ? getCurrentLegalDocuments() : Promise.resolve([]),
    db.collection(offerLetters).where("memberUid", "==", uid).limit(200).get(),
  ]);
  const pending: PendingMemberDocument[] = [];
  for (const document of legal) {
    if (!document.required) continue;
    const acceptanceId = documentAcceptanceId(
      uid,
      "legal",
      document.id,
      document.publishedVersionId,
    );
    const acceptance = await db
      .collection(documentAcceptances)
      .doc(acceptanceId)
      .get();
    if (!acceptance.exists)
      pending.push({
        type: "legal",
        id: document.id,
        versionId: document.publishedVersionId,
        version: document.version,
        title: document.title,
        effectiveDate: document.effectiveDate,
      });
  }
  for (const letter of letters.docs) {
    const data = letter.data();
    if (data.status !== "pending") continue;
    const acceptanceId = documentAcceptanceId(
      uid,
      "offer-letter",
      letter.id,
      String(data.version ?? 1),
    );
    const acceptance = await db
      .collection(offerAcceptances)
      .doc(acceptanceId)
      .get();
    if (!acceptance.exists)
      pending.push({
        type: "offer-letter",
        id: letter.id,
        versionId: String(data.version ?? 1),
        version: Number(data.version ?? 1),
        title: String(data.snapshot?.letterTitle ?? "Offer letter"),
        offerLetterNumber: String(data.offerLetterNumber ?? ""),
      });
  }
  return pending;
}

export async function acceptLegalDocument(input: {
  uid: string;
  email: string;
  documentId: LegalDocumentType;
  versionId: string;
  contentHash: string;
  consent: boolean;
  correlationId: string;
}) {
  if (!input.consent) throw new Error("Explicit consent is required.");
  const db = getAdminFirestore();
  const legalRef = db.collection(legalDocuments).doc(input.documentId);
  const acceptanceId = documentAcceptanceId(
    input.uid,
    "legal",
    input.documentId,
    input.versionId,
  );
  const acceptanceRef = db.collection(documentAcceptances).doc(acceptanceId);
  const versionRef = db.collection(legalVersions).doc(input.versionId);
  const created = await db.runTransaction(async (tx) => {
    const [legalSnap, versionSnap, existing] = await Promise.all([
      tx.get(legalRef),
      tx.get(versionRef),
      tx.get(acceptanceRef),
    ]);
    if (existing.exists) return false;
    if (
      !legalSnap.exists ||
      !versionSnap.exists ||
      legalSnap.data()?.active === false ||
      legalSnap.data()?.publishedVersionId !== input.versionId ||
      versionSnap.data()?.documentId !== input.documentId ||
      versionSnap.data()?.contentHash !== input.contentHash
    )
      throw new Error(
        "This policy version is no longer current. Reload the document and review the latest version.",
      );
    tx.create(acceptanceRef, {
      type: "legal",
      documentId: input.documentId,
      versionId: input.versionId,
      contentHash: input.contentHash,
      uid: input.uid,
      email: input.email,
      consentStatementVersion: DOCUMENT_ACCEPTANCE_STATEMENT_VERSION,
      acceptanceMethod: "explicit-web-consent-v1",
      correlationId: input.correlationId,
      acceptedAt: FieldValue.serverTimestamp(),
    });
    return true;
  });
  await recordCentralActivity({
    uid: input.uid,
    memberEmail: input.email,
    platform: "gdg",
    website: new URL(clientEnv.siteUrl).hostname,
    type: "DOCUMENT_ACCEPTED",
    description: `Accepted ${input.documentId} version.`,
    targetType: "legal_document",
    targetId: `${input.documentId}:${input.versionId}`,
    correlationId: input.correlationId,
    success: true,
  }).catch(() => undefined);
  return { created };
}

export async function acceptOfferLetter(input: {
  uid: string;
  email: string;
  offerLetterId: string;
  versionId: string;
  contentHash: string;
  consent: boolean;
  correlationId: string;
}) {
  if (!input.consent) throw new Error("Explicit offer acceptance is required.");
  const authUser = await getAuth().getUser(input.uid);
  if (
    !authUser.emailVerified ||
    authUser.email?.toLowerCase() !== input.email.toLowerCase()
  )
    throw new Error(
      "A verified matching email is required to accept this offer.",
    );
  const db = getAdminFirestore();
  const letterRef = db.collection(offerLetters).doc(input.offerLetterId);
  const letterSnap = await letterRef.get();
  if (!letterSnap.exists || letterSnap.data()?.memberUid !== input.uid)
    throw new Error("Offer letter not found.");
  const letterData = letterSnap.data() ?? {};
  const version = String(letterData.version ?? 1);
  if (version !== input.versionId)
    throw new Error(
      "This offer letter version has changed. Reload the document before accepting.",
    );
  const acceptanceId = documentAcceptanceId(
    input.uid,
    "offer-letter",
    letterSnap.id,
    version,
  );
  const acceptanceRef = db.collection(offerAcceptances).doc(acceptanceId);
  const result = await db.runTransaction(async (tx) => {
    const [letter, existing] = await Promise.all([
      tx.get(letterRef),
      tx.get(acceptanceRef),
    ]);
    if (existing.exists)
      return {
        created: false,
        acceptedAt: dateIso(existing.data()?.acceptedAt),
      };
    const data = letter.data();
    if (
      !letter.exists ||
      data?.memberUid !== input.uid ||
      data.status !== "pending" ||
      data.contentHash !== input.contentHash
    )
      throw new Error(
        "This offer letter is unavailable or has changed. Reload it before accepting.",
      );
    const snapshot = data.snapshot as OfferLetterSnapshot;
    if (snapshot.member.email.toLowerCase() !== input.email.toLowerCase())
      throw new Error("Verified email does not match the issued offer letter.");
    tx.create(acceptanceRef, {
      offerLetterId: letter.id,
      memberId: data.memberId,
      uid: input.uid,
      email: input.email.toLowerCase(),
      offerLetterNumber: data.offerLetterNumber,
      version: Number(data.version ?? 1),
      contentHash: data.contentHash,
      acceptedAt: FieldValue.serverTimestamp(),
      acceptanceMethod: "explicit-web-consent-v1",
      consentStatementVersion: OFFER_ACCEPTANCE_STATEMENT_VERSION,
      correlationId: input.correlationId,
    });
    tx.update(letterRef, {
      status: "accepted",
      acceptedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return { created: true, acceptedAt: new Date().toISOString() };
  });
  if (result.created) {
    await recordCentralActivity({
      uid: input.uid,
      memberEmail: input.email,
      platform: "gdg",
      website: new URL(clientEnv.siteUrl).hostname,
      type: "OFFER_LETTER_ACCEPTED",
      description: `Accepted offer letter ${letterData.offerLetterNumber}.`,
      targetType: "offer_letter",
      targetId: input.offerLetterId,
      correlationId: input.correlationId,
      success: true,
    }).catch(() => undefined);
    const mail = offerLetterNotificationTemplate(
      String(letterData.snapshot?.member?.name ?? "Member"),
      String(letterData.offerLetterNumber ?? ""),
      `${clientEnv.siteUrl.replace(/\/$/, "")}/team/offer-letter`,
      false,
      true,
    );
    await sendMail({
      to: input.email,
      subject: "GDG offer acceptance received",
      ...mail,
    }).catch(() => undefined);
  }
  return result;
}

export async function getDocumentTrackingData(cursor?: string) {
  const db = getAdminFirestore();
  let userQuery = db
    .collection(gdgPaths.users())
    .orderBy(FieldPath.documentId());
  if (cursor) {
    const cursorDoc = await db.collection(gdgPaths.users()).doc(cursor).get();
    if (cursorDoc.exists) userQuery = userQuery.startAfter(cursorDoc);
  }
  const [letters, userPage, legal] = await Promise.all([
    db.collection(offerLetters).orderBy("issuedAt", "desc").limit(500).get(),
    userQuery.limit(51).get(),
    getCurrentLegalDocuments(),
  ]);
  const hasNextPage = userPage.docs.length > 50;
  const users = userPage.docs.slice(0, 50);
  const userIds = users.map((user) => user.id);
  const chunks = Array.from(
    { length: Math.ceil(userIds.length / 30) },
    (_unused, index) => userIds.slice(index * 30, index * 30 + 30),
  );
  const [
    legalAcceptancePages,
    offerAcceptancePages,
    teamPages,
    memberLetterPages,
  ] = await Promise.all([
    Promise.all(
      chunks.map((ids) =>
        ids.length
          ? db.collection(documentAcceptances).where("uid", "in", ids).get()
          : Promise.resolve(null),
      ),
    ),
    Promise.all(
      chunks.map((ids) =>
        ids.length
          ? db.collection(offerAcceptances).where("uid", "in", ids).get()
          : Promise.resolve(null),
      ),
    ),
    Promise.all(
      chunks.map((ids) =>
        ids.length
          ? db.collection(`${root}/teamMembers`).where("uid", "in", ids).get()
          : Promise.resolve(null),
      ),
    ),
    Promise.all(
      chunks.map((ids) =>
        ids.length
          ? db.collection(offerLetters).where("memberUid", "in", ids).get()
          : Promise.resolve(null),
      ),
    ),
  ]);
  const legalAcceptanceDocs = legalAcceptancePages.flatMap(
    (page) => page?.docs ?? [],
  );
  const offerAcceptanceDocs = offerAcceptancePages.flatMap(
    (page) => page?.docs ?? [],
  );
  const teamDocs = teamPages.flatMap((page) => page?.docs ?? []);
  const pageLetterRows = memberLetterPages
    .flatMap((page) => page?.docs ?? [])
    .map((doc) => offerLetterFromDoc(doc.id, doc.data()));
  const nextCursor = hasNextPage ? (users.at(-1)?.id ?? "") : "";
  const legalAcceptanceKeys = new Set(legalAcceptanceDocs.map((doc) => doc.id));
  const offerAcceptanceKeys = new Set(offerAcceptanceDocs.map((doc) => doc.id));
  const teamByUid = new Map(
    teamDocs.map((doc) => [String(doc.data().uid ?? ""), doc.data()]),
  );
  const letterRows = letters.docs.map((doc) =>
    offerLetterFromDoc(doc.id, doc.data()),
  );
  const tracking = users.map((doc) => {
    const profile = doc.data();
    const teamMember = teamByUid.get(doc.id);
    const legalStatus = (type: LegalDocumentType) => {
      const current = legal.find(
        (item) => item.id === type && item.required && item.active,
      );
      if (!current) return "not-required";
      return legalAcceptanceKeys.has(
        documentAcceptanceId(doc.id, "legal", type, current.publishedVersionId),
      )
        ? "accepted"
        : "pending";
    };
    const memberLetters = pageLetterRows.filter(
      (letter) =>
        letter.memberUid === doc.id &&
        letter.status !== "replaced" &&
        letter.status !== "revoked",
    );
    const offerPending = memberLetters.some(
      (letter) =>
        letter.status === "pending" &&
        !offerAcceptanceKeys.has(
          documentAcceptanceId(
            doc.id,
            "offer-letter",
            letter.id,
            String(letter.version),
          ),
        ),
    );
    const offerAccepted = memberLetters.some(
      (letter) => letter.status === "accepted",
    );
    const privacy = legalStatus("privacy-policy");
    const terms = legalStatus("terms-and-conditions");
    const complete =
      privacy !== "pending" && terms !== "pending" && !offerPending;
    const acceptanceDates = [
      ...legalAcceptanceDocs
        .filter((item) => item.data().uid === doc.id)
        .map((item) => dateIso(item.data().acceptedAt)),
      ...offerAcceptanceDocs
        .filter((item) => item.data().uid === doc.id)
        .map((item) => dateIso(item.data().acceptedAt)),
    ]
      .filter(Boolean)
      .sort()
      .reverse();
    return {
      uid: doc.id,
      name: String(profile.displayName ?? teamMember?.name ?? "Member"),
      email: String(profile.email ?? ""),
      role: String(profile.role ?? "member"),
      title: String(teamMember?.titleRole ?? ""),
      privacy,
      terms,
      offer: offerPending
        ? "pending"
        : offerAccepted
          ? "accepted"
          : "not-issued",
      lastAcceptedAt: acceptanceDates[0] ?? "",
      complete,
    };
  });
  const published = legal.map((item) => ({
    id: item.id,
    title: item.title,
    version: item.version,
    required: item.required,
    active: item.active,
  }));
  return {
    totals: {
      issued: letterRows.length,
      pendingOffers: letterRows.filter((item) => item.status === "pending")
        .length,
      acceptedOffers: letterRows.filter((item) => item.status === "accepted")
        .length,
      pendingPrivacy: tracking.filter((item) => item.privacy === "pending")
        .length,
      pendingTerms: tracking.filter((item) => item.terms === "pending").length,
      pendingOfferAcceptances: tracking.filter(
        (item) => item.offer === "pending",
      ).length,
      completeMembers: tracking.filter((item) => item.complete).length,
    },
    published,
    letters: letterRows,
    tracking,
    nextCursor,
  };
}

export async function getCurrentDocumentStatus(uid: string) {
  return getPendingMemberDocuments(uid);
}

export function makeDocumentCorrelationId() {
  return randomUUID();
}

export async function getDocumentAcceptance(
  uid: string,
  type: "legal" | "offer-letter",
  documentId: string,
  versionId: string,
) {
  const path = type === "legal" ? documentAcceptances : offerAcceptances;
  return getAdminFirestore()
    .collection(path)
    .doc(documentAcceptanceId(uid, type, documentId, versionId))
    .get();
}

export function legalDocumentPath(type: LegalDocumentType) {
  return type === "privacy-policy"
    ? "/team/privacy-policy"
    : "/team/terms-and-conditions";
}

export function buildPolicyNotification(
  name: string,
  documentTitle: string,
  url: string,
) {
  return documentPublishedTemplate(name, documentTitle, url);
}
