import { upload } from "@imagekit/next";
import { auth } from "@/lib/firebase";
import type { ImageKitFolder, StoredImage } from "./types";

export async function uploadToImageKit(
  file: File,
  folder: ImageKitFolder | string,
  fileName: string,
  onProgress?: (percent: number) => void,
  signal?: AbortSignal,
): Promise<StoredImage> {
  const extension =
    file.type === "image/png"
      ? "png"
      : file.type === "image/webp"
        ? "webp"
        : file.type === "image/jpeg"
          ? "jpg"
          : file.name.split(".").pop() || "bin";
  const finalName = /\.[a-z0-9]+$/i.test(fileName)
    ? fileName.replace(/\.[a-z0-9]+$/i, `.${extension}`)
    : `${fileName}.${extension}`;
  const current = auth.currentUser;
  if (!current) throw new Error("Sign in again before uploading.");
  const token = await current.getIdToken();
  const authorization = await fetch("/api/imagekit-auth", {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      folder,
      fileName: finalName,
      size: file.size,
      contentType: file.type,
    }),
    signal,
  });
  const data = (await authorization.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  if (!authorization.ok)
    throw new Error(
      typeof data.error === "string"
        ? data.error
        : "Upload authorization failed.",
    );
  const result = await upload({
    file,
    fileName: finalName,
    folder,
    useUniqueFileName: false,
    publicKey: data.publicKey as string,
    token: data.token as string,
    signature: data.signature as string,
    expire: data.expire as number,
    onProgress: (event: ProgressEvent) =>
      onProgress?.(Math.round((event.loaded / event.total) * 100)),
    abortSignal: signal,
  });
  if (
    typeof result.url !== "string" ||
    typeof result.fileId !== "string" ||
    typeof result.filePath !== "string" ||
    typeof result.name !== "string"
  ) {
    throw new Error("ImageKit returned incomplete upload details.");
  }
  return {
    url: result.url,
    fileId: result.fileId,
    filePath: result.filePath,
    width: result.width ?? 0,
    height: result.height ?? 0,
    name: result.name,
  };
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
