"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import OfferLetterDocument from "@/components/OfferLetterDocument";
import type {
  IssuedOfferLetter,
  OfferLetterSnapshot,
  OfferLetterTemplateSummary,
  OfferTemplateContent,
} from "@/lib/team-documents";
import {
  archiveOfferTemplateAction,
  issueOfferLetterAction,
  previewOfferLetterAction,
  publishOfferTemplateAction,
  saveOfferTemplateAction,
} from "../actions";

export type OfferLetterCandidate = {
  memberId: string;
  uid: string;
  name: string;
  email: string;
  title: string;
  department: string;
};

const blankContent: OfferTemplateContent = {
  letterTitle: "Offer letter",
  introduction: "Dear {{memberName}},",
  body: "We are pleased to offer you the position of {{memberTitle}} with {{organizationName}}.",
  responsibilities:
    "{{memberRole}} responsibilities: please review the responsibilities agreed with the chapter.",
  terms:
    "Please review the responsibilities and conditions in this letter before accepting.",
  closing: "We look forward to working with you.",
  signatoryName: "Chapter Lead",
  signatoryDesignation: "Authorized signatory",
  organizationName: "GDG on Campus DBUU",
  logoUrl: "",
  signatureUrl: "",
};
const initialIssue = () => ({
  memberId: "",
  templateId: "",
  startDate: new Date().toISOString().slice(0, 10),
  endDate: "",
  offeredTitle: "",
  department: "",
  responsibilities: "",
  additionalConditions: "",
  signatoryName: "",
  signatoryDesignation: "",
});

export default function OfferLetterManager({
  initialTemplates,
  candidates,
  initialLetters,
}: {
  initialTemplates: OfferLetterTemplateSummary[];
  candidates: OfferLetterCandidate[];
  initialLetters: IssuedOfferLetter[];
}) {
  const router = useRouter();
  const [templates, setTemplates] = useState(initialTemplates);
  const [letters, setLetters] = useState(initialLetters);
  const [templateId, setTemplateId] = useState("");
  const [templateName, setTemplateName] = useState("");
  const [templateDescription, setTemplateDescription] = useState("");
  const [content, setContent] = useState<OfferTemplateContent>(blankContent);
  const [issue, setIssue] = useState(initialIssue);
  const [replacementId, setReplacementId] = useState("");
  const [preview, setPreview] = useState<OfferLetterSnapshot | null>(null);
  const [adminPreview, setAdminPreview] = useState<OfferLetterSnapshot | null>(
    null,
  );
  const [letterSearch, setLetterSearch] = useState("");
  const [letterFilter, setLetterFilter] = useState("all");
  const [letterPage, setLetterPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const selectedTemplate = templates.find(
    (template) => template.id === issue.templateId,
  );
  const selectedMember = candidates.find(
    (member) => member.memberId === issue.memberId,
  );
  const sortedLetters = useMemo(() => letters, [letters]);
  useEffect(() => setTemplates(initialTemplates), [initialTemplates]);
  useEffect(() => setLetters(initialLetters), [initialLetters]);
  const filteredLetters = sortedLetters.filter((letter) => {
    const matchesText =
      `${letter.memberName} ${letter.memberEmail} ${letter.offerLetterNumber}`
        .toLowerCase()
        .includes(letterSearch.toLowerCase());
    return (
      matchesText && (letterFilter === "all" || letter.status === letterFilter)
    );
  });
  const pageLetters = filteredLetters.slice(
    (letterPage - 1) * 10,
    letterPage * 10,
  );

  function editTemplate(template: OfferLetterTemplateSummary) {
    setTemplateId(template.id);
    setTemplateName(template.name);
    setTemplateDescription(template.description);
    setContent(template.draftContent ?? template.activeContent ?? blankContent);
    setMessage("");
  }
  function resetTemplate() {
    setTemplateId("");
    setTemplateName("");
    setTemplateDescription("");
    setContent(blankContent);
    setMessage("");
  }
  function changeContent(field: keyof OfferTemplateContent, value: string) {
    setContent((current) => ({ ...current, [field]: value }));
  }
  async function saveTemplate() {
    setBusy(true);
    setMessage("");
    try {
      const saved = await saveOfferTemplateAction({
        ...(templateId ? { id: templateId } : {}),
        name: templateName,
        description: templateDescription,
        content,
      });
      setMessage(
        `Draft version ${saved.version} saved. Published versions remain unchanged.`,
      );
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Template could not be saved.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function publishTemplate(template: OfferLetterTemplateSummary) {
    if (
      !template.draftVersionId ||
      !window.confirm(`Publish the current draft of ${template.name}?`)
    )
      return;
    setBusy(true);
    setMessage("");
    try {
      await publishOfferTemplateAction(template.id, template.draftVersionId);
      setMessage(`${template.name} is now active.`);
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Template could not be published.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function archiveTemplate(template: OfferLetterTemplateSummary) {
    if (
      !window.confirm(
        `Archive ${template.name}? Issued letters will remain unchanged.`,
      )
    )
      return;
    setBusy(true);
    try {
      await archiveOfferTemplateAction(template.id);
      setMessage("Template archived.");
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Template could not be archived.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function previewLetter() {
    setBusy(true);
    setMessage("");
    try {
      const result = await previewOfferLetterAction(issue);
      setPreview(result);
      setMessage(
        "Preview generated from current Firestore member data and active template version.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Preview could not be generated.",
      );
      setPreview(null);
    } finally {
      setBusy(false);
    }
  }
  async function issueLetter() {
    if (!preview) {
      setMessage("Preview the offer letter before issuing it.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const result = await issueOfferLetterAction({
        ...issue,
        expectedTemplateVersionId: preview.template.versionId,
        ...(replacementId ? { replacesId: replacementId } : {}),
      });
      setLetters((current) => [
        ...current.map((letter) =>
          letter.id === replacementId
            ? { ...letter, status: "replaced" as const, replacedBy: result.id }
            : letter,
        ),
        {
          id: result.id,
          memberId: issue.memberId,
          memberUid: selectedMember?.uid ?? "",
          memberName: selectedMember?.name ?? "Member",
          memberEmail: selectedMember?.email ?? "",
          offerLetterNumber: result.number,
          version: replacementId
            ? (letters.find((letter) => letter.id === replacementId)?.version ??
                1) + 1
            : 1,
          status: "pending",
          issuedAt: new Date().toISOString(),
          startDate: issue.startDate,
          endDate: issue.endDate,
          contentHash: "",
          snapshot: preview,
          templateId: issue.templateId,
          templateVersionId: preview.template.versionId,
          replacesId: replacementId,
          replacedBy: "",
          acceptedAt: "",
        },
      ]);
      setReplacementId("");
      setPreview(null);
      setMessage(
        `Issued ${result.number}. A notification was sent when mail delivery is configured.`,
      );
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Offer letter could not be issued.",
      );
    } finally {
      setBusy(false);
    }
  }
  function chooseReplacement(letter: IssuedOfferLetter) {
    setReplacementId(letter.id);
    setIssue((current) => ({
      ...current,
      memberId: letter.memberId,
      templateId: letter.templateId,
      offeredTitle: letter.snapshot.member.title,
      department: letter.snapshot.member.department,
      responsibilities: letter.snapshot.responsibilities,
      additionalConditions: letter.snapshot.terms,
      startDate: letter.snapshot.startDate,
      endDate: letter.snapshot.endDate,
      signatoryName: letter.snapshot.signatoryName,
      signatoryDesignation: letter.snapshot.signatoryDesignation,
    }));
    setPreview(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="space-y-8">
      <section className="space-y-4 rounded-2xl border border-line bg-card p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-ink">
              Offer letter templates
            </h2>
            <p className="mt-1 text-sm text-mute">
              Published versions are immutable. Editing an active template
              creates a new draft version.
            </p>
          </div>
          <button
            type="button"
            onClick={resetTemplate}
            className="rounded-full border border-line px-4 py-2 text-sm font-semibold"
          >
            New template
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium">
            Template name
            <input
              value={templateName}
              maxLength={120}
              onChange={(event) => setTemplateName(event.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3"
            />
          </label>
          <label className="text-sm font-medium">
            Description
            <input
              value={templateDescription}
              maxLength={500}
              onChange={(event) => setTemplateDescription(event.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3"
            />
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {(
            [
              ["letterTitle", "Letter title"],
              ["introduction", "Introduction"],
              ["body", "Main body"],
              ["responsibilities", "Responsibilities"],
              ["terms", "Terms and conditions"],
              ["closing", "Closing statement"],
              ["signatoryName", "Authorized signatory"],
              ["signatoryDesignation", "Signatory designation"],
              ["organizationName", "Organization name"],
              ["logoUrl", "Optional logo ImageKit URL"],
              ["signatureUrl", "Optional signature ImageKit URL"],
            ] as const
          ).map(([field, label]) => (
            <label key={field} className="text-sm font-medium">
              {label}
              {field === "body" ||
              field === "responsibilities" ||
              field === "terms" ||
              field === "introduction" ||
              field === "closing" ? (
                <textarea
                  value={content[field]}
                  onChange={(event) => changeContent(field, event.target.value)}
                  rows={field === "body" ? 5 : 3}
                  className="mt-1 block w-full rounded-xl border border-line bg-paper px-3 py-2 font-normal"
                />
              ) : (
                <input
                  value={content[field]}
                  onChange={(event) => changeContent(field, event.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3 font-normal"
                />
              )}
            </label>
          ))}
        </div>
        <p className="text-xs leading-5 text-mute">
          Available placeholders: memberName, memberEmail, memberId, memberRole,
          memberTitle, memberDepartment, organizationName, issueDate, startDate,
          endDate, offerLetterNumber. Template content is plain text; HTML and
          scripts are not interpreted.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void saveTemplate()}
            className="rounded-full bg-gblue px-5 py-2.5 text-sm font-semibold text-on-blue disabled:opacity-60"
          >
            Save draft version
          </button>
          {templateId && (
            <span className="self-center text-xs text-mute">
              Editing {templateId}
            </span>
          )}
        </div>
        <div className="border-t border-line pt-4">
          <h3 className="font-semibold">Template preview</h3>
          <article className="mt-3 space-y-2 rounded-xl bg-wash p-4 text-sm leading-6">
            <p className="font-semibold">{content.organizationName}</p>
            <p className="text-lg font-semibold">{content.letterTitle}</p>
            {[
              content.introduction,
              content.body,
              content.responsibilities,
              content.terms,
              content.closing,
            ]
              .filter(Boolean)
              .map((value, index) => (
                <p key={index} className="whitespace-pre-wrap">
                  {value}
                </p>
              ))}
            <p className="pt-2 font-semibold">{content.signatoryName}</p>
            <p>{content.signatoryDesignation}</p>
          </article>
        </div>
        <div className="space-y-2 border-t border-line pt-4">
          {templates.map((template) => (
            <div
              key={template.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-3"
            >
              <div>
                <p className="font-semibold">{template.name}</p>
                <p className="text-xs capitalize text-mute">
                  {template.status} · active v
                  {template.activeContent ? "published" : "—"}
                  {template.draftVersionId ? " · draft available" : ""}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => editTemplate(template)}
                  className="rounded-full border border-line px-3 py-1.5 text-sm"
                >
                  Edit / preview
                </button>
                {template.draftVersionId && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void publishTemplate(template)}
                    className="rounded-full border border-line px-3 py-1.5 text-sm"
                  >
                    Publish draft
                  </button>
                )}
                {template.status !== "archived" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void archiveTemplate(template)}
                    className="rounded-full border border-line px-3 py-1.5 text-sm text-gred"
                  >
                    Archive
                  </button>
                )}
              </div>
            </div>
          ))}
          {templates.length === 0 && (
            <p className="text-sm text-mute">
              No templates yet. Save and publish a reviewed draft before issuing
              a letter.
            </p>
          )}
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-line bg-card p-5 sm:p-7">
        <div>
          <h2 className="text-xl font-semibold text-ink">
            Generate and issue an offer letter
          </h2>
          <p className="mt-1 text-sm text-mute">
            Only linked members with a verified matching Firebase email are
            available. Member role and account details are loaded again on the
            server.
          </p>
        </div>
        {replacementId && (
          <p role="status" className="rounded-xl bg-wash p-3 text-sm">
            Replacing letter {replacementId}. The original and its acceptance
            record will remain in history.
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium">
            Existing member
            <select
              value={issue.memberId}
              onChange={(event) => {
                const member = candidates.find(
                  (item) => item.memberId === event.target.value,
                );
                setIssue((current) => ({
                  ...current,
                  memberId: event.target.value,
                  offeredTitle: member?.title ?? "",
                  department: member?.department ?? "",
                }));
                setPreview(null);
              }}
              className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3"
            >
              <option value="">Select member</option>
              {candidates.map((member) => (
                <option key={member.memberId} value={member.memberId}>
                  {member.name} · {member.email}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Active template
            <select
              value={issue.templateId}
              onChange={(event) => {
                setIssue((current) => ({
                  ...current,
                  templateId: event.target.value,
                }));
                setPreview(null);
              }}
              className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3"
            >
              <option value="">Select template</option>
              {templates
                .filter(
                  (item) => item.status === "active" && item.activeVersionId,
                )
                .map((template) => (
                  <option key={template.id} value={template.id}>
                    {template.name}
                  </option>
                ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Position/title
            <input
              value={issue.offeredTitle}
              onChange={(event) => {
                setIssue((current) => ({
                  ...current,
                  offeredTitle: event.target.value,
                }));
                setPreview(null);
              }}
              maxLength={120}
              className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3"
            />
          </label>
          <label className="text-sm font-medium">
            Department
            <input
              value={issue.department}
              onChange={(event) => {
                setIssue((current) => ({
                  ...current,
                  department: event.target.value,
                }));
                setPreview(null);
              }}
              maxLength={120}
              className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3"
            />
          </label>
          <label className="text-sm font-medium">
            Start date
            <input
              type="date"
              value={issue.startDate}
              onChange={(event) => {
                setIssue((current) => ({
                  ...current,
                  startDate: event.target.value,
                }));
                setPreview(null);
              }}
              className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3"
            />
          </label>
          <label className="text-sm font-medium">
            End date (optional)
            <input
              type="date"
              value={issue.endDate}
              onChange={(event) => {
                setIssue((current) => ({
                  ...current,
                  endDate: event.target.value,
                }));
                setPreview(null);
              }}
              className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3"
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Offer-specific responsibilities
            <textarea
              value={issue.responsibilities}
              onChange={(event) => {
                setIssue((current) => ({
                  ...current,
                  responsibilities: event.target.value,
                }));
                setPreview(null);
              }}
              rows={3}
              maxLength={8000}
              className="mt-1 block w-full rounded-xl border border-line bg-paper px-3 py-2"
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Additional conditions
            <textarea
              value={issue.additionalConditions}
              onChange={(event) => {
                setIssue((current) => ({
                  ...current,
                  additionalConditions: event.target.value,
                }));
                setPreview(null);
              }}
              rows={3}
              maxLength={8000}
              className="mt-1 block w-full rounded-xl border border-line bg-paper px-3 py-2"
            />
          </label>
          <label className="text-sm font-medium">
            Authorized signatory
            <input
              value={issue.signatoryName}
              onChange={(event) => {
                setIssue((current) => ({
                  ...current,
                  signatoryName: event.target.value,
                }));
                setPreview(null);
              }}
              maxLength={120}
              className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3"
            />
          </label>
          <label className="text-sm font-medium">
            Signatory designation
            <input
              value={issue.signatoryDesignation}
              onChange={(event) => {
                setIssue((current) => ({
                  ...current,
                  signatoryDesignation: event.target.value,
                }));
                setPreview(null);
              }}
              maxLength={120}
              className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3"
            />
          </label>
        </div>
        {selectedMember && selectedTemplate && (
          <p className="text-xs text-mute">
            Preview member: {selectedMember.name} ({selectedMember.email}) ·
            template: {selectedTemplate.name}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy || !issue.memberId || !issue.templateId}
            onClick={() => void previewLetter()}
            className="rounded-full border border-line px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
          >
            Preview generated letter
          </button>
          <button
            type="button"
            disabled={busy || !preview}
            onClick={() => void issueLetter()}
            className="rounded-full bg-gblue px-5 py-2.5 text-sm font-semibold text-on-blue disabled:opacity-60"
          >
            {replacementId ? "Issue replacement" : "Issue offer letter"}
          </button>
          {replacementId && (
            <button
              type="button"
              onClick={() => {
                setReplacementId("");
                setIssue(initialIssue());
                setPreview(null);
              }}
              className="rounded-full border border-line px-5 py-2.5 text-sm"
            >
              Cancel replacement
            </button>
          )}
        </div>
        {preview && (
          <OfferLetterDocument
            snapshot={preview}
            status="preview"
            acceptedAt=""
            showDownload={false}
          />
        )}
      </section>

      <section className="space-y-4 rounded-2xl border border-line bg-card p-5 sm:p-7">
        <h2 className="text-xl font-semibold text-ink">Issued offer letters</h2>
        <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
          <label className="text-sm font-medium">
            Search member or letter
            <input
              value={letterSearch}
              onChange={(event) => {
                setLetterSearch(event.target.value);
                setLetterPage(1);
              }}
              className="mt-1 h-10 w-full rounded-xl border border-line bg-paper px-3"
            />
          </label>
          <label className="text-sm font-medium">
            Status
            <select
              value={letterFilter}
              onChange={(event) => {
                setLetterFilter(event.target.value);
                setLetterPage(1);
              }}
              className="mt-1 h-10 w-full rounded-xl border border-line bg-paper px-3"
            >
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="accepted">Accepted</option>
              <option value="replaced">Replaced</option>
              <option value="revoked">Revoked</option>
            </select>
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="text-xs uppercase text-mute">
              <tr>
                <th className="py-3">Member / letter</th>
                <th>Status</th>
                <th>Issued</th>
                <th>Acceptance</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {pageLetters.map((letter) => (
                <tr key={letter.id}>
                  <td className="py-3">
                    <p className="font-semibold">{letter.memberName}</p>
                    <p className="text-xs text-mute">
                      {letter.memberEmail} · {letter.offerLetterNumber}
                    </p>
                  </td>
                  <td className="capitalize">{letter.status}</td>
                  <td>{letter.issuedAt.slice(0, 10)}</td>
                  <td>
                    {letter.acceptedAt
                      ? new Date(letter.acceptedAt).toLocaleDateString(
                          "en-IN",
                          { timeZone: "UTC" },
                        )
                      : "Pending"}
                  </td>
                  <td className="space-x-2">
                    <button
                      type="button"
                      onClick={() => setAdminPreview(letter.snapshot)}
                      className="rounded-full border border-line px-3 py-1.5"
                    >
                      View / download
                    </button>
                    {letter.status !== "replaced" &&
                      letter.status !== "revoked" && (
                        <button
                          type="button"
                          onClick={() => chooseReplacement(letter)}
                          className="rounded-full border border-line px-3 py-1.5"
                        >
                          Replace
                        </button>
                      )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredLetters.length === 0 && (
            <p className="py-8 text-center text-sm text-mute">
              No offer letters match this search.
            </p>
          )}
        </div>
        {filteredLetters.length > 10 && (
          <div className="flex items-center justify-between text-sm">
            <button
              type="button"
              disabled={letterPage <= 1}
              onClick={() => setLetterPage((page) => page - 1)}
              className="rounded-full border border-line px-4 py-2 disabled:opacity-50"
            >
              Previous
            </button>
            <span>
              Page {letterPage} of {Math.ceil(filteredLetters.length / 10)}
            </span>
            <button
              type="button"
              disabled={letterPage >= Math.ceil(filteredLetters.length / 10)}
              onClick={() => setLetterPage((page) => page + 1)}
              className="rounded-full border border-line px-4 py-2 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        )}
      </section>
      {adminPreview && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-ink">
              Issued document preview
            </h2>
            <button
              type="button"
              onClick={() => setAdminPreview(null)}
              className="rounded-full border border-line px-4 py-2 text-sm"
            >
              Close preview
            </button>
          </div>
          <OfferLetterDocument
            snapshot={adminPreview}
            status="issued"
            acceptedAt=""
          />
        </section>
      )}
      {message && (
        <p
          role="status"
          className="rounded-xl border border-line bg-card p-4 text-sm text-ink"
        >
          {message}
        </p>
      )}
    </div>
  );
}
