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
- `NEXT_PUBLIC_SITE_URL` (canonical HTTPS URL used for certificate verification QR links)
- `FIREBASE_ADMIN_PROJECT_ID`
- `FIREBASE_ADMIN_CLIENT_EMAIL`
- `FIREBASE_ADMIN_PRIVATE_KEY` (server-only; paste the private key with `\\n` line breaks)
- `NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT` (for example, `https://ik.imagekit.io/<imagekit_id>`)
- `NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY`
- `IMAGEKIT_PRIVATE_KEY` (server-only)

After deployment, add the Vercel production and preview domains to Firebase Authentication's authorized domains. Certificate PDF/image exports fetch ImageKit files through the same-origin `/api/imagekit-media` route, avoiding browser canvas CORS restrictions. Deploy Firestore rules with `firebase deploy --only firestore:rules`.

## Member area and access

Public pages use the `(public)` route group and keep the public Navbar and Footer. Signed-in pages live in `(member)` and use a separate header and sidebar. The member routes are `/dashboard`, `/profile`, `/my-events`, `/my-certificates` and `/settings`; admin routes are under `/admin/**`. A Firebase ID token is exchanged at `/api/auth/session` for a five-day `httpOnly`, `sameSite=lax` cookie. Middleware checks for cookie presence; the server layout verifies the cookie and loads the member role. The server service account is required locally and on Vercel for cookie verification and role checks. Logout clears the cookie at `/api/auth/logout`.

GDG data is stored under `platforms/gdg/{collection}/{documentId}`. GDG profiles live in `platforms/gdg/users/{uid}` and access records in `platforms/gdg/userAccess/{uid}`. To grant admin access, update `platforms/gdg/userAccess/{uid}.organizations.gdg.role` to `admin` or `lead` with Firebase Admin or the protected admin UI. The UID `XvgBA2ImIDVf8444VvAhucvdFro1` remains the configured superadmin. The future shared identity location is `platforms/globalUsers/{uid}`; this migration does not create or populate it. AWS SBGL remains separate at a future `platforms/awsSbgl/` namespace. Deploy rules manually with `firebase deploy --only firestore:rules` after reviewing the change.

### Firestore platform migration

The migration copies existing records into organization paths and keeps source
collections intact. It preserves document IDs, nested collections, timestamps,
and references. A differing destination is reported and left untouched.
Configure the Firebase Admin values in `.env.local`, then run:

```bash
npm run migrate:firestore-platforms -- --dry-run
npm run migrate:firestore-platforms -- --execute
npm run migrate:firestore-platforms -- --verify
```

Dry-run is read-only. Execute is a separate explicit command. Verification
reports source and destination counts, IDs, values, nested collections, and
conflicts. Reports are written under the ignored `reports/` directory. Resolve
all conflicts and coordinate a quiet write window before deploying the new app
and rules. The script never deletes source records. To roll back, redeploy the
previous app and rules; old collections remain available. Reconcile writes
made after cutover before attempting a later forward migration.

Members can use `/settings` to manage notification, privacy and member-area preferences. These values are stored under `platforms/gdg/users/{uid}.settings`; newsletter changes also synchronize with the newsletter subscription record. Account deletion and personal data export are not currently available from Settings. Certificates remain separate event records and are not deleted with a member profile.

## Certificate admin

Open `/admin/certificates`, create a template, upload a PNG, JPG or WebP background (maximum 5 MB), then add and style token fields. The issuer adds a verification QR to every newly issued certificate; CSV imports accept `name,email,enrollmentNo,course,branch,year,role,achievement`. A scanned QR opens `/verify/{certId}?k={token}`. Typing an ID at `/verify` shows validity, event, role, date and recipient initials only.

When the recipient's `settings.privacy.certificatesViewableByLink` is enabled (the default), a valid QR link may show their name, college, course, branch, event title/type/date/venue, role, achievement, issuer, certificate ID, issue date/status, and masked email/enrollment number. Full email, phone, enrollment number and year are never shown publicly. Members can turn link visibility off in Settings; this leaves only initials and the minimal validity details. Certificate verification reads data through Firebase Admin server code; Firestore client reads are limited to the owner and certificate staff. QR tokens are random, URL-safe secrets stored on the certificate record and compared in constant time. Revoke a certificate from `/admin/certificates`; use **Regenerate QR** to invalidate prior QR codes and download a replacement QR image.

Certificate issue/verification needs `NEXT_PUBLIC_SITE_URL` set to the canonical HTTPS site URL (localhost is allowed in development). Firebase Admin service-account values must be configured in local `.env.local` and Vercel. New certificates store a complete recipient/event/issuer record, template snapshot, public-field allowlist, token, status, scan stats and version. Existing certificate documents without tokens cannot use QR detail verification; use **Reissue** in the admin list to create a replacement with a new ID/token, or migrate them with new tokens and replace their printed QR images. Scans are stored in `platforms/gdg/certificates/{certId}/scans/{scanId}` and include only a browser family, optional country and daily HMAC-hashed IP. No composite Firestore indexes are required. The rate-limit collection `platforms/gdg/certificateVerifyLimits` writes an `expiresAt` timestamp; enabling Firestore TTL on that field lets Firebase clean up expired rate-limit documents.

Uploads are authorized by `/api/imagekit-auth`; the Firebase ID token and Firestore role are checked before admin upload credentials are issued. Deletion uses the admin-only `/api/imagekit-delete` route. Media uses the `/gdg-dbuu/certificate-templates`, `/gdg-dbuu/certificate-assets`, `/gdg-dbuu/fonts`, `/gdg-dbuu/profiles`, and `/gdg-dbuu/events` folders. Add browser uploads through `FileDropzone` and `uploadToImageKit`; render with `ImageKitImage`. See the [official ImageKit Next.js guide](https://imagekit.io/docs/integration/nextjs).

### Migrate existing Firebase Storage media

The migration script scans `certificateTemplates`, `certificates`, `users`, and `events`. Set the Firebase Admin and ImageKit variables in local `.env.local`.

Run `npm run migrate:storage-to-imagekit -- --dry-run` first. Dry run is also the default when no flag is passed. Review its counts, then run `npm run migrate:storage-to-imagekit -- --execute` to upload files and update Firestore references. The script is idempotent and leaves original Firebase Storage objects in place; remove them from the Firebase console after verifying the migrated references. Keep the Firebase Admin values configured locally for server-side session and role verification.

Email delivery requires a trusted server mail integration; it is not configured in this client-only setup.

### Member certificates

Members can open **My certificates** from the signed-in member area at `/my-certificates`. The page lists certificates attached to their account and links to their full certificate and verification page. Certificate images and their QR tokens are available to the owner and staff; public verification is through the token-aware `/verify` route. Certificates issued before account signup must be linked by an administrator by attaching the member UID to the certificate record; automatic email matching is not yet enabled.

## Firestore collections

- `platforms/gdg/events`: new records use `title`, unique `slug`, `summary`, `description`, `type`, `tags`, `startAt`, `endAt`, `timeZone`, `mode`, optional `venue`/`online`, ImageKit `cover`, `registration`, `counts`, `status` and `featured`. Older records may still use `date`, `place`, `desc`, `tag`, `color`.
- `platforms/gdg/events/{eventId}/registrations/{uid}`: member registration, status, profile snapshot, answers and check-in fields. A UID document key prevents duplicate registrations.
- `platforms/gdg/events/{eventId}/activity/{activityId}`: admin create, edit, publish and status actions.
- `platforms/gdg/subscribers`: newsletter signups.

## Event administration and registration

Admins and leads manage events at `/admin/events`. Create a draft, upload a cover to the `/gdg-dbuu/events` ImageKit folder, then publish. Public event pages use `/events/[slug]`; members can register from there and see their registrations at `/my-events`. Registration checks authentication, event dates, eligibility, capacity and waitlist availability inside a Firestore transaction. Cancelling a registration promotes the oldest waitlisted member when a place opens. Admin check-in is available in the event's Registrations page and records attendance in `platforms/gdg/users/{uid}.eventsAttended`.

The `dbuu_only` eligibility option currently checks `@dbuu.ac.in`; change the domain in `src/app/api/events/[id]/register/route.ts` if DBUU uses a different student email domain. A composite Firestore index is needed for waitlist promotion: collection `registrations`, fields `status` ascending and `registeredAt` ascending. Member registrations also use a collection-group equality query on `uid` (single-field index).

Event rules now allow public reads only for published, completed or cancelled event documents; admins/leads can manage event documents, and users can only read/create/cancel their own registration. Capacity and waitlist are enforced by the server transaction because Firestore client rules cannot safely maintain aggregate counts.

This initial event feature does not yet include gallery/reordering, speaker and agenda editing, custom registration questions, certificate auto-issuance, QR check-in, or registration email delivery. Certificate issuance remains available through the existing certificate admin flow.

## Newsletter mail setup

All newsletter mail is sent server-side through Nodemailer and Gmail SMTP. Copy the mail variables from `.env.example` into `.env.local` and Vercel's Project Settings ? Environment Variables. Set `NEWSLETTER_SECRET` to a random secret of at least 32 characters and `NEXT_PUBLIC_SITE_URL` to the canonical site URL. Gmail SMTP uses the Gmail address as the visible sender; use a dedicated club account, ideally Google Workspace on the college domain, rather than a personal account.

To create `GMAIL_APP_PASSWORD`, enable 2-Step Verification on the dedicated Google account, then create an App Password in Google Account security. Put its 16-character value in `GMAIL_APP_PASSWORD`; never commit credentials. Gmail limits vary by account: Google's current published figures are generally 500 messages/day for personal Gmail and 2,000/day for most Workspace accounts, with lower limits possible for new or restricted accounts. This app defaults to a 400-message daily cap and reserves quota for confirmation and welcome mail too. Gmail can throttle or suspend senders for high volume or poor recipient quality. Send only to people who opted in, ramp volume gradually, and remove hard bounces. Gmail SMTP keeps the Gmail address visible as sender.

Vercel Cron may call the protected campaign processor at `/api/cron/send-campaigns`; configure `CRON_SECRET` in Vercel and use this entry in `vercel.json` when campaign batching is enabled:

```json
{
  "crons": [{ "path": "/api/cron/send-campaigns", "schedule": "*/15 * * * *" }]
}
```

Deploy Firestore security updates with `firebase deploy --only firestore:rules`. Subscriber, campaign, mail quota and mail settings data must be accessed through staff-only server code. Newsletter signup, confirmation and unsubscribe are handled by server routes and signed links.

## Member administration

The first admin is bootstrapped from `src/lib/admin-access.ts` (`SUPERADMIN_UID`); keep that UID restricted to the chapter owner. Firebase Admin actions require the service account fields in `.env.local` and Vercel (`FIREBASE_ADMIN_PROJECT_ID`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PRIVATE_KEY`) and the service account needs the Firebase Authentication and Firestore permissions used by Admin SDK. Admin and lead roles can manage members; only admins can grant or remove lead/admin roles. Roles are read from Firestore on each member request, so role changes take effect on the next request without waiting for an old session to expire. Suspended users are disabled in Firebase Auth and blocked in member page/API authorization.

Manage the public team from `/admin/members/team`. Visible `teamMembers` records replace the sample team on `/team`; when the collection is empty or Firestore is unavailable, the sample fallback remains. Team cards link to `/team/[slug]` and open in a modal from the team grid. Use a unique lowercase slug; the editor checks it before save. Choose one of six circle colors and one of six curved-label positions to vary the grid. Upload a square ImageKit portrait with the face centered, at least 600 × 600 px and no larger than 2 MB; adjust the focal point if needed. Add skills, member-since date, social links and an email only when public contact is permitted. The editor previews the card. Existing team documents receive safe display defaults for missing `slug` and `color`; saving an entry writes the new fields. No rules change is needed because public server reads are filtered to visible records and client reads remain staff/visible-only. After changing rules or indexes, deploy with `firebase deploy --only firestore:rules,firestore:indexes`.

## Site appearance

The public site and signed-in member area support Light, Dark and System themes.
System is the default. The theme is applied before first paint, saved in
`localStorage` for visitors, and synchronized to
`platforms/gdg/users/{uid}.settings.preferences.theme` for signed-in members. Change colors in
the semantic CSS variables at the top of `src/app/globals.css`; component styles
should use utilities such as `bg-paper`, `bg-card`, `text-ink`, `text-mute`,
`border-line` and the Google brand tokens. Certificate artwork and QR codes
remain unchanged, and email templates keep their own colors.

## Troubleshooting a 500 on Vercel

Open **Project**, then **Logs**, then **Runtime Logs**; filter to errors and inspect the first
failing request and stack trace. Check the error code and dependency path before
changing application code. Confirm the deployment reached **Ready**, then test
`/`, `/about`, `/events`, `/login` and `/api/health`. The health endpoint reports
only `{ ok: true }` and does not reveal environment configuration.

Environment variables are read through `src/lib/env.ts`. Confirm the variables
needed by the affected feature are configured for the Vercel Production
environment, then redeploy so public `NEXT_PUBLIC_*` values are included in the
build. Check Runtime Logs again after redeploy. Firebase sign-in also requires
the production domain in Firebase Authentication's authorized domains.
