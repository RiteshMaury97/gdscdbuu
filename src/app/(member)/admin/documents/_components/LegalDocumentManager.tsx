"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { DocumentSection, LegalDocumentType } from "@/lib/team-documents";
import {
  archiveLegalAction,
  publishLegalAction,
  saveLegalDraftAction,
} from "../../offer-letters/actions";

type Version = {
  id: string;
  version: number;
  title: string;
  effectiveDate: string;
  sections: DocumentSection[];
  contentHash: string;
};
type Document = {
  id: LegalDocumentType;
  title: string;
  required: boolean;
  active: boolean;
  draft: Version | null;
  published: Version | null;
  history: Version[];
};
type Tracking = {
  uid: string;
  name: string;
  email: string;
  role: string;
  title: string;
  privacy: string;
  terms: string;
  offer: string;
  lastAcceptedAt: string;
  complete: boolean;
};
const kinds: { id: LegalDocumentType; title: string }[] = [
  { id: "privacy-policy", title: "Privacy policy" },
  { id: "terms-and-conditions", title: "Terms and conditions" },
];

export default function LegalDocumentManager({
  initialDocuments,
  tracking,
}: {
  initialDocuments: Document[];
  tracking: Tracking[];
}) {
  const router = useRouter();
  const [documents, setDocuments] = useState(initialDocuments);
  const [selected, setSelected] = useState<LegalDocumentType>("privacy-policy");
  const [title, setTitle] = useState("Privacy policy");
  const [effectiveDate, setEffectiveDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [required, setRequired] = useState(true);
  const [sections, setSections] = useState<DocumentSection[]>([
    {
      title: "Purpose and scope",
      body: "[DRAFT — replace with reviewed, approved text before publishing.]",
    },
  ]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => setDocuments(initialDocuments), [initialDocuments]);
  const filteredTracking = tracking.filter((member) =>
    `${member.name} ${member.email} ${member.role} ${member.title}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const pageTracking = filteredTracking.slice((page - 1) * 20, page * 20);
  const current = documents.find((doc) => doc.id === selected);
  function edit(doc: Document) {
    const version = doc.draft ?? doc.published;
    setSelected(doc.id);
    setTitle(version?.title ?? doc.title);
    setEffectiveDate(
      version?.effectiveDate || new Date().toISOString().slice(0, 10),
    );
    setRequired(doc.required);
    setSections(
      version?.sections.length
        ? version.sections
        : [{ title: "Purpose and scope", body: "" }],
    );
    setMessage("");
  }
  function editSection(
    index: number,
    field: keyof DocumentSection,
    value: string,
  ) {
    setSections((items) =>
      items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      ),
    );
  }
  async function save() {
    setBusy(true);
    setMessage("");
    try {
      const result = await saveLegalDraftAction({
        type: selected,
        title,
        effectiveDate,
        required,
        sections,
      });
      setMessage(`Draft version ${result.version} saved. It is not published.`);
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Draft could not be saved.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function publish(doc: Document) {
    if (
      !doc.draft ||
      !window.confirm(
        `Publish reviewed version ${doc.draft.version} of ${doc.title}?`,
      )
    )
      return;
    setBusy(true);
    setMessage("");
    try {
      await publishLegalAction({
        type: doc.id,
        versionId: doc.draft.id,
        required: doc.required,
      });
      setMessage(`${doc.title} version ${doc.draft.version} was published.`);
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Document could not be published.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function archive(doc: Document) {
    if (
      !window.confirm(
        `Archive ${doc.title}? Members will no longer be gated by it.`,
      )
    )
      return;
    setBusy(true);
    try {
      await archiveLegalAction(doc.id);
      setMessage(`${doc.title} is archived.`);
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Document could not be archived.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-7">
      <section className="space-y-5 rounded-2xl border border-line bg-card p-5 sm:p-7">
        <div>
          <h2 className="text-xl font-semibold text-ink">Policy documents</h2>
          <p className="mt-1 text-sm leading-6 text-mute">
            Published content is versioned and immutable. Publishing a required
            revision asks members to accept the new version before accessing the
            rest of the member area.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {kinds.map((kind) => {
            const doc = documents.find((item) => item.id === kind.id);
            return (
              <article
                key={kind.id}
                className="rounded-xl border border-line p-4"
              >
                <p className="font-semibold text-ink">
                  {doc?.title ?? kind.title}
                </p>
                <p className="mt-1 text-sm text-mute">
                  {doc?.active && doc.published
                    ? `Published version ${doc.published.version} · effective ${doc.published.effectiveDate}`
                    : "No published version"}
                  {doc?.draft ? ` · draft v${doc.draft.version}` : ""}
                </p>
                <p className="mt-1 text-xs text-mute">
                  {doc?.required
                    ? "Required member acceptance"
                    : "Optional / archived"}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      doc
                        ? edit(doc)
                        : (setSelected(kind.id),
                          setTitle(kind.title),
                          setSections([
                            {
                              title: "Purpose and scope",
                              body: "[DRAFT — replace with reviewed, approved text before publishing.]",
                            },
                          ]))
                    }
                    className="rounded-full border border-line px-3 py-1.5 text-sm"
                  >
                    Edit draft
                  </button>
                  {doc?.draft && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void publish(doc)}
                      className="rounded-full bg-gblue px-3 py-1.5 text-sm font-semibold text-on-blue disabled:opacity-60"
                    >
                      Publish draft
                    </button>
                  )}
                  {doc?.active && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void archive(doc)}
                      className="rounded-full border border-line px-3 py-1.5 text-sm text-gred"
                    >
                      Archive
                    </button>
                  )}
                </div>
                {doc?.history.length ? (
                  <details className="mt-4 border-t border-line pt-3">
                    <summary className="cursor-pointer text-sm font-medium">
                      Previous versions ({doc.history.length})
                    </summary>
                    <div className="mt-3 space-y-3">
                      {doc.history.map((version) => (
                        <details
                          key={version.id}
                          className="rounded-lg bg-wash p-3"
                        >
                          <summary className="cursor-pointer text-sm">
                            Version {version.version} · effective{" "}
                            {version.effectiveDate}
                          </summary>
                          <div className="mt-3 space-y-3">
                            {version.sections.map((section, index) => (
                              <section key={`${version.id}-${index}`}>
                                <h4 className="text-sm font-semibold">
                                  {section.title}
                                </h4>
                                <p className="whitespace-pre-wrap text-xs leading-5 text-mute">
                                  {section.body}
                                </p>
                              </section>
                            ))}
                          </div>
                        </details>
                      ))}
                    </div>
                  </details>
                ) : null}
              </article>
            );
          })}
        </div>
        <div className="space-y-4 border-t border-line pt-5">
          <h3 className="text-lg font-semibold text-ink">
            {current?.draft
              ? `Edit ${current.title} draft`
              : `Create ${title} draft`}
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium">
              Document
              <select
                value={selected}
                onChange={(event) => {
                  const kind = event.target.value as LegalDocumentType;
                  setSelected(kind);
                  const doc = documents.find((item) => item.id === kind);
                  if (doc) edit(doc);
                  else
                    setTitle(
                      kinds.find((item) => item.id === kind)?.title ?? "Policy",
                    );
                }}
                className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3"
              >
                {kinds.map((kind) => (
                  <option key={kind.id} value={kind.id}>
                    {kind.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium">
              Effective date
              <input
                type="date"
                value={effectiveDate}
                onChange={(event) => setEffectiveDate(event.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3"
              />
            </label>
            <label className="text-sm font-medium sm:col-span-2">
              Published title
              <input
                value={title}
                maxLength={160}
                onChange={(event) => setTitle(event.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3"
              />
            </label>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={required}
              onChange={(event) => setRequired(event.target.checked)}
              className="size-4 accent-gblue"
            />
            Require members to accept this document
          </label>
          <div className="space-y-4">
            {sections.map((section, index) => (
              <fieldset
                key={index}
                className="grid gap-3 rounded-xl border border-line p-4"
              >
                <legend className="px-1 text-sm font-semibold">
                  Section {index + 1}
                </legend>
                <label className="text-sm font-medium">
                  Heading
                  <input
                    value={section.title}
                    maxLength={120}
                    onChange={(event) =>
                      editSection(index, "title", event.target.value)
                    }
                    className="mt-1 h-10 w-full rounded-lg border border-line bg-paper px-3"
                  />
                </label>
                <label className="text-sm font-medium">
                  Policy text
                  <textarea
                    value={section.body}
                    maxLength={12000}
                    rows={6}
                    onChange={(event) =>
                      editSection(index, "body", event.target.value)
                    }
                    className="mt-1 block w-full rounded-lg border border-line bg-paper px-3 py-2 font-normal"
                  />
                </label>
                {sections.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSections((items) =>
                        items.filter((_item, itemIndex) => itemIndex !== index),
                      )
                    }
                    className="justify-self-start text-sm text-gred"
                  >
                    Remove section
                  </button>
                )}
              </fieldset>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                setSections((items) => [...items, { title: "", body: "" }])
              }
              className="rounded-full border border-line px-4 py-2 text-sm"
            >
              Add section
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void save()}
              className="rounded-full bg-gblue px-5 py-2 text-sm font-semibold text-on-blue disabled:opacity-60"
            >
              Save immutable draft version
            </button>
          </div>
          <p className="text-xs leading-5 text-mute">
            Publishing requires the draft to be reviewed and complete. The
            system blocks common draft markers but does not provide legal advice
            or determine whether text is legally sufficient.
          </p>
        </div>
      </section>
      <section className="space-y-4 rounded-2xl border border-line bg-card p-5 sm:p-7">
        <div>
          <h2 className="text-xl font-semibold text-ink">
            Member consent tracking
          </h2>
          <p className="mt-1 text-sm text-mute">
            Shows current required policy versions and offer acceptance status.
          </p>
        </div>
        <label className="block max-w-xl text-sm font-medium">
          Search members
          <input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            className="mt-1 h-10 w-full rounded-xl border border-line bg-paper px-3"
          />
        </label>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="text-xs uppercase text-mute">
              <tr>
                <th className="py-3">Member</th>
                <th>Privacy</th>
                <th>Terms</th>
                <th>Offer</th>
                <th>Last acceptance</th>
                <th>Access</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {pageTracking.map((member) => (
                <tr key={member.uid}>
                  <td className="py-3">
                    <p className="font-semibold">{member.name}</p>
                    <p className="text-xs text-mute">{member.email}</p>
                  </td>
                  <td className="capitalize">{member.privacy}</td>
                  <td className="capitalize">{member.terms}</td>
                  <td className="capitalize">{member.offer}</td>
                  <td>
                    {member.lastAcceptedAt
                      ? new Date(member.lastAcceptedAt).toLocaleDateString(
                          "en-IN",
                          { timeZone: "UTC" },
                        )
                      : "—"}
                  </td>
                  <td>{member.complete ? "Complete" : "Required"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {pageTracking.length === 0 && (
            <p className="py-8 text-center text-sm text-mute">
              No members match this search.
            </p>
          )}
        </div>
        {filteredTracking.length > 20 && (
          <div className="flex items-center justify-between text-sm">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((value) => value - 1)}
              className="rounded-full border border-line px-4 py-2 disabled:opacity-50"
            >
              Previous
            </button>
            <span>
              Page {page} of {Math.ceil(filteredTracking.length / 20)}
            </span>
            <button
              type="button"
              disabled={page >= Math.ceil(filteredTracking.length / 20)}
              onClick={() => setPage((value) => value + 1)}
              className="rounded-full border border-line px-4 py-2 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        )}
      </section>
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
