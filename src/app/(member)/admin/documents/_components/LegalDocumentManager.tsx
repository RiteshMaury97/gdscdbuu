"use client";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { legalHtmlText, sanitizeLegalHtml } from "@/lib/legal-document-html";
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
  createdAt: string;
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

function displayDate(value: string) {
  if (!value) return "Not set";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      });
}

function RichEditor({
  value,
  label,
  sectionIndex,
  register,
  onChange,
  onFocus,
}: {
  value: string;
  label: string;
  sectionIndex: number;
  register: (index: number, element: HTMLDivElement | null) => void;
  onChange: (value: string) => void;
  onFocus: (element: HTMLDivElement) => void;
}) {
  const initialValue = useRef(sanitizeLegalHtml(value));
  const editorRef = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={(element) => {
        editorRef.current = element;
        register(sectionIndex, element);
      }}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-label={label}
      aria-multiline="true"
      data-section-index={sectionIndex}
      onFocus={(event) => onFocus(event.currentTarget)}
      onInput={(event) => onChange(event.currentTarget.innerHTML)}
      className="legal-editor min-h-48 rounded-xl border border-line bg-paper px-4 py-3 text-sm leading-7 text-ink focus-visible:outline-2 focus-visible:outline-gblue"
      dangerouslySetInnerHTML={{ __html: initialValue.current }}
    />
  );
}

function EditorToolbar({
  run,
  link,
  close,
}: {
  run: (command: string, value?: string) => void;
  link: () => void;
  close: () => void;
}) {
  const button = (
    label: string,
    command: string,
    content: ReactNode = label,
  ) => (
    <button
      key={command}
      type="button"
      title={label}
      aria-label={label}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => run(command)}
      className="min-h-10 rounded-lg border border-line bg-card px-3 text-sm hover:bg-wash"
    >
      {content}
    </button>
  );
  return (
    <div
      role="toolbar"
      aria-label="Text formatting"
      className="fixed inset-x-2 bottom-2 z-50 mx-auto flex max-h-[42vh] max-w-6xl flex-wrap items-center gap-2 overflow-y-auto rounded-2xl border border-line bg-card p-3 shadow-xl sm:inset-x-5 sm:bottom-4"
    >
      <label className="sr-only" htmlFor="legal-block-style">
        Heading and quote style
      </label>
      <select
        id="legal-block-style"
        defaultValue=""
        onChange={(event) => {
          if (event.target.value) run("formatBlock", event.target.value);
          event.currentTarget.value = "";
        }}
        className="h-10 rounded-lg border border-line bg-paper px-2 text-sm"
      >
        <option value="">Style</option>
        <option value="p">Paragraph</option>
        <option value="h3">Heading</option>
        <option value="h4">Subheading</option>
        <option value="blockquote">Quote</option>
      </select>
      <label className="sr-only" htmlFor="legal-font-size">
        Text size
      </label>
      <select
        id="legal-font-size"
        defaultValue=""
        onChange={(event) => {
          if (event.target.value) run("fontSize", event.target.value);
          event.currentTarget.value = "";
        }}
        className="h-10 rounded-lg border border-line bg-paper px-2 text-sm"
      >
        <option value="">Text size</option>
        <option value="2">Small</option>
        <option value="3">Normal</option>
        <option value="4">Large</option>
        <option value="5">Extra large</option>
      </select>
      {button("Bold", "bold", <strong>B</strong>)}
      {button("Italic", "italic", <em>I</em>)}
      {button("Underline", "underline", <u>U</u>)}
      {button("Strikethrough", "strikeThrough", <s>S</s>)}
      {button("Bullet list", "insertUnorderedList", "• List")}
      {button("Numbered list", "insertOrderedList", "1. List")}
      {button("Indent", "indent")}
      {button("Outdent", "outdent")}
      {button("Align left", "justifyLeft", "Left")}
      {button("Align center", "justifyCenter", "Center")}
      {button("Align right", "justifyRight", "Right")}
      {button("Justify", "justifyFull")}
      {button("Superscript", "superscript", "x²")}
      {button("Subscript", "subscript", "x₂")}
      {button("Insert divider", "insertHorizontalRule", "Divider")}
      <label className="flex h-10 items-center gap-2 rounded-lg border border-line px-2 text-xs">
        Text colour
        <input
          aria-label="Text colour"
          type="color"
          defaultValue="#202124"
          onChange={(event) => run("foreColor", event.target.value)}
          className="size-6 cursor-pointer border-0 bg-transparent p-0"
        />
      </label>
      <label className="flex h-10 items-center gap-2 rounded-lg border border-line px-2 text-xs">
        Highlight
        <input
          aria-label="Highlight colour"
          type="color"
          defaultValue="#fff2a8"
          onChange={(event) => run("hiliteColor", event.target.value)}
          className="size-6 cursor-pointer border-0 bg-transparent p-0"
        />
      </label>
      <button
        type="button"
        onMouseDown={(event) => event.preventDefault()}
        onClick={link}
        className="min-h-10 rounded-lg border border-line bg-card px-3 text-sm hover:bg-wash"
      >
        Link
      </button>
      {button("Remove link", "unlink")}
      {button("Clear formatting", "removeFormat", "Clear")}
      {button("Undo", "undo")}
      {button("Redo", "redo")}
      <button
        type="button"
        onMouseDown={(event) => event.preventDefault()}
        onClick={close}
        className="min-h-10 rounded-full bg-ink px-4 text-sm font-semibold text-paper"
      >
        Close
      </button>
    </div>
  );
}

export default function LegalDocumentManager({
  initialDocuments,
  tracking,
}: {
  initialDocuments: Document[];
  tracking: Tracking[];
}) {
  const router = useRouter();
  const initialDocument =
    initialDocuments.find((doc) => doc.id === "privacy-policy") ??
    initialDocuments[0];
  const initialVersion = initialDocument?.draft ?? initialDocument?.published;
  const [documents, setDocuments] = useState(initialDocuments);
  const [workspaceTab, setWorkspaceTab] = useState<"editor" | "versions">(
    "versions",
  );
  const [selected, setSelected] = useState<LegalDocumentType>(
    initialDocument?.id ?? "privacy-policy",
  );
  const [title, setTitle] = useState(
    initialVersion?.title ?? initialDocument?.title ?? "Privacy policy",
  );
  const [effectiveDate, setEffectiveDate] = useState(
    initialVersion?.effectiveDate ?? "",
  );
  const [required, setRequired] = useState(initialDocument?.required ?? true);
  const [sections, setSections] = useState<DocumentSection[]>(initialVersion?.sections ?? []);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [toolbarOpen, setToolbarOpen] = useState(false);
  const activeEditor = useRef<HTMLDivElement | null>(null);
  const editorElements = useRef<Record<number, HTMLDivElement | null>>({});
  const savedRange = useRef<Range | null>(null);
  useEffect(() => setDocuments(initialDocuments), [initialDocuments]);
  useEffect(() => {
    if (!toolbarOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setToolbarOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toolbarOpen]);
  useEffect(() => {
    const rememberSelection = () => {
      const selection = window.getSelection();
      if (
        selection?.rangeCount &&
        activeEditor.current?.contains(selection.anchorNode)
      )
        savedRange.current = selection.getRangeAt(0).cloneRange();
    };
    document.addEventListener("selectionchange", rememberSelection);
    return () =>
      document.removeEventListener("selectionchange", rememberSelection);
  }, []);

  const filteredTracking = tracking.filter((member) =>
    `${member.name} ${member.email} ${member.role} ${member.title}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const pageTracking = filteredTracking.slice((page - 1) * 20, page * 20);
  const current = documents.find((doc) => doc.id === selected);
  const savedVersion = current?.draft ?? current?.published;
  const plainSections = sections.map((section) => ({
    title: section.title.trim(),
    body: legalHtmlText(section.body),
  }));
  const checklist = [
    [
      "Title and effective date are set",
      Boolean(title.trim() && effectiveDate),
    ],
    [
      "Every section has a heading and text",
      sections.length > 0 &&
        sections.every((section, index) =>
          Boolean(plainSections[index].title && plainSections[index].body),
        ),
    ],
    [
      "No draft markers or placeholders remain",
      !sections.some((section) =>
        /\[(?:draft|placeholder)[^\]]*\]|replace with approved|\btodo\b/i.test(
          legalHtmlText(section.body),
        ),
      ),
    ],
    [
      "Current changes are saved as a draft",
      Boolean(
        current?.draft &&
        JSON.stringify([
          title,
          effectiveDate,
          required,
          sections.map((section) => ({
            title: section.title.trim(),
            body: sanitizeLegalHtml(section.body),
          })),
        ]) ===
          JSON.stringify([
            current.draft.title,
            current.draft.effectiveDate,
            current.required,
            current.draft.sections,
          ]),
      ),
    ],
  ] as const;

  function edit(doc: Document) {
    const version = doc.draft ?? doc.published;
    setSelected(doc.id);
    setTitle(version?.title ?? doc.title);
    setEffectiveDate(
      version ? version.effectiveDate : new Date().toISOString().slice(0, 10),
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
  function focusEditor(element: HTMLDivElement) {
    activeEditor.current = element;
    setToolbarOpen(true);
  }
  function registerEditor(index: number, element: HTMLDivElement | null) {
    editorElements.current[index] = element;
  }
  function restoreSelection() {
    const editor = activeEditor.current;
    if (!editor) return false;
    editor.focus();
    const selection = window.getSelection();
    if (
      selection &&
      savedRange.current &&
      editor.contains(savedRange.current.commonAncestorContainer)
    ) {
      selection.removeAllRanges();
      selection.addRange(savedRange.current);
    }
    return true;
  }
  function runCommand(command: string, value?: string) {
    if (!restoreSelection()) return;
    document.execCommand("styleWithCSS", false, "true");
    document.execCommand(command, false, value);
    if (activeEditor.current) {
      const index = Number(activeEditor.current.dataset.sectionIndex);
      editSection(index, "body", activeEditor.current.innerHTML);
    }
  }
  function addLink() {
    const href = window.prompt(
      "Enter a full web address, email, or phone link",
    );
    if (!href || !restoreSelection()) return;
    if (!/^(https?:\/\/|mailto:|tel:)/i.test(href.trim())) {
      setMessage("Links must start with https://, http://, mailto:, or tel:.");
      return;
    }
    runCommand("createLink", href.trim());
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
    if (!doc.draft || checklist.some(([, ready]) => !ready)) return;
    if (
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
      <section className="rounded-2xl border border-line bg-card p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-ink">
              {workspaceTab === "editor" ? "Policy editor" : "Version control"}
            </h2>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-mute">
              {workspaceTab === "editor"
                ? "Edit the existing policy, add or remove sections, and update its effective date."
                : "Save revisions, review their dates, and publish the current draft when it is ready."}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {kinds.map((kind) => {
              const doc = documents.find((item) => item.id === kind.id);
              const initialized = Boolean(doc?.draft || doc?.published);
              return (
                <button
                  key={kind.id}
                  type="button"
                  aria-pressed={selected === kind.id}
                  disabled={!initialized || !doc}
                  onClick={() => doc && initialized && edit(doc)}
                  className={`min-w-[220px] flex-1 rounded-2xl border px-4 py-3 text-left text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50 ${selected === kind.id ? "border-gblue bg-gblue text-on-blue" : "border-line bg-paper text-ink"}`}
                >
                  <span className="block">{doc?.title ?? kind.title}</span>
                  <span
                    className={`mt-1 block text-xs font-normal ${selected === kind.id ? "opacity-85" : "text-mute"}`}
                  >
                    {doc?.published
                      ? `Published version ${doc.published.version}`
                      : "Not published"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          className="mt-5 inline-flex rounded-full border border-line bg-wash p-1"
          role="tablist"
          aria-label="Legal document workspace"
        >
          <button
            type="button"
            role="tab"
            aria-selected={workspaceTab === "versions"}
            onClick={() => setWorkspaceTab("versions")}
            className={`rounded-full px-4 py-2 text-sm font-medium ${workspaceTab === "versions" ? "bg-gblue text-on-blue" : "text-mute hover:text-ink"}`}
          >
            Version control
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={workspaceTab === "editor"}
            onClick={() => setWorkspaceTab("editor")}
            className={`rounded-full px-4 py-2 text-sm font-medium ${workspaceTab === "editor" ? "bg-gblue text-on-blue" : "text-mute hover:text-ink"}`}
          >
            Policy editor
          </button>
        </div>

        {workspaceTab === "editor" && (
          <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(19rem,24rem)]">
          <div className="min-w-0 space-y-4">
            <div className="grid gap-3 rounded-2xl border border-line bg-wash p-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-ink">
                Policy title
                <input
                  value={title}
                  maxLength={160}
                  readOnly
                  className="mt-1 h-11 w-full rounded-xl border border-line bg-wash px-3 text-mute"
                />
              </label>
              <label className="text-sm font-medium text-ink">
                Effective date
                <input
                  type="date"
                  value={effectiveDate}
                  onChange={(event) => setEffectiveDate(event.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3"
                />
              </label>
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <input
                  type="checkbox"
                  checked={required}
                  onChange={(event) => setRequired(event.target.checked)}
                  className="size-4 accent-gblue"
                />
                Require members to accept this document
              </label>
            </div>

            {sections.map((section, index) => (
              <fieldset
                key={`${selected}-${current?.draft?.id ?? "new"}-${index}-${sections.length}`}
                className="min-w-0 space-y-3 rounded-2xl border border-line bg-card p-4 sm:p-5"
              >
                <legend className="px-2 text-sm font-semibold text-ink">
                  Section {index + 1}
                </legend>
                <label className="block text-sm font-medium text-ink">
                  Section heading
                  <input
                    value={section.title}
                    maxLength={120}
                    onChange={(event) =>
                      editSection(index, "title", event.target.value)
                    }
                    className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3"
                  />
                </label>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-ink">
                    Policy text
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const editor = editorElements.current[index];
                      if (editor) {
                        activeEditor.current = editor;
                        editor.focus();
                        setToolbarOpen(true);
                      }
                    }}
                    className="rounded-full border border-line px-3 py-1.5 text-xs font-medium hover:bg-wash"
                  >
                    Open formatting tools
                  </button>
                </div>
                <RichEditor
                  key={`${selected}-${current?.draft?.id ?? "new"}-${index}-${sections.length}`}
                  value={section.body}
                  sectionIndex={index}
                  register={registerEditor}
                  label={`Policy section ${index + 1} text`}
                  onFocus={focusEditor}
                  onChange={(value) => editSection(index, "body", value)}
                />
                {sections.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSections((items) =>
                        items.filter((_item, itemIndex) => itemIndex !== index),
                      )
                    }
                    className="rounded-full border border-line px-3 py-1.5 text-sm text-gred"
                  >
                    Remove section
                  </button>
                )}
              </fieldset>
            ))}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!current?.draft && !current?.published}
                onClick={() =>
                  setSections((items) => [...items, { title: "", body: "" }])
                }
                className="rounded-full border border-line px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50"
              >
                Add section
              </button>
            </div>
          </div>

          <aside className="space-y-4 xl:sticky xl:top-4 xl:max-h-[calc(100vh-2rem)] xl:overflow-y-auto xl:pb-2">
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-5">
              <h3 className="text-lg font-semibold text-ink">Member preview</h3>
              <p className="mt-1 text-xs text-mute">
                Preview of the saved policy version.
              </p>
              <article className="legal-document-content mt-3 max-h-[42vh] overflow-y-auto rounded-xl border border-line bg-paper p-4 text-sm leading-6 text-ink">
                <h2>{savedVersion?.title ?? title ?? "Untitled policy"}</h2>
                <p className="text-xs text-mute">
                  Effective {savedVersion?.effectiveDate || "Date not set"}
                </p>
                {(savedVersion?.sections ?? []).map((section, index) => (
                  <section key={index} className="mt-4">
                    <h3>{section.title || `Section ${index + 1}`}</h3>
                    <div
                      dangerouslySetInnerHTML={{
                        __html: sanitizeLegalHtml(section.body),
                      }}
                    />
                  </section>
                ))}
              </article>
            </section>
          </aside>
          </div>
        )}

        {workspaceTab === "versions" && (
          <div className="mt-5 grid items-start gap-4 xl:grid-cols-[minmax(17rem,19rem)_minmax(0,1fr)]">
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-5">
              <h3 className="text-lg font-semibold text-ink">Revision actions</h3>
              <ul className="mt-4 space-y-2" aria-label="Publish checklist">
                {checklist.map(([label, ready]) => (
                  <li key={label} className="flex gap-2 text-sm leading-5">
                    <span
                      aria-hidden="true"
                      className={`mt-1 size-2 shrink-0 rounded-full ${ready ? "bg-ggreen" : "bg-gred"}`}
                    />
                    <span className={ready ? "text-ink" : "text-mute"}>{label}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-5 grid gap-2">
                <button
                  type="button"
                  disabled={busy || (!current?.draft && !current?.published)}
                  onClick={() => void save()}
                  className="w-full rounded-full border border-line bg-paper px-4 py-2.5 text-sm font-semibold text-ink disabled:opacity-60"
                >
                  Save draft version
                </button>
                <button
                  type="button"
                  disabled={
                    busy ||
                    !current?.draft ||
                    checklist.some(([, ready]) => !ready)
                  }
                  onClick={() => current && void publish(current)}
                  className="w-full rounded-full bg-gblue px-4 py-2.5 text-sm font-semibold text-on-blue disabled:opacity-50"
                >
                  {current?.draft
                    ? `Publish version ${current.draft.version}`
                    : "Save a draft to publish"}
                </button>
                {current?.active && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void archive(current)}
                    className="w-full rounded-full border border-line px-4 py-2.5 text-sm font-medium text-gred disabled:opacity-50"
                  >
                    Archive document
                  </button>
                )}
              </div>
              {current?.published && (
                <p className="mt-4 text-xs leading-5 text-mute">
                  Published version {current.published.version} remains unchanged.
                  Publishing creates the next revision.
                </p>
              )}
            </section>

            <section className="min-w-0 rounded-2xl border border-line bg-card p-4 sm:p-5">
              <h3 className="text-lg font-semibold text-ink">
                Version history ({current?.history.length ?? 0})
              </h3>
              {current?.history.length ? (
                <div className="mt-3 max-h-[min(70vh,48rem)] space-y-3 overflow-y-auto pr-1">
                  {current.history.map((version) => (
                    <details key={version.id} className="rounded-xl border border-line bg-wash p-3">
                      <summary className="cursor-pointer text-sm font-medium">
                        Version {version.version} | effective {displayDate(version.effectiveDate)} | changed {displayDate(version.createdAt)}
                      </summary>
                      <div className="legal-document-content mt-3 max-h-[360px] overflow-y-auto rounded-xl border border-line bg-paper p-4 text-sm leading-6">
                        {version.sections.map((section, index) => (
                          <section key={index} className={index ? "mt-4" : ""}>
                            <h3>{section.title}</h3>
                            <div dangerouslySetInnerHTML={{ __html: sanitizeLegalHtml(section.body) }} />
                          </section>
                        ))}
                      </div>
                    </details>
                  ))}
                </div>
              ) : (
                <p className="mt-3 rounded-xl bg-wash p-4 text-sm text-mute">
                  No saved revisions are available for this policy yet.
                </p>
              )}
            </section>
          </div>
        )}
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
      {toolbarOpen && (
        <EditorToolbar
          run={runCommand}
          link={addLink}
          close={() => setToolbarOpen(false)}
        />
      )}
    </div>
  );
}
