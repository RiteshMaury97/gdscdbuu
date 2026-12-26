"use client";
import { useRef, useState } from "react";
import { uploadToImageKit } from "@/lib/imagekit/upload";
import type { ImageKitFolder, StoredImage } from "@/lib/imagekit/types";

type Props = {
  folder: ImageKitFolder | string;
  fileName: string | ((file: File) => string);
  accept?: string;
  maxSize?: number;
  label: string;
  uploadingDescription?: string;
  value?: StoredImage | null;
  transformFile?: (
    file: File,
    onProgress: (percent: number) => void,
  ) => Promise<File>;
  onBusyChange?: (busy: boolean) => void;
  onUploaded: (image: StoredImage) => void | Promise<void>;
};
export default function FileDropzone({
  folder,
  fileName,
  accept = folder.endsWith("/fonts")
    ? ".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2"
    : "image/png,image/jpeg,image/webp",
  maxSize = 5 * 1024 * 1024,
  label,
  uploadingDescription = "file",
  value,
  transformFile,
  onBusyChange,
  onUploaded,
}: Props) {
  const input = useRef<HTMLInputElement>(null);
  const controller = useRef<AbortController | null>(null);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [processingProgress, setProcessingProgress] = useState(0);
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
    onBusyChange?.(true);
    setProgress(0);
    setProcessingProgress(0);
    controller.current = new AbortController();
    try {
      let uploadFile = file;
      if (transformFile) {
        setProcessing(true);
        uploadFile = await transformFile(file, setProcessingProgress);
        setProcessing(false);
        if (uploadFile.size > maxSize) {
          throw new Error(
            `The processed PNG is larger than ${Math.round(maxSize / 1024 / 1024)} MB. Choose a smaller image.`,
          );
        }
      }
      const stored = await uploadToImageKit(
        uploadFile,
        folder,
        typeof fileName === "function" ? fileName(uploadFile) : fileName,
        setProgress,
        controller.current.signal,
      );
      await onUploaded(stored);
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError"))
        setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
      setProcessing(false);
      setProcessingProgress(0);
      onBusyChange?.(false);
      controller.current = null;
      if (input.current) input.current.value = "";
    }
  }
  return (
    <div
      className="rounded-xl border border-dashed border-border bg-card p-3"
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
          {processing
            ? `Removing background ${processingProgress}%`
            : busy
              ? `Uploading ${progress}%`
              : value
                ? "Replace image"
                : label}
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
      {busy && (
        <p role="status" aria-live="polite" className="mt-2 text-sm text-mute">
          {processing
            ? `Removing the photo background… ${processingProgress}% complete. Keep this page open; the transparent photo will upload next.`
            : `Uploading ${uploadingDescription}… ${progress}% complete.`}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-gred">
          {error}
        </p>
      )}
    </div>
  );
}
