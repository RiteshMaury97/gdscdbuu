import assert from "node:assert/strict";
import test from "node:test";
import {
  documentAcceptanceId,
  hashDocumentContent,
  isValidIsoDate,
  requiredDocumentIsAccepted,
  shouldRestrictMemberForDocuments,
  validateOfferTemplateContent,
  type OfferTemplateContent,
} from "../src/lib/team-documents.ts";

const content: OfferTemplateContent = {
  letterTitle: "Offer for {{memberName}}",
  introduction: "Hello {{memberName}}",
  body: "Role: {{memberTitle}}",
  responsibilities: "{{memberRole}}",
  terms: "Start {{startDate}}; number {{offerLetterNumber}}",
  closing: "{{organizationName}}",
  signatoryName: "Lead",
  signatoryDesignation: "Chapter Lead",
  organizationName: "GDG on Campus DBUU",
  logoUrl: "",
  signatureUrl: "",
};

test("accepts known offer placeholders and rejects unknown or incomplete ones", () => {
  assert.equal(
    validateOfferTemplateContent(content).letterTitle,
    content.letterTitle,
  );
  assert.throws(
    () =>
      validateOfferTemplateContent({ ...content, body: "{{memberSecret}}" }),
    /Unknown offer letter placeholder/,
  );
  assert.throws(
    () => validateOfferTemplateContent({ ...content, body: "{{memberName" }),
    /incomplete placeholder/,
  );
});

test("rejects unsafe or unapproved offer letter image URLs", () => {
  assert.throws(
    () =>
      validateOfferTemplateContent({
        ...content,
        logoUrl: "javascript:alert(1)",
      }),
    /approved ImageKit/,
  );
  assert.throws(
    () =>
      validateOfferTemplateContent({
        ...content,
        signatureUrl: "https://ik.imagekit.io/id/gdg-dbuu/events/photo.png",
      }),
    /approved ImageKit/,
  );
  assert.doesNotThrow(() =>
    validateOfferTemplateContent({
      ...content,
      logoUrl:
        "https://ik.imagekit.io/account/gdg-dbuu/certificate-assets/logo.png",
    }),
  );
});

test("uses stable hashes and unique acceptance keys for document versions", () => {
  assert.equal(
    hashDocumentContent({ title: "Privacy", version: 2 }),
    hashDocumentContent({ title: "Privacy", version: 2 }),
  );
  assert.notEqual(
    hashDocumentContent({ title: "Privacy", version: 2 }),
    hashDocumentContent({ title: "Privacy", version: 3 }),
  );
  assert.notEqual(
    documentAcceptanceId("uid", "legal", "privacy-policy", "v1"),
    documentAcceptanceId("uid", "legal", "privacy-policy", "v2"),
  );
  assert.notEqual(
    documentAcceptanceId("uid", "legal", "a__b", "v1"),
    documentAcceptanceId("uid", "legal", "a", "b__v1"),
  );
});

test("validates real ISO dates and optional dates", () => {
  assert.equal(isValidIsoDate("2026-12-27"), true);
  assert.equal(isValidIsoDate("2026-02-30"), false);
  assert.equal(isValidIsoDate("", true), true);
  assert.equal(isValidIsoDate("27-12-2026"), false);
});

test("requires reacceptance when a required document version changes", () => {
  assert.equal(
    requiredDocumentIsAccepted({
      required: true,
      currentVersionId: "v2",
      acceptedVersionId: "v1",
    }),
    false,
  );
  assert.equal(
    requiredDocumentIsAccepted({
      required: true,
      currentVersionId: "v2",
      acceptedVersionId: "v2",
    }),
    true,
  );
  assert.equal(
    requiredDocumentIsAccepted({ required: false, currentVersionId: "v2" }),
    true,
  );
});

test("only pending-consent members are gated away from protected member routes", () => {
  const base = {
    superadmin: false,
    profileIncomplete: false,
    hasPendingConsent: true,
  };
  assert.equal(
    shouldRestrictMemberForDocuments({ ...base, pathname: "/dashboard" }),
    true,
  );
  assert.equal(
    shouldRestrictMemberForDocuments({
      ...base,
      pathname: "/team/privacy-policy",
    }),
    false,
  );
  assert.equal(
    shouldRestrictMemberForDocuments({ ...base, pathname: "/team/documents" }),
    false,
  );
  assert.equal(
    shouldRestrictMemberForDocuments({
      ...base,
      superadmin: true,
      pathname: "/dashboard",
    }),
    false,
  );
  assert.equal(
    shouldRestrictMemberForDocuments({
      ...base,
      profileIncomplete: true,
      pathname: "/dashboard",
    }),
    false,
  );
  assert.equal(
    shouldRestrictMemberForDocuments({
      ...base,
      hasPendingConsent: false,
      pathname: "/dashboard",
    }),
    false,
  );
});
