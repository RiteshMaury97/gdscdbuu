import test from "node:test";
import assert from "node:assert/strict";
import { validateImageKitUpload } from "../src/lib/imagekit/upload-policy.ts";

const member = { uid: "member-1", isAdmin: false };
const admin = { uid: "admin-1", isAdmin: true };
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function pngBytes(size: number) {
  const bytes = new Uint8Array(size);
  bytes.set(png);
  return bytes;
}

test("member uploads stay inside the exact profile folder", () => {
  const allowed = validateImageKitUpload({
    actor: member,
    folder: "/gdg-dbuu/profiles/member-1",
    fileName: "profile-member-1.jpg",
    bytes: png,
  });
  assert.deepEqual(allowed, {
    fileName: "profile-member-1.png",
    contentType: "image/png",
    maxSize: 5 * 1024 * 1024,
  });
  assert.throws(
    () =>
      validateImageKitUpload({
        actor: member,
        folder: "/gdg-dbuu/profiles/member-2",
        fileName: "profile-member-2.png",
        bytes: png,
      }),
    /folder is not allowed/,
  );
  assert.throws(
    () =>
      validateImageKitUpload({
        actor: member,
        folder: "/gdg-dbuu/team",
        fileName: "replacement.png",
        bytes: png,
      }),
    /folder is not allowed/,
  );
});

test("staff folders require an admin and remain namespace-limited", () => {
  assert.doesNotThrow(() =>
    validateImageKitUpload({
      actor: admin,
      folder: "/gdg-dbuu/events",
      fileName: "event-cover.png",
      bytes: png,
    }),
  );
  assert.throws(
    () =>
      validateImageKitUpload({
        actor: member,
        folder: "/gdg-dbuu/events",
        fileName: "event-cover.png",
        bytes: png,
      }),
    /folder is not allowed/,
  );
  assert.throws(
    () =>
      validateImageKitUpload({
        actor: admin,
        folder: "/gdg-dbuu/private-backups",
        fileName: "file.png",
        bytes: png,
      }),
    /folder is not allowed/,
  );
});

test("file content signatures set the actual MIME type and reject unsupported data", () => {
  assert.throws(
    () =>
      validateImageKitUpload({
        actor: member,
        folder: "/gdg-dbuu/profiles/member-1",
        fileName: "document.png",
        bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]),
      }),
    /file type is not allowed/,
  );
  assert.throws(
    () =>
      validateImageKitUpload({
        actor: admin,
        folder: "/gdg-dbuu/fonts",
        fileName: "font.png",
        bytes: png,
      }),
    /file type is not allowed in this folder/,
  );
  assert.equal(
    validateImageKitUpload({
      actor: admin,
      folder: "/gdg-dbuu/fonts",
      fileName: "font.bin",
      bytes: new Uint8Array([0x77, 0x4f, 0x46, 0x32]),
    }).fileName,
    "font.woff2",
  );
});

test("actual byte limits and file names are enforced on the server", () => {
  assert.throws(
    () =>
      validateImageKitUpload({
        actor: member,
        folder: "/gdg-dbuu/profiles/member-1",
        fileName: "profile.png",
        bytes: pngBytes(5 * 1024 * 1024 + 1),
      }),
    /Files must be smaller than 5 MB/,
  );
  assert.throws(
    () =>
      validateImageKitUpload({
        actor: admin,
        folder: "/gdg-dbuu/certificate-assets",
        fileName: "signature.png",
        bytes: pngBytes(12 * 1024 * 1024 + 1),
      }),
    /Files must be smaller than 12 MB/,
  );
  assert.throws(
    () =>
      validateImageKitUpload({
        actor: member,
        folder: "/gdg-dbuu/profiles/member-1",
        fileName: "../../other.png",
        bytes: png,
      }),
    /Invalid upload file name/,
  );
});
