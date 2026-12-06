"use client";
import { useRef, useState } from "react";
import { uploadToImageKit } from "@/lib/imagekit/upload";
import type { ImageKitFolder, StoredImage } from "@/lib/imagekit/types";

type Props = {
  folder: ImageKitFolder | string;
  fileName: string;
  accept?: string;
  maxSize?: number;
  label: string;
  value?: StoredImage | null;
  onUploaded: (image: StoredImage) => void;
};
export default function FileDropzone({
  folder,
  fileName,
  accept = folder.endsWith("/fonts")
    ? ".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2"
    : "image/png,image/jpeg,image/webp",
  maxSize = 5 * 1024 * 1024,
  label,
  value,
  onUploaded,
}: Props) {
  const input = useRef<HTMLInputElement>(null);
  const controller = useRef<AbortController | null>(null);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function send(file?: File) {
    if (!file) return;
    const allowedTypes = folder.endsWith("/fonts")
      ? [
          "font/ttf",
          "font/otf",
          "font/woff",
          "font/woff2",
          "application/octet-stream",
        ]
      : ["image/png", "image/jpeg", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      setError(
        folder.endsWith("/fonts")
          ? "Choose a TTF, OTF, WOFF or WOFF2 font."
          : "Choose a PNG, JPG or WebP image.",
      );
      return;
    }
    if (file.size > maxSize) {
      setError(
        `Choose a file smaller than ${Math.round(maxSize / 1024 / 1024)} MB.`,
      );
      return;
    }
    setError("");
    setBusy(true);
    setProgress(0);
    controller.current = new AbortController();
    try {
      const stored = await uploadToImageKit(
        file,
        folder,
        fileName,
        setProgress,
        controller.current.signal,
      );
      onUploaded(stored);
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError"))
        setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
      controller.current = null;
      if (input.current) input.current.value = "";
    }
  }
  return (
    <div
      className="rounded-xl border border-dashed border-border bg-white p-3"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        void send(event.dataTransfer.files[0]);
      }}
    >
      <input
        ref={input}
        type="file"
        accept={accept}
        className="sr-only"
        onChange={(e) => void send(e.target.files?.[0])}
      />
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => input.current?.click()}
          className="rounded-full border border-border px-4 py-2 text-sm disabled:opacity-50"
        >
          {busy ? `Uploading ${progress}%` : value ? "Replace image" : label}
        </button>
        {value && <span className="text-xs text-mute">{value.name}</span>}
        {busy && (
          <button
            type="button"
            onClick={() => controller.current?.abort()}
            className="text-sm text-gred"
          >
            Cancel
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-gred">
          {error}
        </p>
      )}
    </div>
  );
}
