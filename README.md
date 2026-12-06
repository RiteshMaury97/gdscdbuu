# GDG on Campus DBUU

Next.js (App Router) + Tailwind CSS v4 + Firebase Authentication/Firestore + ImageKit media.

## Run locally

1. Run `npm install`.
2. Copy `.env.example` to `.env.local` and set the Firebase web app keys, Firebase Admin service-account values, and ImageKit credentials.
3. In Firebase console enable **Firestore** and **Authentication > Google**.
4. Run `npm run dev` and open http://localhost:3000.

Keep `IMAGEKIT_PRIVATE_KEY` server-only. Do not commit `.env`, `.env.local`, or other environment files.

## Deploy on Vercel

Import the repository in Vercel and keep the Next.js framework preset and default output directory. Add these variables under **Project Settings > Environment Variables** for Production and Preview (and Development if using `vercel dev`):

- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`
- `FIREBASE_ADMIN_PROJECT_ID`
- `FIREBASE_ADMIN_CLIENT_EMAIL`
- `FIREBASE_ADMIN_PRIVATE_KEY` (server-only; paste the private key with `\\n` line breaks)
- `NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT` (for example, `https://ik.imagekit.io/<imagekit_id>`)
- `NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY`
- `IMAGEKIT_PRIVATE_KEY` (server-only)

After deployment, add the Vercel production and preview domains to Firebase Authentication's authorized domains. Certificate PDF/image exports fetch ImageKit files through the same-origin `/api/imagekit-media` route, avoiding browser canvas CORS restrictions. Deploy Firestore rules with `firebase deploy --only firestore:rules`.

## Member area and access

Public pages use the `(public)` route group and keep the public Navbar and Footer. Signed-in pages live in `(member)` and use a separate header and sidebar. The member routes are `/dashboard`, `/profile`, `/my-events`, `/my-certificates` and `/settings`; admin routes are under `/admin/**`. A Firebase ID token is exchanged at `/api/auth/session` for a five-day `httpOnly`, `sameSite=lax` cookie. Middleware checks for cookie presence; the server layout verifies the cookie and loads the member role. The server service account is required locally and on Vercel for cookie verification and role checks. Logout clears the cookie at `/api/auth/logout`.

To grant admin access, set the member's `users/{uid}.role` to `admin` or `lead` in Firestore. The UID `XvgBA2ImIDVf8444VvAhucvdFro1` is the configured superadmin. The existing Firestore rules were not changed in this route reorganization: member profile documents remain owner-scoped, certificate collections use the existing staff check, and public events remain read-only.

## Certificate admin

Open `/admin/certificates`, create a template, upload a PNG, JPG or WebP background (maximum 5 MB), then add and style token fields. Issue certificates individually or upload a CSV with `name,email,enrollmentNo,course,role`. Each certificate gets a sequential ID and a public page at `/certificates/{certId}`; share `/verify/{certId}` to verify its status.

Uploads are authorized by `/api/imagekit-auth`; the Firebase ID token and Firestore role are checked before admin upload credentials are issued. Deletion uses the admin-only `/api/imagekit-delete` route. Media uses the `/gdg-dbuu/certificate-templates`, `/gdg-dbuu/certificate-assets`, `/gdg-dbuu/fonts`, `/gdg-dbuu/profiles`, and `/gdg-dbuu/events` folders. Add browser uploads through `FileDropzone` and `uploadToImageKit`; render with `ImageKitImage`. See the [official ImageKit Next.js guide](https://imagekit.io/docs/integration/nextjs).

### Migrate existing Firebase Storage media

The migration script scans `certificateTemplates`, `certificates`, `users`, and `events`. Set the Firebase Admin and ImageKit variables in local `.env.local`.

Run `npm run migrate:storage-to-imagekit -- --dry-run` first. Dry run is also the default when no flag is passed. Review its counts, then run `npm run migrate:storage-to-imagekit -- --execute` to upload files and update Firestore references. The script is idempotent and leaves original Firebase Storage objects in place; remove them from the Firebase console after verifying the migrated references. Keep the Firebase Admin values configured locally for server-side session and role verification.

Email delivery requires a trusted server mail integration; it is not configured in this client-only setup.

## Firestore collections

- `events`: `title`, `date` (`YYYY-MM-DD`), `place`, `desc`, `tag`, `color`.
- `subscribers`: newsletter signups.
