import { auth } from "@/lib/firebase";
import type { ImageKitFolder, StoredImage } from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function uploadThroughServer(
  form: FormData,
  token: string,
  onProgress?: (percent: number) => void,
  signal?: AbortSignal,
) {
  return new Promise<StoredImage>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let settled = false;
    const finish = (callback: () => void) => {
      if (settled) return;
      settled = true;
      signal?.removeEventListener("abort", abort);
      callback();
    };
    const abort = () => xhr.abort();

    if (signal?.aborted) {
      reject(new DOMException("Upload cancelled.", "AbortError"));
      return;
    }
    signal?.addEventListener("abort", abort, { once: true });
    xhr.open("POST", "/api/imagekit-upload");
    xhr.setRequestHeader("authorization", `Bearer ${token}`);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0)
        onProgress?.(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      let body: unknown;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        finish(() => reject(new Error("Upload returned an invalid response.")));
        return;
      }
      if (xhr.status < 200 || xhr.status >= 300) {
        const message =
          isRecord(body) && typeof body.error === "string"
            ? body.error
            : "Upload failed. Please try again.";
        finish(() => reject(new Error(message)));
        return;
      }
      if (
        !isRecord(body) ||
        typeof body.url !== "string" ||
        typeof body.fileId !== "string" ||
        typeof body.filePath !== "string" ||
        typeof body.name !== "string"
      ) {
        finish(() => reject(new Error("Upload returned incomplete details.")));
        return;
      }
      const stored: StoredImage = {
        url: body.url,
        fileId: body.fileId,
        filePath: body.filePath,
        name: body.name,
        width: typeof body.width === "number" ? body.width : 0,
        height: typeof body.height === "number" ? body.height : 0,
      };
      finish(() => resolve(stored));
    };
    xhr.onerror = () =>
      finish(() => reject(new Error("Could not connect to the upload service.")));
    xhr.onabort = () =>
      finish(() => reject(new DOMException("Upload cancelled.", "AbortError")));
    xhr.send(form);
  });
}

export async function uploadToImageKit(
  file: File,
  folder: ImageKitFolder | string,
  fileName: string,
  onProgress?: (percent: number) => void,
  signal?: AbortSignal,
): Promise<StoredImage> {
  const current = auth.currentUser;
  if (!current) throw new Error("Sign in again before uploading.");
  const token = await current.getIdToken();
  const form = new FormData();
  form.set("file", file, file.name);
  form.set("folder", folder);
  form.set("fileName", fileName);
  return uploadThroughServer(form, token, onProgress, signal);
}

export async function deleteFromImageKit(fileId: string) {
  const current = auth.currentUser;
  if (!current) throw new Error("Sign in again before deleting media.");
  const response = await fetch("/api/imagekit-delete", {
    method: "DELETE",
    headers: {
      authorization: `Bearer ${await current.getIdToken()}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ fileId }),
  });
  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as {
      error?: string;
    };
    throw new Error(data.error ?? "Could not delete the ImageKit file.");
  }
}
