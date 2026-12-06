"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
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
  FONT_OPTIONS,
  type CertificateField,
  type CertificateTemplate,
} from "@/lib/certificates/types";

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
  const active = useMemo(
    () => fields.find((f) => f.id === selected),
    [fields, selected],
  );
  useEffect(() => {
    const link = document.createElement("link");
    link.id = "certificate-fonts";
    link.rel = "stylesheet";
    link.href = `https://fonts.googleapis.com/css2?${FONT_OPTIONS.map((f) => `family=${encodeURIComponent(f)}:ital,wght@0,400;0,500;0,600;0,700;1,400;1,600`).join("&")}&display=swap`;
    document.head.appendChild(link);
    return () => link.remove();
  }, []);
  useEffect(() => {
    if (!templateId) return;
    void getDoc(doc(db, "certificateTemplates", templateId)).then((s) => {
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
      setDefaultTemplate(t.isDefault);
    });
  }, [templateId]);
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
          setFields((fs) => fs.filter((f) => f.id !== active.id));
        else
          setFields((fs) =>
            fs.map((f) =>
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
    setFields((fs) => fs.map((f) => (f.id === id ? { ...f, ...patch } : f)));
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
          ? doc(collection(db, "certificateTemplates")).id
          : templateId;
      const data = {
        name: name.trim(),
        imageUrl,
        ...(storedImage ? { image: storedImage } : {}),
        width: size.width,
        height: size.height,
        fields,
        isDefault: defaultTemplate,
        createdBy: auth.currentUser.uid,
        issuer: "Chapter Lead",
        updatedAt: serverTimestamp(),
        ...(templateId && !copy ? {} : { createdAt: serverTimestamp() }),
      };
      if (defaultTemplate) {
        const defaults = await getDocs(
          query(
            collection(db, "certificateTemplates"),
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
        batch.set(doc(db, "certificateTemplates", id), data, { merge: true });
        await batch.commit();
      } else {
        await setDoc(doc(db, "certificateTemplates", id), data, {
          merge: true,
        });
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
      {
        ...createTextField("{{date}}", 2),
        id: `field-date-${Date.now()}`,
        y: 76,
        fontSize: 18,
        fontWeight: 400,
      },
    ]);
  return (
    <div className="mx-auto max-w-[1500px] px-4 py-7 sm:px-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-gblue">Certificate studio</p>
          <h1 className="mt-1 text-3xl font-semibold">
            {templateId ? "Edit template" : "New template"}
          </h1>
        </div>
        <div className="flex gap-2">
          <button
            className="rounded-full border border-border px-4 py-2 text-sm"
            onClick={() => void save(true)}
          >
            Save as copy
          </button>
          <button
            disabled={saving}
            className="rounded-full bg-gblue px-5 py-2 text-sm font-semibold text-on-blue disabled:opacity-60"
            onClick={() => void save()}
          >
            {saving ? "Saving…" : "Save template"}
          </button>
        </div>
      </div>
      <label className="mb-4 block max-w-xl text-sm font-medium">
        Template name
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Workshop participation 2026"
          className="mt-1 block w-full rounded-xl border border-border bg-card px-3 py-2"
        />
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
      <div className="grid gap-4 xl:grid-cols-[240px_minmax(0,1fr)_280px]">
        <aside className="order-2 rounded-2xl border border-border bg-card p-4 xl:order-1">
          <h2 className="font-semibold">Fields</h2>
          <div className="mt-3 space-y-2">
            {fields.map((f) => (
              <button
                key={f.id}
                onClick={() => setSelected(f.id)}
                className={`block w-full rounded-xl border px-3 py-2 text-left text-sm ${selected === f.id ? "border-gblue bg-gblue/5" : "border-border"}`}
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
              className="mt-1 w-full rounded-lg border border-border p-2"
              onChange={(e) => {
                if (e.target.value) {
                  const f = createTextField(e.target.value, fields.length);
                  setFields((v) => [...v, f]);
                  setSelected(f.id);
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
              const f = createTextField("Your Name Here", fields.length);
              setFields((v) => [...v, f]);
              setSelected(f.id);
            }}
            className="mt-2 w-full rounded-xl border border-border px-3 py-2 text-sm"
          >
            Add custom text
          </button>
          <button
            onClick={() => {
              const f: CertificateField = {
                ...createTextField("", fields.length),
                type: "qr",
                token: undefined,
                w: 12,
                h: 12,
                x: 82,
                y: 82,
              };
              setFields((v) => [...v, f]);
              setSelected(f.id);
            }}
            className="mt-2 w-full rounded-xl border border-border px-3 py-2 text-sm"
          >
            Add verification QR
          </button>
          <button
            onClick={starter}
            className="mt-2 w-full text-left text-sm text-gblue"
          >
            Reset to starter layout
          </button>
        </aside>
        <section className="order-1 min-w-0 rounded-2xl border border-border bg-wash p-3 xl:order-2">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              <FileDropzone
                folder="/gdg-dbuu/certificate-templates"
                fileName={`template-${templateId ?? "new"}-${Date.now()}`}
                label="Upload background"
                value={storedImage}
                onUploaded={selectImage}
              />
              <button
                onClick={() => setDefaultTemplate((v) => !v)}
                className={`rounded-full px-4 py-2 text-sm ${defaultTemplate ? "bg-gyellow/30" : "border border-border bg-card"}`}
              >
                {defaultTemplate ? "Default template" : "Set as default"}
              </button>
            </div>
            <span className="text-xs text-mute">
              {size.width} × {size.height} · positions are proportional
            </span>
          </div>
          <div className="mx-auto flex min-h-72 max-w-5xl items-center justify-center overflow-hidden rounded-xl bg-certificate shadow-sm">
            <div
              className="relative w-full"
              style={{
                aspectRatio: `${size.width}/${size.height}`,
                backgroundImage: imageUrl ? `url("${imageUrl}")` : undefined,
                backgroundSize: "100% 100%",
                backgroundColor: "white",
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
              {fields.map((f) => (
                <button
                  type="button"
                  key={f.id}
                  aria-label={`Select ${f.token || f.type} field`}
                  onClick={() => setSelected(f.id)}
                  onPointerDown={(e) => {
                    if (f.locked) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    const rect =
                      e.currentTarget.parentElement!.getBoundingClientRect();
                    const startX = e.clientX,
                      startY = e.clientY,
                      initialX = f.x,
                      initialY = f.y;
                    const move = (ev: PointerEvent) =>
                      update(f.id, {
                        x: Math.max(
                          0,
                          Math.min(
                            100 - f.w,
                            initialX +
                              ((ev.clientX - startX) / rect.width) * 100,
                          ),
                        ),
                        y: Math.max(
                          0,
                          Math.min(
                            100 - f.h,
                            initialY +
                              ((ev.clientY - startY) / rect.height) * 100,
                          ),
                        ),
                      });
                    const up = () => {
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
                    zIndex: f.zIndex,
                    transform: `rotate(${f.rotation}deg)`,
                    color: f.color,
                    fontFamily: f.fontFamily,
                    fontSize: `clamp(8px, ${(f.fontSize / size.width) * 100}cqw, 200px)`,
                    fontWeight: f.fontWeight,
                    fontStyle: f.italic ? "italic" : "normal",
                    textDecoration: f.underline ? "underline" : "none",
                    textAlign: f.align,
                    opacity: f.opacity,
                    touchAction: "none",
                    containerType: "inline-size",
                  }}
                  className={`cursor-move overflow-hidden border border-dashed bg-card/10 ${selected === f.id ? "border-gblue" : "border-transparent"}`}
                >
                  {f.token || "Text"}
                </button>
              ))}
            </div>
          </div>
          <p className="mt-2 text-xs text-mute">
            Select a box and use arrow keys to nudge it. Hold Shift for 10 px.
            Delete removes it.
          </p>
        </section>
        <aside className="order-3 rounded-2xl border border-border bg-card p-4">
          <h2 className="font-semibold">Style</h2>
          {active ? (
            <div className="mt-3 space-y-3 text-sm">
              <label className="block">
                Text or token
                <input
                  value={active.token ?? ""}
                  onChange={(e) => update(active.id, { token: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-border p-2"
                />
              </label>
              <label className="block">
                Font family
                <select
                  value={active.fontFamily}
                  onChange={(e) =>
                    update(active.id, { fontFamily: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-border p-2"
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
              </label>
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
                  className="w-full rounded-lg border border-border p-2"
                />
              </label>
              <label className="block">
                Font weight
                <select
                  value={active.fontWeight}
                  onChange={(e) =>
                    update(active.id, { fontWeight: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded-lg border border-border p-2"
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
                    className="min-w-0 flex-1 rounded-lg border border-border px-2"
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
                  className="mt-1 w-full rounded-lg border border-border p-2"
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
                  className="mt-1 w-full rounded-lg border border-border p-2"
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
                  className="mt-1 w-full rounded-lg border border-border p-2"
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
                    className="mt-1 w-full rounded-lg border border-border p-2"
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
                    className="mt-1 w-full rounded-lg border border-border p-2"
                  />
                </label>
              </div>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={active.autoFit}
                  onChange={(e) =>
                    update(active.id, { autoFit: e.target.checked })
                  }
                />{" "}
                Auto-fit long names
              </label>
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
                  className="rounded-lg border border-border px-2 py-1"
                >
                  Bring forward
                </button>
                <button
                  onClick={() =>
                    update(active.id, {
                      zIndex: Math.min(...fields.map((f) => f.zIndex)) - 1,
                    })
                  }
                  className="rounded-lg border border-border px-2 py-1"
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
                  setFields([...fields, clone]);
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
        </aside>
      </div>
    </div>
  );
}
