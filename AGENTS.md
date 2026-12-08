<!-- BEGIN:nextjs-agent-rules -->

This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in node_modules/next/dist/docs/ (resolved from this file's directory; in monorepos the next package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by next dev — verify at node_modules/next/dist/server/lib/generate-agent-files.js. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules --> <!-- BEGIN:nextjs-agent-upgrade -->

Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during next dev or next build are part of the experimental.agentUpgrade workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade --> <!-- Everything below is project-specific and safe to edit. Keep it outside the managed blocks above. -->

Project: GDG on Campus DBUU

Official website for the Google Developer Group (GDG) on Campus chapter at DBUU. Led by the chapter Lead (the project owner).

Source of truth for framework rules
Follow the official docs only: https://nextjs.org/docs
Before writing code, read the matching guide in node_modules/next/dist/docs/ (see the managed block above). If the local docs and this file disagree, the local docs win.
Use the App Router (src/app). Do not add a pages/ directory.
Stack
Layer Choice
Framework Next.js (App Router, TypeScript)
Styling Tailwind CSS v4 (@import "tailwindcss" and @theme in src/app/globals.css, no tailwind.config.js)
Backend Firebase Authentication/Firestore; ImageKit for uploaded media
Font Outfit via next/font/google (CSS variable --font-outfit)
Commands
bash
npm install # install dependencies
npm run dev # start dev server at http://localhost:3000
npm run build # production build (only when explicitly asked)
npm run start # serve the production build
npm run lint # lint
Environment variables

Copy .env.example to .env.local. Never commit .env.local.

NEXT_PUBLIC_FIREBASE_API_KEY
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
NEXT_PUBLIC_FIREBASE_PROJECT_ID
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID
NEXT_PUBLIC_FIREBASE_APP_ID
NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT
NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY
IMAGEKIT_PRIVATE_KEY (server only; never expose to client code)
FIREBASE_ADMIN_PROJECT_ID (server only)
FIREBASE_ADMIN_CLIENT_EMAIL (server only)
FIREBASE_ADMIN_PRIVATE_KEY (server only; newline-escaped private key)

Firebase web keys are public by design. Access is controlled by Firestore security rules, not by hiding keys.

Pages and routes
Route File Type Purpose
/, /about, /events, /faq, /newsletter, /team, /login src/app/(public)/... Public pages and Google sign-in
/dashboard, /profile, /my-events, /my-certificates, /settings src/app/(member)/... Member pages; server session required
/admin/** src/app/(member)/admin/... Lead/admin pages; server role required
/api/** src/app/api/... Route handlers; each private handler verifies auth itself
/admin/events, /admin/events/new, /admin/events/[id] Event list, create and edit (admin/lead)
/admin/events/[id]/registrations Registration search, check-in and CSV export (admin/lead)
/events/[slug] Public event detail and registration

`src/app/layout.tsx` owns the document, font and metadata. Public pages use `(public)/layout.tsx` for Navbar, `<main>` and Footer; member pages use `(member)/layout.tsx` for the authenticated member shell.

Folder structure
src/
├─ app/
│ ├─ layout.tsx root layout, font, metadata (title template)
│ ├─ (public)/ public routes with Navbar and Footer
│ ├─ (member)/ protected member/admin routes with MemberShell
│ ├─ api/ route handlers
│ ├─ globals.css Tailwind import, brand theme tokens, focus and reduced-motion rules
├─ components/
│ ├─ Navbar.tsx client component (usePathname, mobile toggle)
│ ├─ Footer.tsx includes four-color strip
│ ├─ Brackets.tsx the four-color </> logo mark (SVG)
│ └─ PageHead.tsx shared page header (title + subtitle)
└─ lib/
├─ firebase.ts Firebase init, exports `db` and `auth`
└─ data.ts fallback events, team, FAQ, color class maps
Design system

Semantic colors are defined in `src/app/globals.css` as CSS variables and exposed
to Tailwind through `@theme inline`. Use semantic tokens; never hard-code colors
or add one-off `dark:` styles in components.

| Token                                 | Light                    | Dark                     | Use                       |
| ------------------------------------- | ------------------------ | ------------------------ | ------------------------- |
| paper                                 | `#fff`                   | `#131314`                | Page background           |
| wash                                  | `#f8f9fa`                | `#1b1c1e`                | Soft sections             |
| card                                  | `#fff`                   | `#1f2022`                | Cards, menus and controls |
| ink                                   | `#202124`                | `#e8eaed`                | Main text                 |
| mute                                  | `#5f6368`                | `#9aa0a6`                | Secondary text            |
| line                                  | `rgb(0 0 0 / .10)`       | `rgb(255 255 255 / .12)` | Borders and dividers      |
| gblue                                 | `#1a73e8`                | `#8ab4f8`                | Links and primary actions |
| gred                                  | `#d93025`                | `#f28b82`                | Errors and accents        |
| gyellow                               | `#fbbc04`                | `#fdd663`                | Highlights                |
| ggreen                                | `#188038`                | `#81c995`                | Success and status        |
| on-blue / on-red / on-yellow / on-ink | contrast-safe foreground | contrast-safe foreground | Text on solid fills       |

Principles

White and light-grey base, with the four Google colors used as small accents. Do not fill large areas with all four at once.
One memorable element: the Brackets mark. Do not add more decorative effects around it.
Sentence case everywhere. Buttons say what they do ("Join the community", "Subscribe").
Rounded shapes: pills for buttons, rounded-2xl for cards.
Keep line length under about 80 characters (max-w-\* on paragraphs).
The site theme is controlled by `ThemeProvider` and `ThemeToggle` with Light,
Dark and System choices. The default is System. Add theme-aware UI using the
semantic tokens; certificates, QR codes and email templates never follow the
site theme. Certificate preview canvases stay white.

Accessibility floor (do not regress)

Visible keyboard focus (:focus-visible in globals.css).
prefers-reduced-motion respected.
Form inputs have labels; status messages use role="status" or role="alert".
Mobile-first, works down to 360px width.
Firebase

Collections

events

title: string
date: string // YYYY-MM-DD
place: string
desc: string
tag: string // Workshop, Hackathon, Talk...
color: "blue" | "red" | "yellow" | "green"

New event documents use `src/lib/events.ts`: slug, summary, description, type,
tags, startAt/endAt timestamps, mode, cover, registration settings and counts.
`events/{eventId}/registrations/{uid}` stores one member registration per event.
`events/{eventId}/activity/{activityId}` stores admin event activity.

subscribers

email: string
createdAt: timestamp (serverTimestamp)

Suggested Firestore rules

rules_version = '2';
service cloud.firestore {
match /databases/{database}/documents {
match /events/{id} { allow read: if certificateStaff() || resource.data.status in ['published', 'completed', 'cancelled']; allow write: if certificateStaff(); }
match /events/{id}/registrations/{uid} { owner can create/read/cancel; certificateStaff can read/update; }
match /subscribers/{id} { allow create: if request.resource.data.email is string; allow read, update, delete: if false; }
}
}

Use `/admin/events` to manage events. Registration count and waitlist changes happen in the server transaction handler.

Auth: Google provider only. Enable it in Firebase console, Authentication, Sign-in method. Add the production domain under Authorized domains.

The app uses route groups: `src/app/(public)` contains public pages and its Navbar/Footer layout; `src/app/(member)` contains all signed-in pages and a separate member layout. Member URLs are `/dashboard`, `/profile`, `/my-events`, `/my-certificates`, and `/settings`; administrative URLs remain `/admin/**`. Every private page belongs inside `(member)`. The member layout verifies the Firebase Admin session cookie and loads the user's Firestore role. Admin pages also require `admin` or `lead`. Use the shared helpers in `src/lib/auth/server.ts` (`requireUser`, `requireRole`) instead of duplicating cookie checks. `/api/auth/session` creates a five-day httpOnly session cookie after checking a Firebase ID token, and `/api/auth/logout` clears it. Every new private API handler must check the session cookie or a Firebase ID token itself; a page guard does not protect APIs.

Media uploads use ImageKit. Browser uploads must go through `FileDropzone` and `src/lib/imagekit/upload.ts`; never add a Firebase Storage import or a Firebase Storage bucket setting. Keep `IMAGEKIT_PRIVATE_KEY` server-only. The `/api/imagekit-auth` route verifies Firebase ID tokens and staff roles before signing short-lived uploads; `/api/imagekit-delete` is staff-only. Use the approved folders under `/gdg-dbuu/`. Existing media records can be migrated with `npm run migrate:storage-to-imagekit -- --dry-run`; this script requires Firebase Admin credentials locally.

Folder structure and reusability rules

Always keep the folder structure clean and consistent. Before creating anything new, follow these steps in order:

Search first. Look in src/components/ and src/lib/ for an existing component, helper or constant that already does the job. If one exists, use it. Do not write a duplicate.
Extend, don't copy. If an existing component almost fits, add a prop or variant to it instead of copying it into a new file.
Create a reusable component when the UI can repeat. If a piece of UI looks like it will be used on more than one page, or appears more than once on a page (cards, buttons, section headers, form fields, badges, list rows), build it as a reusable component in src/components/ with typed props. Do not paste the same markup into several pages.
Keep one-off UI local. If a piece of UI is used in exactly one place and is unlikely to repeat, keep it in that page file.
No hard-coded content in components. Pass content in through props. Shared copy and sample data go in src/lib/data.ts.

Where things go

Kind of file Location
Pages, layouts, route metadata src/app/<route>/page.tsx
Reusable UI used on 2 or more pages src/components/
UI used only by one route (not reusable) src/app/<route>/\_components/ (underscore folder, not routable)
Firebase, helpers, constants, types src/lib/
Static files (images, icons) public/

Naming

Components: PascalCase.tsx, one component per file, default export.
Helpers and data: camelCase.ts.
Route folders: lowercase, hyphenated (/past-events).

Candidates for extraction already in the code (turn these into shared components the next time you touch them):

EventCard (events page and home list)
Button and ButtonLink (primary, outline, and yellow-on-dark variants)
SectionHeading (title plus link)
MemberCard (team page)
FormField (labelled input with status message)
Conventions for contributors and AI agents
Follow the reusability rules above before adding any new file.
Server Components by default. Add "use client" only for state, effects, event handlers or browser APIs (currently: Navbar, newsletter, login).
Use the @/ alias for imports from src.
Keep Firebase Web SDK initialization in src/lib/firebase.ts; import client db or auth from there. Firebase Admin initialization and session verification live in src/lib/auth/server.ts and must stay server-only.
Put shared copy and placeholder content in src/lib/data.ts. Real event data belongs in Firestore.
Per-page metadata via export const metadata; the title template is set in the root layout.
Use next/link for internal links and next/image for images. Do not use raw <a> or <img> for internal navigation or local images.
No localStorage for anything security-related. The member sidebar may store its visual collapse preference by UID; authorization always uses verified session cookies and Firestore roles.
Do not run npm run build unless the user explicitly tells you to. Use npm run dev and npm run lint instead. Vercel runs the build on deploy.
Do not edit the managed blocks at the top of this file by hand.
Placeholders to replace before launch
[ ] Team names and roles in src/lib/data.ts (the Lead first)
[ ] Sample events (move to Firestore) and FAQ answers
[ ] Team photos (add a photo field and use next/image)
[ ] Real social links (GitHub, Instagram, LinkedIn, Discord) in Footer
[ ] Official GDG on Campus chapter page link and Google branding check
[ ] Favicon and Open Graph image in src/app
Roadmap ideas
Event gallery, rich registration questions, QR check-in and certificate auto-issuance
Members-only area for resources and recordings
Blog or past-event gallery
Deploy on Vercel or Firebase Hosting, add analytics

Event routes: `/admin/events`, `/admin/events/new`, `/admin/events/[id]`,
`/admin/events/[id]/registrations`, `/events/[slug]`, and `/my-events`.
Event records are described in `src/lib/events.ts`; registrations live at
`events/{eventId}/registrations/{uid}` and activity at
`events/{eventId}/activity/{activityId}`. Deploy the updated rules with
`firebase deploy --only firestore:rules`.

Newsletter operations: `/admin/subscribers` is staff-only under `(member)`; subscriber reads and mutations use Admin SDK server actions in its route folder. Public newsletter endpoints are under `src/app/api/newsletter/`; signed token and subscription helpers are under `src/lib/mail/`. All mail must pass through `src/lib/mail/send.ts`. Never import Nodemailer or read SMTP credentials in client code. Firestore collections `subscribers`, `campaigns`, `mailQuota`, and `mailSettings` are admin/lead only; public rate-limit records are server-only. The newsletter member preference endpoint verifies the session cookie and updates the hashed-email subscriber record.

Member administration: routes `/admin/members`, `/admin/members/[uid]`, and `/admin/members/team` live inside `(member)` and require admin/lead roles. Use server actions in the members route and re-check `requireRole` for every sensitive write. Roles and suspended status are authoritative in `users/{uid}` and are read on every member request; never trust UI state. Suspended profiles are blocked by `requireUser`, verified request users, and ImageKit auth. Private notes are in `users/{uid}/adminNotes`, audit entries in append-only `auditLog`, and public team cards in `teamMembers`. Member self-edits cannot modify role/status/suspension or attendance/certificates under Firestore rules. Team photos upload via `uploadToImageKit` to `/gdg-dbuu/team`.

The public team directory is `/team` with direct profile pages at `/team/[slug]`. The `@modal` parallel slot and `(.)[slug]` intercepting route open profiles over the directory; `@modal/default.tsx` returns `null`. Use `src/lib/team.ts` for public types and normalization and `src/lib/team.server.ts` for cached Admin SDK reads with sample fallback. Round team portraits use `src/components/TeamCard.tsx` and `src/components/CurvedLabel.tsx`; labels must never sit inside an `overflow-hidden` parent. Keep clipping on the photo circle only. Team records can include unique `slug`, `color`, `labelPosition`, `photoFocus`, `skills`, `memberSince`, `email`, and `showEmail`. Public profile lookup must filter out hidden entries. Firestore rules already limit public client reads to visible records and writes to staff; do not weaken them.

Certificate member pages live at `/my-certificates` and `/my-certificates/[certId]` inside `(member)`. Read certificate records from `certificates` using server Admin SDK code after `requireUser()`; detail routes must return `notFound()` for records not owned by the signed-in UID. The member list filters by `recipientUid` and sorts the member's results by `createdAt` on the server to avoid a composite-index dependency. All certificate previews, QR drawing, PNG and PDF rendering must use `src/lib/certificates/render.ts`; do not create a second renderer. New issuance runs through `/api/certificates/issue`, which requires admin/lead, a configured `NEXT_PUBLIC_SITE_URL`, and stores a full immutable record and template snapshot. Verification lives at `/verify` and `/verify/[certId]`, reads with Firebase Admin only, uses a constant-time token comparison, and hides details unless the valid QR token is present and the recipient allows link visibility. Certificate QR tokens and scan records are never publicly readable; scans live under `certificates/{certId}/scans/{scanId}` and can only be read by certificate staff. Deploy certificate rule changes with `firebase deploy --only firestore:rules`.

Certificate documents store `certId`, `token`, `status`, nested `recipient`, `eventRecord`, `role`, `achievement`, `issuerRecord`, `issuedAt`, `issuedBy`, `templateId`, `templateSnapshot`, `publicFields`, `stats.scans`, `stats.lastScannedAt`, and `version`; replacement records can add `supersedes`. `recipient` stores UID/name/email/enrollment/course/branch/year/college, but public verification only shows the allowlisted fields and masks email and enrollment. Public defaults are recipient name/college/course/branch, event title/type/date/venue, role/achievement, issuer name/designation, certificate ID, issue date/status, and masked email/enrollment. Member link-visibility preference can reduce this to initials and validity basics. Scan records store timestamp, source, result, optional country, short browser family and a daily HMAC IP hash; never store the raw IP, full user agent, token or personal details in scan logs. Firestore rules deny public `certificates` reads and all client `scans` writes. New QR fields use a white quiet zone and dark high-contrast modules; keep the QR rendering in `render.ts`.

The `/settings` route is inside `(member)`. Persist member settings under `users/{uid}.settings` and use `src/lib/settings.ts` (`UserSettings`, `defaultSettings`, `getSettings`) for the typed shape and defaults. `settings.preferences.theme` is `light`, `dark` or `system`. Each settings write must re-check the session with `requireUser()` and validate known keys. Firestore user rules permit the `settings` field only with the documented nested keys and types; member role, status, attendance, certificates and source remain protected.

Environment variables must be read only through `src/lib/env.ts`. Keep public values in `clientEnv`; access server-only values through `serverEnv` or `requiredServerEnv` from server code. Never expose server values to client bundles.

Keep `src/app/error.tsx` and `src/app/global-error.tsx` as branded recovery boundaries with a retry action and no stack traces or environment values. `src/app/not-found.tsx` provides the shared not-found page. Public health checks at `/api/health` return only `{ ok: true }`; do not reveal environment values or configuration details there.
