"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import FileDropzone from "@/components/FileDropzone";
import type { StoredImage } from "@/lib/imagekit/types";
import {
  createTextField,
  createQrField,
  type CertificateField,
  type CertificateTemplate,
} from "@/lib/certificates/types";
import {
  defaultBoxPct,
  defaultMaxSize,
  fieldKind,
  fitFontSize,
} from "@/lib/certificates/autofit";
import FontPicker from "./FontPicker";
import AutoFitControl from "./AutoFitControl";
import {
  qrColorPassesContrast,
  renderCertificate,
  renderCertificateQrPreview,
} from "@/lib/certificates/render";
import { DEFAULT_CERTIFICATE_PUBLIC_FIELDS } from "@/lib/certificates/privacy";

const TOKENS = [
  "{{name}}",
  "{{college}}",
  "{{course}}",
  "{{enrollmentNo}}",
  "{{event}}",
  "{{role}}",
  "{{date}}",
  "{{certId}}",
  "{{issuer}}",
];

function removeUndefined(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.filter((item) => item !== undefined).map(removeUndefined);
  }
  if (
    value !== null &&
    typeof value === "object" &&
    Object.getPrototypeOf(value) === Object.prototype
  ) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, item]) => item !== undefined)
        .map(([key, item]) => [key, removeUndefined(item)]),
    );
  }
  return value;
}

export default function TemplateEditor({
  templateId,
}: {
  templateId?: string;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [storedImage, setStoredImage] = useState<StoredImage | null>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [size, setSize] = useState({ width: 1200, height: 800 });
  const [fields, setFields] = useState<CertificateField[]>([]);
  const [selected, setSelected] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [defaultTemplate, setDefaultTemplate] = useState(false);
  const [publicFieldsEnabled, setPublicFieldsEnabled] = useState(true);
  const [zoom, setZoom] = useState(100);
  const [showGrid, setShowGrid] = useState(false);
  const [showMargins, setShowMargins] = useState(false);
  const [showSample, setShowSample] = useState(true);
  const [snap, setSnap] = useState(true);
  const [sidebarTab, setSidebarTab] = useState<"Fields" | "Style" | "Template">(
    "Fields",
  );
  const [sampleName, setSampleName] = useState("Ritesh Maurya");
  const [sampleEvent, setSampleEvent] = useState(
    "Introduction of Google Cloud",
  );
  const [qrPreviews, setQrPreviews] = useState<Record<string, string>>({});
  const [canvasPreview, setCanvasPreview] = useState("");
  const history = useRef<CertificateField[][]>([]);
  const future = useRef<CertificateField[][]>([]);
  const dragging = useRef(false);
  const fieldsRef = useRef(fields);
  fieldsRef.current = fields;
  const active = useMemo(
    () => fields.find((f) => f.id === selected),
    [fields, selected],
  );
  useEffect(() => {
    if (!templateId) return;
    void getDoc(
      doc(db, "platforms/gdg/certificateTemplates", templateId),
    ).then((s) => {
      if (!s.exists()) {
        setError("Template not found.");
        return;
      }
      const t = s.data() as CertificateTemplate;
      setName(t.name);
      setStoredImage(t.image ?? null);
      setImageUrl(t.image?.url ?? t.imageUrl);
      setSize({ width: t.width, height: t.height });
      setFields(t.fields ?? []);
      history.current = [];
      future.current = [];
      setDefaultTemplate(t.isDefault);
      setPublicFieldsEnabled(
        (t.publicFields ?? DEFAULT_CERTIFICATE_PUBLIC_FIELDS).length > 0,
      );
    });
  }, [templateId]);
  useEffect(() => {
    const url = `${window.location.origin}/verify/sample?k=sample-preview-token-1234567890`;
    const previews: Record<string, string> = {};
    for (const field of fields) {
      if (field.type === "qr") {
        try {
          previews[field.id] = renderCertificateQrPreview(url, field);
        } catch {
          /* Keep the rest of the editor usable. */
        }
      }
    }
    setQrPreviews(previews);
  }, [fields]);
  useEffect(() => {
    if (!imageUrl) {
      setCanvasPreview("");
      return;
    }
    let current = true;
    const timer = window.setTimeout(() => {
      const values = {
        name: showSample ? sampleName : "{{name}}",
        college: showSample
          ? "Dev Bhoomi Uttarakhand University"
          : "{{college}}",
        course: showSample ? "Google Cloud" : "{{course}}",
        enrollmentNo: showSample ? "" : "{{enrollmentNo}}",
        event: showSample ? sampleEvent : "{{event}}",
        role: showSample ? "Participant" : "{{role}}",
        date: showSample ? "7 Dec 2026" : "{{date}}",
        issuer: showSample ? "Chapter Lead" : "{{issuer}}",
        certId: "GDG-DBUU-2026-00042",
        verifyUrl: `${window.location.origin}/verify/sample?k=sample-preview-token-1234567890`,
      };
      void renderCertificate(
        {
          id: templateId ?? "preview",
          name,
          imageUrl,
          ...(storedImage ? { image: storedImage } : {}),
          width: size.width,
          height: size.height,
          fields,
          isDefault: defaultTemplate,
          createdBy: "",
        },
        values,
      )
        .then((canvas) => {
          if (current) setCanvasPreview(canvas.toDataURL("image/png"));
        })
        .catch(() => {
          if (current) setCanvasPreview("");
        });
    }, 120);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [
    imageUrl,
    storedImage,
    size.width,
    size.height,
    fields,
    name,
    defaultTemplate,
    showSample,
    sampleName,
    sampleEvent,
    templateId,
  ]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        !active ||
        active.locked ||
        (e.target as HTMLElement).matches("input,textarea,select")
      )
        return;
      const delta = e.shiftKey ? 1 : 0.1;
      const key = e.key;
      if (
        [
          "ArrowUp",
          "ArrowDown",
          "ArrowLeft",
          "ArrowRight",
          "Delete",
          "Backspace",
        ].includes(key)
      ) {
        e.preventDefault();
        if (key === "Delete" || key === "Backspace")
          changeFields(fieldsRef.current.filter((f) => f.id !== active.id));
        else
          changeFields(
            fieldsRef.current.map((f) =>
              f.id !== active.id
                ? f
                : {
                    ...f,
                    x: Math.max(
                      0,
                      Math.min(
                        100 - f.w,
                        f.x +
                          (key === "ArrowLeft"
                            ? -delta
                            : key === "ArrowRight"
                              ? delta
                              : 0),
                      ),
                    ),
                    y: Math.max(
                      0,
                      Math.min(
                        100 - f.h,
                        f.y +
                          (key === "ArrowUp"
                            ? -delta
                            : key === "ArrowDown"
                              ? delta
                              : 0),
                      ),
                    ),
                  },
            ),
          );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);
  function update(id: string, patch: Partial<CertificateField>) {
    if (!dragging.current) {
      history.current.push(fieldsRef.current.map((field) => ({ ...field })));
      if (history.current.length > 40) history.current.shift();
      future.current = [];
    }
    setFields((fs) => fs.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  }
  function changeFields(next: CertificateField[]) {
    history.current.push(fieldsRef.current.map((field) => ({ ...field })));
    if (history.current.length > 40) history.current.shift();
    future.current = [];
    setFields(next);
  }
  function undo() {
    const previous = history.current.pop();
    if (!previous) return;
    future.current.push(fieldsRef.current.map((field) => ({ ...field })));
    setFields(previous);
  }
  function redo() {
    const next = future.current.pop();
    if (!next) return;
    history.current.push(fieldsRef.current.map((field) => ({ ...field })));
    setFields(next);
  }
  function addText(token: string) {
    const kind = fieldKind(token);
    const f = {
      ...createTextField(token, fields.length),
      fontSize: defaultMaxSize(kind, size.width),
      w: defaultBoxPct(kind),
    };
    changeFields([...fields, f]);
    setSelected(f.id);
  }
  function sampleText(field: CertificateField) {
    if (!showSample || !field.token) return field.token || "Text";
    return field.token.replace(
      /\{\{\s*([\w]+)\s*\}\}/g,
      (_token, key: string) =>
        ({
          name: sampleName,
          event: sampleEvent,
          date: "7 Dec 2026",
          certId: "GDG-DBUU-2026-00042",
          college: "Dev Bhoomi Uttarakhand University",
          course: "Google Cloud",
          role: "Participant",
          issuer: "Chapter Lead",
        })[key] ?? _token,
    );
  }
  function snapPosition(value: number) {
    return snap ? Math.round(value / 2.5) * 2.5 : value;
  }
  function selectImage(image: StoredImage) {
    setStoredImage(image);
    setImageUrl(image.url);
    setSize({ width: image.width, height: image.height });
    setError("");
  }
  async function save(copy = false) {
    setError("");
    setMessage("");
    if (!name.trim()) return setError("Enter a template name.");
    if (!imageUrl) return setError("Upload a certificate background image.");
    if (!auth.currentUser)
      return setError("Sign in again to save this template.");
    setSaving(true);
    try {
      const id =
        copy || !templateId
          ? doc(collection(db, "platforms/gdg/certificateTemplates")).id
          : templateId;
      const data = {
        name: name.trim(),
        imageUrl,
        ...(storedImage ? { image: storedImage } : {}),
        width: size.width,
        height: size.height,
        fields: removeUndefined(fields),
        isDefault: defaultTemplate,
        publicFields: publicFieldsEnabled
          ? DEFAULT_CERTIFICATE_PUBLIC_FIELDS
          : [],
        createdBy: auth.currentUser.uid,
        issuer: "Chapter Lead",
        updatedAt: serverTimestamp(),
        ...(templateId && !copy ? {} : { createdAt: serverTimestamp() }),
      };
      if (defaultTemplate) {
        const defaults = await getDocs(
          query(
            collection(db, "platforms/gdg/certificateTemplates"),
            where("isDefault", "==", true),
          ),
        );
        const batch = writeBatch(db);
        defaults.docs
          .filter((item) => item.id !== id)
          .forEach((item) =>
            batch.update(item.ref, {
              isDefault: false,
              updatedAt: serverTimestamp(),
            }),
          );
        batch.set(doc(db, "platforms/gdg/certificateTemplates", id), data, {
          merge: true,
        });
        await batch.commit();
      } else {
        await setDoc(
          doc(db, "platforms/gdg/certificateTemplates", id),
          data,
          {
            merge: true,
          },
        );
      }
      setMessage("Template saved.");
      router.push(`/admin/certificates/templates/${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the template.");
    } finally {
      setSaving(false);
    }
  }
  const starter = () =>
    setFields([
      createTextField("{{name}}", 0),
      {
        ...createTextField("{{event}}", 1),
        id: `field-event-${Date.now()}`,
        y: 60,
        fontSize: 24,
        fontWeight: 400,
      },
      { ...createQrField(3), y: 85 },
      {
        ...createTextField("{{date}}", 2),
        id: `field-date-${Date.now()}`,
        y: 76,
        fontSize: 18,
        fontWeight: 400,
      },
    ]);
  function addSignatureField(label: string, x: number) {
    const field: CertificateField = {
      ...createTextField(label, fields.length),
      id: `signature-${Date.now()}-${fields.length}`,
      type: "image",
      token: label,
      imageUrl: "",
      x,
      y: 78,
      w: 18,
      h: 8,
    };
    setFields((current) => [...current, field]);
    setSelected(field.id);
  }
  return (
    <main className="mx-auto max-w-[1500px] space-y-5 px-4 py-7 sm:px-6">
      <div aria-hidden="true" className="grid h-1.5 grid-cols-4 overflow-hidden rounded-full"><span className="bg-gblue" /><span className="bg-gred" /><span className="bg-gyellow" /><span className="bg-ggreen" /></div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.16em] text-gblue">Certificate studio</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink sm:text-4xl">{templateId ? "Edit template" : "New template"}</h1>
          <p className="mt-2 text-sm text-mute">Place fields on the certificate, then adjust their style and template settings.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="rounded-full border border-line px-4 py-2.5 text-sm font-semibold text-ink hover:bg-wash" onClick={() => void save(true)}>Save as copy</button>
          <button type="button" disabled={saving} className="rounded-full bg-gblue px-5 py-2.5 text-sm font-semibold text-on-blue disabled:opacity-60" onClick={() => void save()}>{saving ? "Saving..." : "Save template"}</button>
        </div>
      </header>
      <label className="block max-w-xl text-sm font-semibold text-ink">
        Template name
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Workshop participation 2026" className="mt-1.5 block w-full rounded-xl border border-line bg-card px-3.5 py-2.5 font-normal text-ink" />
      </label>
      {error && (
        <p
          role="alert"
          className="mb-3 rounded-xl bg-gred/10 p-3 text-sm text-gred"
        >
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="mb-3 text-sm text-ggreen">
          {message}
        </p>
      )}
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <aside className="hidden rounded-2xl border border-line bg-card p-4">
          <h2 className="font-semibold">Fields</h2>
          <div className="mt-3 space-y-2">
            {fields.map((f) => (
              <button
                key={f.id}
                onClick={() => setSelected(f.id)}
                className={`block w-full rounded-xl border px-3 py-2 text-left text-sm ${selected === f.id ? "border-gblue bg-gblue/5" : "border-line"}`}
              >
                {f.type === "text" ? f.token : f.type}
              </button>
            ))}
          </div>
          <label className="mt-3 block text-xs font-medium">
            Add text field
            <select
              aria-label="Add text field"
              defaultValue=""
              className="mt-1 w-full rounded-lg border border-line p-2"
              onChange={(e) => {
                if (e.target.value) {
                  addText(e.target.value);
                  e.currentTarget.value = "";
                }
              }}
            >
              <option value="" disabled>
                Select a field…
              </option>
              {TOKENS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <button
            onClick={() => {
              addText("Your Name Here");
            }}
            className="mt-2 w-full rounded-xl border border-line px-3 py-2 text-sm"
          >
            Add custom text
          </button>
          <button
            onClick={() => {
              const f = createQrField(fields.length);
              changeFields([...fields, f]);
              setSelected(f.id);
            }}
            className="mt-2 w-full rounded-xl border border-line px-3 py-2 text-sm"
          >
            Add verification QR
          </button>
          <button
            onClick={() => addSignatureField("Organiser signature", 20)}
            className="mt-2 w-full rounded-xl border border-line px-3 py-2 text-sm"
          >
            Add organiser signature
          </button>
          <button
            onClick={() => addSignatureField("Issuer signature", 62)}
            className="mt-2 w-full rounded-xl border border-line px-3 py-2 text-sm"
          >
            Add issuer signature
          </button>
          <button
            onClick={starter}
            className="mt-2 w-full text-left text-sm text-gblue"
          >
            Reset to starter layout
          </button>
        </aside>
        <section className="order-1 min-w-0 rounded-2xl border border-line bg-card p-3 sm:p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={undo}
                disabled={!history.current.length}
                className="rounded-full border border-line bg-card px-3 py-2 text-sm disabled:opacity-40"
                aria-label="Undo"
              >
                ↶
              </button>
              <button
                type="button"
                onClick={redo}
                disabled={!future.current.length}
                className="rounded-full border border-line bg-card px-3 py-2 text-sm disabled:opacity-40"
                aria-label="Redo"
              >
                ↷
              </button>
              <button
                type="button"
                onClick={() => setZoom((value) => Math.max(50, value - 10))}
                className="rounded-full border border-line bg-card px-3 py-2 text-sm"
              >
                −
              </button>
              <span className="self-center text-sm">{zoom}%</span>
              <button
                type="button"
                onClick={() => setZoom((value) => Math.min(200, value + 10))}
                className="rounded-full border border-line bg-card px-3 py-2 text-sm"
              >
                +
              </button>
              <button
                type="button"
                onClick={() => setZoom(100)}
                className="rounded-full border border-line bg-card px-3 py-2 text-sm"
              >
                Fit
              </button>
              <FileDropzone
                folder="/gdg-dbuu/certificate-templates"
                fileName={`template-${templateId ?? "new"}-${Date.now()}`}
                label="Upload background"
                value={storedImage}
                onUploaded={selectImage}
              />

            </div>
            <span className="text-xs text-mute">
              {size.width} x {size.height} - positions are proportional
            </span>
          </div>
          <div className="mb-3 flex flex-wrap gap-2 text-sm">
            <button
              type="button"
              aria-pressed={showSample}
              onClick={() => setShowSample((value) => !value)}
              className="rounded-full border border-line px-3 py-1.5 aria-pressed:bg-gblue/10 aria-pressed:text-gblue"
            >
              Sample data
            </button>
            <button
              type="button"
              aria-pressed={showGrid}
              onClick={() => setShowGrid((value) => !value)}
              className="rounded-full border border-line px-3 py-1.5 aria-pressed:bg-gblue/10 aria-pressed:text-gblue"
            >
              Grid
            </button>
            <button
              type="button"
              aria-pressed={showMargins}
              onClick={() => setShowMargins((value) => !value)}
              className="rounded-full border border-line px-3 py-1.5 aria-pressed:bg-gblue/10 aria-pressed:text-gblue"
            >
              Margins
            </button>
            <button
              type="button"
              aria-pressed={snap}
              onClick={() => setSnap((value) => !value)}
              className="rounded-full border border-line px-3 py-1.5 aria-pressed:bg-gblue/10 aria-pressed:text-gblue"
            >
              Snap {snap ? "on" : "off"}
            </button>
          </div>
          <div className="mx-auto flex min-h-72 max-w-5xl items-center justify-center overflow-auto rounded-xl bg-certificate p-4 shadow-sm">
            <div
              className="relative shrink-0"
              style={{
                aspectRatio: `${size.width}/${size.height}`,
                width: `${zoom}%`,
                maxWidth: zoom <= 100 ? "100%" : "none",
                backgroundColor: "white",
                backgroundImage: canvasPreview
                  ? undefined
                  : `${showGrid ? "linear-gradient(to right, rgb(95 99 104 / .10) 1px, transparent 1px), linear-gradient(to bottom, rgb(95 99 104 / .10) 1px, transparent 1px), " : ""}${imageUrl ? `url("${imageUrl}")` : "none"}`,
                backgroundSize: `${showGrid ? "5% 5%, 5% 5%, " : ""}${imageUrl ? "100% 100%" : "auto"}`,
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files[0];
                if (file)
                  setError(
                    "Use the upload button above to select a background image.",
                  );
              }}
            >
              {!imageUrl && (
                <button
                  onClick={() =>
                    setError("Upload a background using the button above.")
                  }
                  className="absolute inset-0 text-center text-sm text-mute"
                >
                  Drop a PNG, JPG or WebP certificate here, or click to browse
                  <br />
                  Maximum 5 MB
                </button>
              )}
              {canvasPreview && (
                <Image
                  unoptimized
                  width={size.width}
                  height={size.height}
                  src={canvasPreview}
                  alt="Certificate sample preview"
                  className="pointer-events-none absolute inset-0 z-0 h-full w-full"
                />
              )}
              {showGrid && canvasPreview && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-[500]"
                  style={{
                    backgroundImage:
                      "linear-gradient(to right, rgb(95 99 104 / .15) 1px, transparent 1px), linear-gradient(to bottom, rgb(95 99 104 / .15) 1px, transparent 1px)",
                    backgroundSize: "5% 5%",
                  }}
                />
              )}
              {showMargins && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-[4%] z-[999] border border-dashed border-gblue/70"
                />
              )}
              {fields.map((f) => (
                <button
                  type="button"
                  key={f.id}
                  aria-label={`Select ${f.token || f.type} field`}
                  onClick={() => setSelected(f.id)}
                  onPointerDown={(e) => {
                    if (f.locked) return;
                    dragging.current = true;
                    history.current.push(
                      fieldsRef.current.map((field) => ({ ...field })),
                    );
                    future.current = [];
                    e.currentTarget.setPointerCapture(e.pointerId);
                    const rect =
                      e.currentTarget.parentElement!.getBoundingClientRect();
                    const startX = e.clientX,
                      startY = e.clientY,
                      initialX = f.x,
                      initialY = f.y;
                    const move = (ev: PointerEvent) =>
                      update(f.id, {
                        x: snapPosition(
                          Math.max(
                            0,
                            Math.min(
                              100 - f.w,
                              initialX +
                                ((ev.clientX - startX) / rect.width) * 100,
                            ),
                          ),
                        ),
                        y: snapPosition(
                          Math.max(
                            0,
                            Math.min(
                              100 - f.h,
                              initialY +
                                ((ev.clientY - startY) / rect.height) * 100,
                            ),
                          ),
                        ),
                      });
                    const up = () => {
                      dragging.current = false;
                      window.removeEventListener("pointermove", move);
                      window.removeEventListener("pointerup", up);
                    };
                    window.addEventListener("pointermove", move);
                    window.addEventListener("pointerup", up);
                  }}
                  style={{
                    position: "absolute",
                    left: `${f.x}%`,
                    top: `${f.y}%`,
                    width: `${f.w}%`,
                    height: `${f.h}%`,
                    zIndex: f.zIndex + 1000,
                    transform: `rotate(${f.rotation}deg)`,
                    color: canvasPreview ? "transparent" : f.color,
                    fontFamily: f.fontFamily,
                    fontSize: `${f.autoFit && f.type === "text" ? fitFontSize({ text: sampleText(f), family: f.fontFamily, weight: f.fontWeight, italic: f.italic, letterSpacing: f.letterSpacing, boxWidthPx: (f.w / 100) * size.width, maxSize: f.fontSize }) : f.fontSize}px`,
                    fontWeight: f.fontWeight,
                    fontStyle: f.italic ? "italic" : "normal",
                    textDecoration: f.underline ? "underline" : "none",
                    textAlign: f.align,
                    opacity: f.opacity,
                    touchAction: "none",
                    containerType: "inline-size",
                    backgroundImage:
                      f.type === "image" && f.imageUrl
                        ? `url("${f.imageUrl}")`
                        : undefined,
                    backgroundPosition: "center",
                    backgroundRepeat: "no-repeat",
                    backgroundSize: "contain",
                  }}
                  className={`cursor-move overflow-hidden border border-dashed bg-transparent ${selected === f.id ? "border-gblue" : "border-transparent"}`}
                >
                  {f.type === "image" && f.imageUrl ? null : f.type === "qr" ? (
                    <Image
                      unoptimized
                      width={256}
                      height={256}
                      src={
                        qrPreviews[f.id] ??
                        "data:image/gif;base64,R0lGODlhAQABAAAAACw="
                      }
                      alt="Scannable sample verification QR"
                      className={`pointer-events-none h-full w-full object-contain ${canvasPreview ? "opacity-0" : ""}`}
                    />
                  ) : (
                    sampleText(f)
                  )}
                </button>
              ))}
            </div>
          </div>
          <p className="mt-2 text-xs text-mute">
            Select a box and use arrow keys to nudge it. Hold Shift for 10 px.
            Delete removes it.
          </p>
        </section>
        <aside className="order-2 rounded-2xl border border-line bg-card p-4 xl:sticky xl:top-4">
          <div
            role="tablist"
            aria-label="Certificate editor panels"
            className="-mx-1 mb-4 grid grid-cols-3 rounded-xl border border-line p-1"
          >
            {(["Fields", "Style", "Template"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={sidebarTab === tab}
                onClick={() => setSidebarTab(tab)}
                className={`rounded-lg px-2 py-2 text-sm ${sidebarTab === tab ? "bg-gblue/10 font-semibold text-gblue" : "text-mute hover:bg-wash"}`}
              >
                {tab}
              </button>
            ))}
          </div>
          {sidebarTab === "Fields" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">Fields</h2>
                {active && (
                  <span className="text-xs text-mute">
                    {active.token || active.type}
                  </span>
                )}
              </div>
              <label className="block text-sm">
                Add field
                <select
                  aria-label="Add certificate field"
                  defaultValue=""
                  onChange={(event) => {
                    if (event.target.value) addText(event.target.value);
                    event.currentTarget.value = "";
                  }}
                  className="mt-1 w-full rounded-lg border border-line bg-card p-2"
                >
                  <option value="" disabled>
                    Select a field…
                  </option>
                  {TOKENS.map((token) => (
                    <option key={token}>{token}</option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={() => addText("Your Name Here")}
                className="w-full rounded-lg border border-line px-3 py-2 text-sm aria-pressed:bg-gblue/10 aria-pressed:text-gblue"
              >
                Add custom text
              </button>
              <button
                type="button"
                onClick={() => {
                  const field = createQrField(fields.length);
                  changeFields([...fields, field]);
                  setSelected(field.id);
                }}
                className="w-full rounded-lg border border-line px-3 py-2 text-sm aria-pressed:bg-gblue/10 aria-pressed:text-gblue"
              >
                Add verification QR
              </button>
              <button
                type="button"
                onClick={() => addSignatureField("Organiser signature", 20)}
                className="w-full rounded-lg border border-line px-3 py-2 text-sm aria-pressed:bg-gblue/10 aria-pressed:text-gblue"
              >
                Add organiser signature
              </button>
              <button
                type="button"
                onClick={() => addSignatureField("Issuer signature", 62)}
                className="w-full rounded-lg border border-line px-3 py-2 text-sm aria-pressed:bg-gblue/10 aria-pressed:text-gblue"
              >
                Add issuer signature
              </button>
              <div className="space-y-1 border-t border-line pt-3">
                {fields.map((field) => (
                  <div
                    key={field.id}
                    className={`flex items-center gap-1 rounded-lg border px-2 py-1 ${selected === field.id ? "border-gblue bg-gblue/5" : "border-line"}`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelected(field.id);
                        setSidebarTab("Style");
                      }}
                      className="min-w-0 flex-1 truncate py-1 text-left text-sm"
                    >
                      {field.token || field.type}
                      {field.locked ? " · locked" : ""}
                    </button>
                    <button
                      type="button"
                      aria-label={`Duplicate ${field.token || field.type}`}
                      onClick={() => {
                        const clone = {
                          ...field,
                          id: `field-${Date.now()}`,
                          x: Math.min(100 - field.w, field.x + 2),
                          y: Math.min(100 - field.h, field.y + 2),
                          zIndex:
                            Math.max(0, ...fields.map((item) => item.zIndex)) +
                            1,
                        };
                        changeFields([...fields, clone]);
                        setSelected(clone.id);
                      }}
                      className="px-1 text-xs text-mute"
                    >
                      Copy
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${field.token || field.type}`}
                      onClick={() => {
                        changeFields(
                          fields.filter((item) => item.id !== field.id),
                        );
                        if (selected === field.id) setSelected("");
                      }}
                      className="px-1 text-xs text-gred"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
          {sidebarTab === "Template" && (
            <div className="space-y-3">
              <h2 className="font-semibold">Template</h2>
              <FileDropzone
                folder="/gdg-dbuu/certificate-templates"
                fileName={`template-${templateId ?? "new"}-${Date.now()}`}
                label="Replace background"
                value={storedImage}
                onUploaded={selectImage}
              />
              <button
                type="button"
                aria-pressed={defaultTemplate}
                onClick={() => setDefaultTemplate((value) => !value)}
                className="w-full rounded-lg border border-line px-3 py-2 text-sm aria-pressed:bg-gblue/10 aria-pressed:text-gblue"
              >
                {defaultTemplate ? "Default template" : "Set as default"}
              </button>
              <label className="block text-sm">
                Sample recipient name
                <input
                  value={sampleName}
                  onChange={(event) => setSampleName(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-line bg-card px-3 py-2"
                />
              </label>
              <label className="block text-sm">
                Sample event
                <input
                  value={sampleEvent}
                  onChange={(event) => setSampleEvent(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-line bg-card px-3 py-2"
                />
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={snap}
                  onChange={(event) => setSnap(event.target.checked)}
                />
                Snap to guides
              </label>
              <label className="block rounded-xl border border-line p-3 text-sm">
                <span className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={publicFieldsEnabled}
                    onChange={(event) =>
                      setPublicFieldsEnabled(event.target.checked)
                    }
                  />
                  Allow link details when the recipient permits it
                </span>
                <span className="mt-2 block text-xs text-mute">
                  Name, college, course, branch, event, role, achievement,
                  issuer and masked contact fields may appear on verification
                  links.
                </span>
              </label>
              <p className="text-xs text-mute">
                {size.width} × {size.height} px. Positions are proportional.
              </p>
            </div>
          )}
          <div hidden={sidebarTab !== "Style"}>
            <h2 className="font-semibold">Style</h2>
            {active?.type === "image" ? (
              <div className="mt-3 space-y-3 text-sm">
                <p className="font-medium">
                  {active.token || "Signature image"}
                </p>
                <p className="text-xs text-mute">
                  Upload a transparent PNG for the cleanest signature on the
                  certificate.
                </p>
                <FileDropzone
                  folder="/gdg-dbuu/certificate-assets"
                  fileName={`signature-${active.id}`}
                  label="Upload signature"
                  value={active.image ?? null}
                  onUploaded={(image) =>
                    update(active.id, { image, imageUrl: image.url })
                  }
                />
                <div className="grid grid-cols-2 gap-2">
                  <label>
                    Width %
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={active.w}
                      onChange={(e) =>
                        update(active.id, { w: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-lg border border-line p-2"
                    />
                  </label>
                  <label>
                    Height %
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={active.h}
                      onChange={(e) =>
                        update(active.id, { h: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-lg border border-line p-2"
                    />
                  </label>
                </div>
              </div>
            ) : active?.type === "qr" ? (
              <div className="mt-3 space-y-3 text-sm">
                <p className="font-medium">Verification QR code</p>
                <div className="grid grid-cols-2 gap-2">
                  <label>
                    X %
                    <input
                      type="number"
                      min="0"
                      max={100 - active.w}
                      value={active.x}
                      onChange={(event) =>
                        update(active.id, { x: Number(event.target.value) })
                      }
                      className="mt-1 w-full rounded-lg border border-line p-2"
                    />
                  </label>
                  <label>
                    Y %
                    <input
                      type="number"
                      min="0"
                      max={100 - active.h}
                      value={active.y}
                      onChange={(event) =>
                        update(active.id, { y: Number(event.target.value) })
                      }
                      className="mt-1 w-full rounded-lg border border-line p-2"
                    />
                  </label>
                </div>
                <label className="block">
                  Size: {active.w}% of template width
                  <input
                    type="range"
                    min="9"
                    max="30"
                    value={active.w}
                    onChange={(event) => {
                      const value = Number(event.target.value);
                      update(active.id, { w: value, h: value });
                    }}
                    className="mt-2 block w-full"
                  />
                  <input
                    type="number"
                    min="9"
                    max="50"
                    value={active.w}
                    onChange={(event) => {
                      const value = Math.max(9, Number(event.target.value));
                      update(active.id, { w: value, h: value });
                    }}
                    className="mt-1 w-full rounded-lg border border-line p-2"
                  />
                </label>
                {active.w < 9 && (
                  <p role="status" className="text-xs text-gred">
                    Too small to scan reliably when printed.
                  </p>
                )}
                <label className="block">
                  Error correction
                  <select
                    value={
                      active.qrBracketsLogo
                        ? "H"
                        : (active.qrErrorCorrection ?? "Q")
                    }
                    disabled={active.qrBracketsLogo}
                    onChange={(event) =>
                      update(active.id, {
                        qrErrorCorrection: event.target.value as
                          | "L"
                          | "M"
                          | "Q"
                          | "H",
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-line p-2"
                  >
                    <option value="L">L</option>
                    <option value="M">M</option>
                    <option value="Q">Q</option>
                    <option value="H">H</option>
                  </select>
                </label>
                <label className="block">
                  Dark module color
                  <input
                    type="color"
                    value={active.qrForeground ?? "#202124"}
                    onChange={(event) => {
                      if (qrColorPassesContrast(event.target.value)) {
                        update(active.id, { qrForeground: event.target.value });
                        setError("");
                      } else
                        setError(
                          "QR foreground needs at least 7:1 contrast against white.",
                        );
                    }}
                    className="mt-1 block h-10 w-full rounded-lg border border-line"
                  />
                  <span className="text-xs text-mute">
                    Only colors with at least 7:1 contrast against white are
                    accepted.
                  </span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={active.qrBracketsLogo ?? false}
                    onChange={(event) =>
                      update(active.id, {
                        qrBracketsLogo: event.target.checked,
                        qrErrorCorrection: event.target.checked
                          ? "H"
                          : (active.qrErrorCorrection ?? "Q"),
                      })
                    }
                  />
                  Center GDG brackets mark (forces H correction)
                </label>
                <label className="block">
                  Tile corner radius: {active.qrRadius ?? 0}px
                  <input
                    type="range"
                    min="0"
                    max="16"
                    value={active.qrRadius ?? 0}
                    onChange={(event) =>
                      update(active.id, {
                        qrRadius: Number(event.target.value),
                      })
                    }
                    className="block w-full"
                  />
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={active.qrTransparent ?? false}
                    onChange={(event) =>
                      update(active.id, { qrTransparent: event.target.checked })
                    }
                  />
                  Transparent tile (quiet zone stays white)
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={active.qrCaption ?? true}
                    onChange={(event) =>
                      update(active.id, { qrCaption: event.target.checked })
                    }
                  />
                  Caption: Scan to verify
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={active.qrPrintCertId ?? true}
                    onChange={(event) =>
                      update(active.id, { qrPrintCertId: event.target.checked })
                    }
                  />
                  Print certificate ID below QR
                </label>
                <label className="block">
                  Caption font size
                  <input
                    type="number"
                    min="6"
                    max="24"
                    value={active.fontSize}
                    onChange={(event) =>
                      update(active.id, {
                        fontSize: Number(event.target.value),
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-line p-2"
                  />
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={active.autoFit}
                    onChange={(event) =>
                      update(active.id, { autoFit: event.target.checked })
                    }
                  />
                  Auto-fit caption
                </label>
                <FontPicker
                  value={active.fontFamily}
                  onChange={(fontFamily) => update(active.id, { fontFamily })}
                />
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={active.locked}
                    onChange={(event) =>
                      update(active.id, { locked: event.target.checked })
                    }
                  />
                  Lock QR position
                </label>
                <a
                  href={`${typeof window !== "undefined" ? window.location.origin : ""}/verify/sample?k=sample-preview-token-1234567890`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block text-gblue underline"
                >
                  Test scan
                </a>
              </div>
            ) : active ? (
              <div className="mt-3 space-y-3 text-sm">
                <label className="block">
                  Text or token
                  <input
                    value={active.token ?? ""}
                    onChange={(e) =>
                      update(active.id, { token: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-line p-2"
                  />
                </label>
                <FontPicker
                  value={active.fontFamily}
                  onChange={(fontFamily) => update(active.id, { fontFamily })}
                />
                <label className="block">
                  Font size: {active.fontSize} px
                  <input
                    type="range"
                    min="8"
                    max="200"
                    value={active.fontSize}
                    onChange={(e) =>
                      update(active.id, { fontSize: Number(e.target.value) })
                    }
                    className="block w-full"
                  />
                  <input
                    aria-label="Font size in pixels"
                    type="number"
                    min="8"
                    max="200"
                    value={active.fontSize}
                    onChange={(e) =>
                      update(active.id, { fontSize: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-line p-2"
                  />
                </label>
                <label className="block">
                  Font weight
                  <select
                    value={active.fontWeight}
                    onChange={(e) =>
                      update(active.id, { fontWeight: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-lg border border-line p-2"
                  >
                    {[100, 200, 300, 400, 500, 600, 700, 800, 900].map((w) => (
                      <option key={w}>{w}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  Text color
                  <div className="mt-1 flex gap-2">
                    <input
                      type="color"
                      aria-label="Text color picker"
                      value={active.color}
                      onChange={(e) =>
                        update(active.id, { color: e.target.value })
                      }
                    />
                    <input
                      value={active.color}
                      onChange={(e) =>
                        update(active.id, { color: e.target.value })
                      }
                      className="min-w-0 flex-1 rounded-lg border border-line px-2"
                    />
                  </div>
                </label>
                <div className="flex gap-2">
                  {[
                    ["#4285F4", "Blue"],
                    ["#EA4335", "Red"],
                    ["#FBBC04", "Yellow"],
                    ["#34A853", "Green"],
                  ].map(([color, label]) => (
                    <button
                      key={color}
                      title={label}
                      onClick={() => update(active.id, { color })}
                      className="size-7 rounded-full border border-ink/10"
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
                <label className="block">
                  Alignment
                  <select
                    value={active.align}
                    onChange={(e) =>
                      update(active.id, {
                        align: e.target.value as CertificateField["align"],
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-line p-2"
                  >
                    <option>left</option>
                    <option>center</option>
                    <option>right</option>
                  </select>
                </label>
                <label className="block">
                  Text transform
                  <select
                    value={active.textTransform}
                    onChange={(e) =>
                      update(active.id, {
                        textTransform: e.target
                          .value as CertificateField["textTransform"],
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-line p-2"
                  >
                    <option value="none">None</option>
                    <option value="uppercase">Uppercase</option>
                    <option value="capitalize">Capitalize</option>
                  </select>
                </label>
                <label className="block">
                  Opacity
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={active.opacity}
                    onChange={(e) =>
                      update(active.id, { opacity: Number(e.target.value) })
                    }
                    className="block w-full"
                  />
                </label>
                <label className="block">
                  Rotation
                  <input
                    type="number"
                    min="-180"
                    max="180"
                    value={active.rotation}
                    onChange={(e) =>
                      update(active.id, { rotation: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-lg border border-line p-2"
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label>
                    Width %
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={active.w}
                      onChange={(e) =>
                        update(active.id, { w: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-lg border border-line p-2"
                    />
                  </label>
                  <label>
                    Height %
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={active.h}
                      onChange={(e) =>
                        update(active.id, { h: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-lg border border-line p-2"
                    />
                  </label>
                </div>
                <AutoFitControl
                  enabled={active.autoFit}
                  onChange={(autoFit) => update(active.id, { autoFit })}
                />
                <div className="grid grid-cols-3 gap-2">
                  {(["x", "y", "w"] as const).map((key) => (
                    <label key={key}>
                      {key.toUpperCase()} %
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={active[key]}
                        onChange={(event) =>
                          update(active.id, {
                            [key]: Number(event.target.value),
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-line p-2"
                      />
                    </label>
                  ))}
                </div>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={active.italic}
                    onChange={(e) =>
                      update(active.id, { italic: e.target.checked })
                    }
                  />{" "}
                  Italic
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={active.underline}
                    onChange={(e) =>
                      update(active.id, { underline: e.target.checked })
                    }
                  />{" "}
                  Underline
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={active.locked}
                    onChange={(e) =>
                      update(active.id, { locked: e.target.checked })
                    }
                  />{" "}
                  Lock field
                </label>
                <div className="flex gap-2">
                  <button
                    onClick={() =>
                      update(active.id, {
                        zIndex: Math.max(...fields.map((f) => f.zIndex)) + 1,
                      })
                    }
                    className="rounded-lg border border-line px-2 py-1"
                  >
                    Bring forward
                  </button>
                  <button
                    onClick={() =>
                      update(active.id, {
                        zIndex: Math.min(...fields.map((f) => f.zIndex)) - 1,
                      })
                    }
                    className="rounded-lg border border-line px-2 py-1"
                  >
                    Send back
                  </button>
                </div>
                <button
                  onClick={() => {
                    const clone = {
                      ...active,
                      id: `field-${Date.now()}`,
                      x: Math.min(100 - active.w, active.x + 2),
                      y: Math.min(100 - active.h, active.y + 2),
                      zIndex: Math.max(...fields.map((f) => f.zIndex)) + 1,
                    };
                    changeFields([...fields, clone]);
                    setSelected(clone.id);
                  }}
                  className="text-gblue"
                >
                  Duplicate field
                </button>
              </div>
            ) : (
              <p className="mt-3 text-sm text-mute">
                Select a field or upload a background to start.
              </p>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}
