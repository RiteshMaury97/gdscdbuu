import { IMAGEKIT_FOLDERS } from "./types.ts";

const MiB = 1024 * 1024;
const profilePrefix = "/gdg-dbuu/profiles/";

export type UploadActor = { uid: string; isAdmin: boolean };
export type ValidatedImageKitUpload = {
  fileName: string;
  contentType: string;
  maxSize: number;
};

export class UploadPolicyError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "UploadPolicyError";
    this.status = status;
  }
}

function uploadError(message: string, status?: number): never {
  throw new UploadPolicyError(message, status);
}

function isAllowedFolder(folder: string, actor: UploadActor) {
  if (folder === `${profilePrefix}${actor.uid}`) return true;
  return actor.isAdmin && (IMAGEKIT_FOLDERS as readonly string[]).includes(folder);
}

function sniffContentType(bytes: Uint8Array) {
  const ascii = (start: number, length: number) =>
    String.fromCharCode(...bytes.subarray(start, start + length));
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    ascii(1, 7) === "PNG\r\n\x1a\n"
  )
    return { contentType: "image/png", extension: "png" };
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return { contentType: "image/jpeg", extension: "jpg" };
  if (
    bytes.length >= 12 &&
    ascii(0, 4) === "RIFF" &&
    ascii(8, 4) === "WEBP"
  )
    return { contentType: "image/webp", extension: "webp" };
  if (bytes.length >= 4 && ascii(0, 4) === "OTTO")
    return { contentType: "font/otf", extension: "otf" };
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x00 &&
    bytes[1] === 0x01 &&
    bytes[2] === 0x00 &&
    bytes[3] === 0x00
  )
    return { contentType: "font/ttf", extension: "ttf" };
  if (bytes.length >= 4 && ascii(0, 4) === "wOFF")
    return { contentType: "font/woff", extension: "woff" };
  if (bytes.length >= 4 && ascii(0, 4) === "wOF2")
    return { contentType: "font/woff2", extension: "woff2" };
  return null;
}

export function validateImageKitUpload(input: {
  actor: UploadActor;
  folder: string;
  fileName: string;
  bytes: Uint8Array;
}) {
  const { actor, folder, fileName, bytes } = input;
  if (!isAllowedFolder(folder, actor))
    uploadError("Upload folder is not allowed for this account.");
  if (!fileName || !/^[\w.-]{1,120}$/.test(fileName))
    uploadError("Invalid upload file name.");

  const detected = sniffContentType(bytes);
  if (!detected) uploadError("That file type is not allowed.");
  const isFontFolder = folder.endsWith("/fonts");
  if (isFontFolder !== detected.contentType.startsWith("font/"))
    uploadError("That file type is not allowed in this folder.");

  const maxSize = folder.endsWith("/certificate-assets") ? 12 * MiB : 5 * MiB;
  if (bytes.byteLength === 0 || bytes.byteLength > maxSize)
    uploadError(`Files must be smaller than ${maxSize / MiB} MB.`, 413);

  const baseName = fileName.replace(/\.[a-z0-9]+$/i, "");
  if (!/^[\w-][\w.-]{0,119}$/.test(baseName))
    uploadError("Invalid upload file name.");
  return {
    fileName: `${baseName}.${detected.extension}`,
    contentType: detected.contentType,
    maxSize,
  } satisfies ValidatedImageKitUpload;
}

export function canUploadToImageKitFolder(folder: string, actor: UploadActor) {
  return isAllowedFolder(folder, actor);
}
