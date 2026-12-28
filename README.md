# GDG on Campus DBUU

The official community website for the Google Developer Group on Campus chapter
at Dev Bhoomi Uttarakhand University. The site includes public chapter pages,
member accounts, event registration, member and team administration, invitations,
newsletter operations, and certificates.
## 💖 Support My Work

If you find my projects useful, consider supporting my open-source work.

[![Sponsor](https://img.shields.io/badge/Sponsor-GitHub-EA4AAA?logo=githubsponsors)](https://github.com/sponsors/RiteshMaury97)
## Table of contents

- [Overview](#overview)
- [Technology](#technology)
- [Features](#features)
- [Routes](#routes)
- [Roles and access](#roles-and-access)
- [Local development](#local-development)
- [Environment variables](#environment-variables)
- [Architecture and folders](#architecture-and-folders)
- [Authentication and member onboarding](#authentication-and-member-onboarding)
- [Central sign-in and Redis sessions](#central-sign-in-and-redis-sessions)
- [Invitations](#invitations)
- [Events and registration](#events-and-registration)
- [Team directory and member administration](#team-directory-and-member-administration)
- [Certificates](#certificates)
- [Offer letters and required documents](#offer-letters-and-required-documents)
- [Team tasks and personal todos](#team-tasks-and-personal-todos)
- [Newsletter and email](#newsletter-and-email)
- [Profiles, settings, and appearance](#profiles-settings-and-appearance)
- [Media uploads](#media-uploads)
- [Firestore data model](#firestore-data-model)
- [Security rules and operational commands](#security-rules-and-operational-commands)
- [Deployment](#deployment)
- [Troubleshooting](#troubleshooting)
- [Known boundaries](#known-boundaries)

## Overview

The public site helps students discover the chapter, its team, events, and
newsletter. Signed-in members get a private dashboard, profile, event history,
certificates, and account settings. Authorized staff get tools to manage the
public team, members, events, invitations, certificates, newsletter, and site
reference data.

The project uses the Next.js App Router. Public and member pages have separate
layouts, and sensitive page and API operations verify the Firebase session on
the server. Firestore is accessed from the browser only where its rules allow;
administrative and security-sensitive writes use server operations with the
Firebase Admin SDK.

## Technology

| Area               | Technology                                                                  |
| ------------------ | --------------------------------------------------------------------------- |
| Application        | Next.js 15 App Router, React 19, TypeScript                                 |
| Styling            | Tailwind CSS v4 and semantic theme tokens                                   |
| Authentication     | Firebase Authentication (Google and password accounts)                      |
| Database           | Cloud Firestore, accessed with Firebase Web and Admin SDKs                  |
| Media              | ImageKit browser uploads with server-signed authorization                   |
| Email              | Nodemailer with Gmail SMTP, configured through server environment variables |
| Certificate output | Shared canvas renderer, QR codes, PNG and PDF export                        |
| Hosting            | Vercel or another compatible Next.js host                                   |

## Features

- Responsive public home, about, contact, FAQ, event, newsletter, and team pages.
- Google sign-in and password-based registration, invitation acceptance, and
  password reset.
- Private member dashboard, profile, event history, certificates, and settings.
- Staff event authoring, publication, registration search, check-in, and CSV
  export.
- Public team directory with profile pages and modal navigation.
- Member-editable professional profiles with LinkedIn profile links, explicit
  section visibility, projects, achievements, expertise, and education.
- Searchable staff profile readiness view with team-group scope for leads.
- Staff member directory, role and suspension management, private notes, and
  central activity history.
- Invitation links restricted to existing visible public team records.
- Newsletter signup, email confirmation, unsubscribe, campaigns, and subscriber
  administration.
- Certificate templates, issuance, member downloads, QR verification, and
  privacy-aware public results.
- ImageKit uploads for approved media types and folders.
- Light, Dark, and System themes.

## Routes

Route groups in parentheses are filesystem organization and are not part of the
URL.

### Public pages

| URL                        | Purpose                                                         |
| -------------------------- | --------------------------------------------------------------- |
| `/`                        | Chapter landing page                                            |
| `/about`                   | Chapter information                                             |
| `/contact`                 | Contact form                                                    |
| `/events`                  | Published event directory                                       |
| `/events/[slug]`           | Public event details and registration entry point               |
| `/faq`                     | Frequently asked questions                                      |
| `/team`                    | Visible public team directory                                   |
| `/team/[slug]`             | Public team member profile; opens as a modal from the directory |
| `/team/profile`            | Redirects to the signed-in profile editor                       |
| `/team/members`            | Redirects to the public team directory                          |
| `/team/members/[memberId]` | Redirects to the public team member profile                     |
| `/newsletter`              | Newsletter signup                                               |
| `/newsletter/confirm`      | Subscription confirmation result                                |
| `/newsletter/unsubscribe`  | Unsubscribe flow                                                |
| `/login`                   | Sign in                                                         |
| `/register`                | Account registration                                            |
| `/forgot-password`         | Request a password reset                                        |
| `/reset-password`          | Complete a password reset                                       |
| `/invite/accept`           | Validate and accept an invitation link                          |
| `/verify`                  | Certificate lookup                                              |
| `/verify/[certId]`         | Certificate verification and optional QR-token details          |
| `/certificates/[id]`       | Certificate view route                                          |

### Member pages

All member pages require a valid server-verified session. Profile onboarding
must be completed before a newly invited member receives normal member access.

| URL                          | Purpose                                                |
| ---------------------------- | ------------------------------------------------------ |
| `/dashboard`                 | Member home and shortcuts                              |
| `/profile`                   | Profile details and allowed personal profile edits     |
| `/my-events`                 | The member's event registrations                       |
| `/my-certificates`           | The member's certificates                              |
| `/my-certificates/[certId]`  | Owned certificate detail and downloads                 |
| `/settings`                  | Member preferences, privacy, and notification settings |
| `/team/documents`            | Required policy and offer acceptance checklist         |
| `/team/offer-letter`         | Personal offer letter history and PDF download         |
| `/team/privacy-policy`       | Current published team privacy document                |
| `/team/terms-and-conditions` | Current published team terms                           |
| `/team/tasks`                | Official tasks assigned to you                         |
| `/team/tasks/[taskId]`       | Assignment workflow, discussion, and submissions       |
| `/team/todo`                 | Private personal todo list                             |
| `/team/productivity`         | Personal task and todo status overview                 |

### Staff pages

Staff pages are under `/admin/**`. Role checks happen on the server; hiding a
navigation link is not an authorization control.

| URL                                  | Purpose                                              | Access                                        |
| ------------------------------------ | ---------------------------------------------------- | --------------------------------------------- |
| `/admin/activity`                    | Central audit activity                               | Admin                                         |
| `/admin/contact`                     | Staff contact inbox                                  | Lead or admin                                 |
| `/admin/certificates`                | Certificate list and template management             | Lead or admin                                 |
| `/admin/certificates/templates/new`  | Create a certificate template                        | Lead or admin                                 |
| `/admin/certificates/templates/[id]` | Edit a certificate template                          | Lead or admin                                 |
| `/admin/certificates/issue`          | Issue certificates                                   | Lead or admin                                 |
| `/admin/events`                      | Event list and status management                     | Lead or admin                                 |
| `/admin/events/new`                  | Create an event                                      | Lead or admin                                 |
| `/admin/events/[id]`                 | Edit an event                                        | Lead or admin                                 |
| `/admin/events/[id]/registrations`   | Search, check in, and export registrations           | Lead or admin                                 |
| `/admin/invitations`                 | Invite eligible public team members and manage links | Configured superadmin                         |
| `/admin/documents`                   | Manage legal versions and track member consent       | Configured superadmin                         |
| `/admin/offer-letters`               | Manage templates and issue member offers             | Configured superadmin                         |
| `/admin/tasks`                       | Create, assign, edit, and review team tasks          | Team lead or superadmin                       |
| `/admin/productivity`                | Team task and workload overview                      | Team lead or superadmin                       |
| `/admin/members`                     | Member directory and member administration           | Lead or admin                                 |
| `/admin/members/[uid]`               | Member detail, status, role, and private notes       | Lead or admin                                 |
| `/admin/members/team`                | Manage public team entries                           | Lead or admin                                 |
| `/admin/member-profiles`             | Search profile readiness and LinkedIn link status    | Lead or admin; leads see their own team group |
| `/admin/master-data`                 | Manage shared form choices                           | Lead or admin                                 |
| `/admin/subscribers`                 | Subscriber and campaign operations                   | Lead or admin                                 |

### API routes

API route handlers perform their own authentication and authorization. A page
guard does not protect an API route.

| Area            | Routes                                                                                                           |
| --------------- | ---------------------------------------------------------------------------------------------------------------- |
| Authentication  | `/api/auth/session`, `/api/auth/logout`, `/api/auth/password-reset/request`, `/api/auth/password-reset/complete` |
| Events          | `/api/events/[id]/register`                                                                                      |
| Invitations     | `/api/invitations/validate`, `/api/invitations/send-code`, `/api/invitations/redeem`                             |
| Profile         | `/api/profile/update`, `/api/profile/onboarding/complete`, `/api/profile/delete`                                 |
| Certificates    | `/api/certificates/issue`, `/api/certificates/[certId]/regenerate-token`                                         |
| Documents       | `/api/documents/accept`                                                                                          |
| Newsletter      | `/api/newsletter/subscribe`, `/api/newsletter/unsubscribe`, `/api/newsletter/member`                             |
| Media and fonts | `/api/imagekit-auth`, `/api/imagekit-delete`, `/api/imagekit-media`, `/api/fonts`                                |
| Other           | `/api/contact`, `/api/health`                                                                                    |

## Roles and access

Roles are stored in Firestore under `platforms/gdg/userAccess/{uid}` and
evaluated on each protected request. The current role set is `member`, `core`,
`lead`, and `admin`.

| Role                  | General access                                                                                    |
| --------------------- | ------------------------------------------------------------------------------------------------- |
| Member                | Member pages and own records                                                                      |
| Core                  | Member pages and own records; role-specific capabilities may be added by staff policy             |
| Lead                  | Member pages and staff tools for events, members, certificates, team, master data, and newsletter |
| Admin                 | Lead tools plus central activity and admin-only operations                                        |
| Configured superadmin | Invitation management and initial access owner                                                    |

Admin and lead roles are not granted by client-side profile edits. Staff role
changes use protected server actions. The configured superadmin UID is currently
declared in `src/lib/admin-access.ts`; keep that account restricted to the
chapter owner.

## Local development

### Prerequisites

- Node.js supported by the installed Next.js version.
- npm.
- Firebase project with Authentication and Firestore enabled.
- ImageKit account for uploads.
- Gmail SMTP credentials if mail delivery is needed locally.

### Setup

1. Install packages:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env.local` and fill in the values required by the
   features you intend to use. Never commit `.env.local`.

3. In Firebase Console, enable Firestore and the Google sign-in provider. Add
   local and deployed domains to Authentication's authorized domains.

4. Start the development server:

   ```bash
   npm run dev
   ```

5. Open [http://localhost:3000](http://localhost:3000).

### Project commands

| Command                                            | Purpose                                 |
| -------------------------------------------------- | --------------------------------------- |
| `npm run dev`                                      | Start the development server            |
| `npm run lint`                                     | Run ESLint                              |
| `npm test`                                         | Run invitation and profile policy tests |
| `npx tsc --noEmit`                                 | Check TypeScript types                  |
| `npm run build`                                    | Create a production build               |
| `npm run start`                                    | Serve a completed production build      |
| `npm run migrate:firestore-platforms -- --dry-run` | Preview platform data migration         |
| `npm run migrate:firestore-platforms -- --execute` | Execute platform data migration         |
| `npm run migrate:firestore-platforms -- --verify`  | Verify platform migration results       |
| `npm run migrate:storage-to-imagekit -- --dry-run` | Preview legacy media migration          |
| `npm run migrate:storage-to-imagekit -- --execute` | Execute legacy media migration          |

Migration scripts require local Firebase Admin credentials. Review their output
before executing a migration. They do not run as part of normal development.

## Environment variables

Values are read through `src/lib/env.ts`. Public Firebase and ImageKit browser
values are expected to be visible in client bundles. Keep every server-only
credential private.

| Variable                                   | Required for                               | Notes                                                      |
| ------------------------------------------ | ------------------------------------------ | ---------------------------------------------------------- |
| `NEXT_PUBLIC_FIREBASE_API_KEY`             | Firebase web client                        | Public Firebase web configuration                          |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`         | Firebase web client                        | Usually `<project>.firebaseapp.com`                        |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID`          | Firebase web client                        | Firebase project ID                                        |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Firebase web client                        | Firebase web app configuration                             |
| `NEXT_PUBLIC_FIREBASE_APP_ID`              | Firebase web client                        | Firebase web app configuration                             |
| `FIREBASE_ADMIN_PROJECT_ID`                | Server auth, roles, and protected data     | Firebase Admin project ID                                  |
| `FIREBASE_ADMIN_CLIENT_EMAIL`              | Firebase Admin SDK                         | Service account email                                      |
| `FIREBASE_ADMIN_PRIVATE_KEY`               | Firebase Admin SDK                         | Server only; preserve newlines or use escaped `\\n` values |
| `NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT`        | ImageKit display and uploads               | For example `https://ik.imagekit.io/<imagekit_id>`         |
| `NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY`          | ImageKit upload authorization              | Public key only                                            |
| `IMAGEKIT_PRIVATE_KEY`                     | ImageKit server authorization and deletion | Server only; never expose to browser code                  |
| `NEXT_PUBLIC_SITE_URL`                     | Email links and certificate verification   | Canonical site origin; production must use HTTPS           |
| `GMAIL_USER`                               | Server email                               | Dedicated chapter Gmail/Workspace account recommended      |
| `GMAIL_APP_PASSWORD`                       | Server email                               | Gmail App Password; server only                            |
| `MAIL_FROM_NAME`                           | Email sender display                       | Defaults to the chapter name                               |
| `MAIL_REPLY_TO`                            | Email sender reply address                 | Optional                                                   |
| `NEWSLETTER_SECRET`                        | Signed newsletter tokens                   | Random secret of at least 32 characters                    |
| `GOOGLE_FONTS_API_KEY`                     | Admin font picker                          | Optional; used to query Google Fonts                       |
| `CRON_SECRET`                              | Protected newsletter campaign cron         | Required only when using the campaign processor            |
| `AUTH_SESSION_BACKEND`                     | Session backend                            | `firebase` by default; set `redis` only after staged setup  |
| `AUTH_PLATFORM_ID`                         | Current deployment identity                | `gdg`, `awsSbgl`, or `broker`                               |
| `AUTH_BASE_URL`, `AUTH_ISSUER`             | Broker/platform URLs                       | HTTPS outside local development                             |
| `AUTH_BROKER_URL`                          | Platform SSO redirect                      | Central broker origin                                       |
| `AUTH_CLIENT_ID`, `AUTH_CLIENT_SECRET`     | Platform confidential client               | Secret stays on platform server                             |
| `AUTH_REDIRECT_URI`                        | Platform callback                          | Must exactly match registered URI                           |
| `AUTH_SESSION_TTL_SECONDS`                 | Redis sessions                             | Default 12 hours                                            |
| `AUTH_IDLE_TIMEOUT_SECONDS`                | Redis sessions                             | Default 30 minutes                                          |
| `AUTH_MAX_SESSION_SECONDS`                 | Redis sessions                             | Default 7 days                                              |
| `AUTH_CODE_TTL_SECONDS`                    | Broker authorization codes                 | Default 60 seconds                                          |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | App rate limits, optional Redis sessions and SSO | Server only; HTTPS REST endpoint; required for rate-limited flows |

Firebase web keys are public by design. Firestore rules, server-side session
verification, and role checks protect data. Do not put service account keys,
ImageKit private keys, SMTP credentials, or signing secrets in client code.

## Architecture and folders

```text
src/
├── app/
│   ├── (public)/       Public pages and public layout
│   ├── (member)/       Authenticated member and admin pages
│   ├── api/            Route handlers; each private handler checks auth
│   ├── layout.tsx      Root document, fonts, and metadata
│   └── globals.css     Tailwind import, theme tokens, focus and motion rules
├── components/         Shared UI components
└── lib/                Firebase, auth, data, feature and server helpers
```

- Server Components are the default. Client Components are used for interactive
  forms, browser APIs, and stateful controls.
- `src/app/layout.tsx` owns the root document, font, and metadata.
- `(public)/layout.tsx` owns the public navigation, main region, and footer.
- `(member)/layout.tsx` calls `requireUser()` and renders the member shell.
- `src/lib/auth/server.ts` contains Admin SDK initialization and session/role
  helpers. Use `requireUser()` and `requireRole()` for server authorization.
- `src/lib/firebase.ts` initializes the Firebase Web SDK.
- `src/lib/env.ts` is the supported environment variable access point.
- `src/lib/data.ts` contains shared copy and safe sample fallback data.
- `src/lib/events.ts`, `team.ts`, and `settings.ts` define core feature models.
- Next development output uses `.next-dev`; production builds use `.next` so
  running the dev server does not lose its manifests during a production build.
- Components should use `@/` imports and the semantic color tokens from
  `src/app/globals.css`.

## Authentication and member onboarding

The web app uses Firebase Authentication. Google is enabled for standard sign
in; password accounts are also used for registration, password reset, and
invitation activation. After a client obtains a Firebase ID token,
`/api/auth/session` verifies it and creates a five-day `httpOnly` session cookie.
`/api/auth/logout` clears the cookie. The member layout verifies the cookie and
loads the user's current role and status from Firestore.

Middleware can check whether a session cookie is present, but the server session
verification is the authority. Every private API handler must independently
verify a session or ID token and enforce the appropriate role.

Suspended accounts are blocked in server authorization and relevant API flows.
The member's Firestore profile is not the source of truth for role, suspension,
attendance, or certificates.

## Central sign-in and Redis sessions

The compatibility default remains `AUTH_SESSION_BACKEND=firebase`, which
preserves the current Firebase login and five-day `gdg_session` cookie. Redis
sessions are opt-in and fail closed: if Upstash Redis is unavailable, the application
does not fall back to a Firebase cookie or another session store. Configure a
Upstash REST endpoint and credentials before enabling `redis`.

The shared Upstash Redis service also backs invitation, newsletter/contact,
certificate verification, password reset, and SSO rate limits in every session
mode. These checks fail closed when Upstash is unavailable. Firestore stores the
member, invitation, newsletter, and certificate records; short-lived request
counters live in Redis.

The broker deployment uses `AUTH_PLATFORM_ID=broker` and Redis sessions.
Platform deployments use `AUTH_PLATFORM_ID=gdg` or `awsSbgl`, set
`AUTH_BROKER_URL`, and provide their registered client ID, client secret and
exact callback URI. Use HTTPS in deployed environments. The broker's issuer
must match `AUTH_ISSUER` on the platform deployment. Localhost HTTP is accepted
only for local development. Separate root domains receive separate host-only
cookies; the broker redirects back with a short-lived authorization code.

The current flow uses authorization code + PKCE S256, random state and nonce,
exact redirect allowlists, server-to-server code exchange, one-time code
consumption, and membership/status rechecks. Access tokens and codes are
opaque, short lived, and never placed in application logs. ID tokens use
HS256 with the confidential platform client secret. Client management is at
`/admin/sso` and is restricted to the configured superadmin; secrets are
displayed once after creation or rotation. Client secrets are stored in
Firestore as SHA-256 hashes. The platform deployment also stores its client
secret in its server-only environment to validate ID tokens and exchange codes.

Redis uses versioned keys: `sso:v1:session:{sha256(cookie)}`,
`sso:v1:user-sessions:{uid}`, `sso:v1:platform-sessions:{platform}:{uid}`,
`sso:v1:auth-code:{sha256(code)}`, `sso:v1:oauth-state:{sha256(state)}`,
`sso:v1:access:{sha256(token)}`, and hashed rate-limit keys. Codes expire in
60 seconds and access tokens in 5 minutes. Session records refresh on activity,
expire after 30 minutes idle, and have a 7 day absolute maximum by default.
The configured 12 hour session TTL is an upper bound; the shorter idle timeout
controls the default Redis TTL. Cookie values
are random, HttpOnly, SameSite=Lax, host-only, and Secure in production.

`/admin/sso` supports exact redirect registration, approved scopes, activation,
secret rotation, and session inspection/revocation by UID or exact email.
Central logout is `POST /api/sso/logout`; current-platform logout remains
`POST /api/auth/logout`. Global revocation works across deployments only when
they use the same Upstash Redis database and compatible namespace. Platform
authorization always rechecks that platform's membership and suspension; a
role in one platform does not grant a role in another.

### Redis setup and staged rollout

1. Create an Upstash Redis database and set its REST URL and token in
   `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.
2. Keep `AUTH_SESSION_BACKEND=firebase` while creating the broker and client
   deployments. Configure the broker with `AUTH_PLATFORM_ID=broker`,
   `AUTH_SESSION_BACKEND=redis`, `AUTH_BASE_URL`, `AUTH_ISSUER`, and Redis
   settings. Configure platform client registrations at `/admin/sso`.
3. Set each platform's client credentials and exact callback URI, then enable
   Redis mode on an isolated environment. Verify sign-in, logout, revocation,
   suspension and membership behavior before a production change.
4. For rollback, set the deployment back to `AUTH_SESSION_BACKEND=firebase`.
   Existing Firebase users and Firestore memberships are unchanged. Redis
   records expire by TTL; existing Firebase cookies remain usable according to
   the legacy Firebase revocation policy.

There is no authenticated Upstash database, approved broker domain, or AWS
platform deployment configured in this repository environment. The Redis service and
protocol unit tests are local code only; live Redis, Firebase integration,
cross-domain browser behavior, and AWS integration remain unverified. Do not
enable Redis mode in production until those external checks are complete.

### Identity migration report

`npm run migrate:global-identities` defaults to a read-only report. It matches
accounts only by Firebase UID, reports missing global identities and duplicate
normalized emails, and never merges by email. The optional additive write mode
is restricted to a `demo-*` Firebase project and requires
`--execute --confirm-project=<exact-project-id>`. Run it only against an
isolated test project. No migration was run as part of this implementation.

## Invitations

`/admin/invitations` is reserved for the configured superadmin. Invitation
creation is limited to records that already exist in `teamMembers` and have
`visible: true`, matching the public team directory. The page offers those
entries in a selector; it does not create team members or accept a free-form
name/title. The server checks the selected record's ID and visibility again,
checks email conflicts, then creates the invitation. A request cannot invite a
hidden or nonexistent team record by submitting a forged ID.

An invitation uses a high-entropy, single-use link. Only a hash of its token is
stored. On the acceptance page, the invitee requests a six-digit email code,
then enters that code and chooses a permanent password. Codes expire after ten
minutes, are limited to five attempts, and are consumed during the server-side
invitation redemption transaction. Firebase marks the email verified only
after the code is accepted. Existing Google accounts can link a password during
this flow; existing password accounts sign in with their current password. The
invitee then completes profile onboarding. Until onboarding is complete, the
member layout keeps the account in the onboarding flow. Invitations can be
reissued or revoked; reissue invalidates the previous link and code. Invitation
records and their email index are server-only.

Invitation lifecycle, access policy, email delivery states, profile field
validation, suspension policy, and activity record shape have automated tests.
`npm test` runs the isolated policy suite. A full Firebase Auth/Firestore and
SMTP integration test needs a configured emulator or dedicated test services.

## Events and registration

Staff create and edit events under `/admin/events`. Events can be drafts,
published, cancelled, or completed. Public event details are available at
`/events/[slug]`. Signed-in members register through the registration API and
review their history at `/my-events`.

The registration handler performs capacity, status, and waitlist changes in a
Firestore transaction. Registration documents are keyed by UID to prevent
duplicate registrations. When a registered member cancels and capacity opens,
the oldest waitlisted member is promoted. Staff can search registrations, check
members in, and export a CSV from the event registrations page.

Event documents live in `platforms/gdg/events`. Registrations and event audit
activity live in each event's `registrations` and `activity` subcollections.
New event records use fields such as `slug`, `summary`, `description`, `type`,
`tags`, `startAt`, `endAt`, `mode`, `cover`, `registration`, and `counts`.
Older records may use the legacy `date`, `place`, `desc`, `tag`, and `color`
shape.

## Team directory and member administration

The public team directory is `/team`; direct profile pages use `/team/[slug]`.
Only visible `teamMembers` documents are returned for the public directory.
Sample team data is used when Firestore has no team records or is unavailable.
Manage the team at `/admin/members/team`. Public entries include a unique slug,
display name, title, group, session, image, bio, skills, links, visibility, and
ordering information.

Staff manage member records at `/admin/members` and `/admin/members/[uid]`.
Roles and suspended status are authoritative in `users/{uid}` under the GDG
platform namespace and access records. Private staff notes are stored under the
member document's `adminNotes` subcollection. Central audit entries are
append-only under `auditLog`.

Members can update only the allowed personal fields through validated server
operations: photo, bio, skills, and LinkedIn URL. Protected identity, academic,
role, status, attendance, and certificate fields are not writable through the
member profile editor.

## Certificates

Staff manage templates and issuance from `/admin/certificates`. Templates can
use uploaded backgrounds and positioned text fields. Issuance records snapshot
recipient, event, issuer, and template data so historical certificates remain
stable if a template later changes. CSV imports accept:

```text
name,email,enrollmentNo,course,branch,year,role,achievement
```

Member certificates appear under `/my-certificates`. Rendering, QR drawing,
PNG output, and PDF output use the shared renderer in
`src/lib/certificates/render.ts`. QR codes contain a random token. Verification
uses `/verify/[certId]?k=<token>` and compares the token in constant time.
Looking up an ID without the valid token returns only minimal validity details.

Public detail fields are allowlisted, and email/enrollment values are masked.
The recipient may turn off certificate detail visibility in Settings. QR
tokens and scan records are not publicly readable. Scan logs do not store raw
IP addresses, full user agents, or QR tokens. Staff can revoke a certificate or
regenerate its QR token; old links stop working after token regeneration.

Certificate issuance and QR links require `NEXT_PUBLIC_SITE_URL`. Existing
certificate documents without a token need reissue or a controlled migration
before token-based detail verification can work.

## Offer letters and required documents

Offer templates, immutable template versions, issued offer snapshots, legal
document versions, acceptance evidence, and offer number counters are stored
under `platforms/gdg/`. These collections are Admin SDK only in Firestore rules.
All admin writes are guarded by the configured superadmin UID on the server.

Superadmins create and publish templates at `/admin/offer-letters`. A letter is
issued only to a linked, non-suspended team member with a Firebase account whose
verified email matches the member profile. The server allocates the offer number
in a transaction, saves a content hash and immutable snapshot, then sends a
notification through the existing Gmail mailer. The member previews and downloads
their own document at `/team/offer-letter` and can record explicit acceptance
after Firebase confirms a verified email. Replacements preserve the old record.

Superadmins draft and publish privacy and terms documents at `/admin/documents`.
Drafts are not public; published versions are immutable and retain history.
Required current versions must be accepted again after an update. A pending
member is redirected to `/team/documents`; document pages remain available so
they can review and submit unchecked-by-default consent. Acceptance evidence
includes the exact version and content hash, account UID, verified email,
server timestamp, consent statement version, and correlation ID. The UI explains
that this is an acceptance record, not a universal claim of legally valid
electronic signature.

The initial legal document records intentionally contain no assumed policy text.
They must be drafted and reviewed by the organization before publication.
Publishing blocks common draft markers, but does not replace legal review.
Gmail notifications are best effort after a successful publish or issue. Existing
offer issuance and policy publication work without additional environment keys.

The consent table loads 50 users per cursor page and scopes member acceptance
lookups to that page. The separate offer letter and candidate lists currently
load at most 500 records. The isolated unauthenticated rules probe is available
as `npm run test:phase3-rules`; it requires Java on `PATH` and uses a `demo-*`
emulator project ID. Automated tests cover local validation and gating policy,
while transaction behavior should be verified against an isolated Firebase
project before production use.

## Newsletter and email

The public newsletter page collects an address and sends a confirmation link.
Confirmation and unsubscribe links use signed tokens. Member newsletter
preference changes use a session-verified API route. Staff manage subscribers,
campaigns, quota, and mail settings at `/admin/subscribers`.

All email is sent through `src/lib/mail/send.ts`; the mail transport uses
Nodemailer and Gmail SMTP. Configure a dedicated chapter account with an App
Password. Do not send unsolicited mail. `NEWSLETTER_SECRET` must be a random
server-only secret of at least 32 characters. Subscriber status changes and
consent-aware manual/CSV additions are available in the staff UI. The
Campaigns tab currently displays campaign records and quota status; campaign
composition, scheduling, and batch delivery are not enabled in this workspace.
`CRON_SECRET` is reserved for a future protected scheduled processor and is
not required by the current site.

Mail collections are accessed through staff-only server code. Public signup,
confirmation, and unsubscribe routes do not grant clients direct access to
subscriber or campaign documents.

## Team tasks and personal todos

Official team work lives in `tasks`, with a separate assignment record for each
member. Team leads can manage members whose linked public team record shares the
lead's team group. The configured superadmin can manage all GDG groups. Members
can access only tasks for which they have an assignment. Sensitive reads and
writes run through authenticated server actions and Firebase Admin SDK checks;
Firestore rules deny direct client access to the task collections.

The task flow is draft, assigned, accepted, in progress, under review, revision
required, then completed after reviewer approval. A member cannot approve their
own submission or mark it completed directly. Comments are append-only, and
each resubmission creates a separate record so earlier submissions remain
available with their reviewer feedback. Task creation can link a published
event from the event picker.
Assignment status and progress are separate per assignee, so a multi-member task
can be in different states for different members.

Personal todos are independent records in `personalTodos`. Their owner UID is
checked again by every server action. They support categories, priority, due
date, completion, search, and archive. They never create a team assignment.

Task mail goes through the existing Gmail SMTP service after committed state
changes. Delivery is best effort and does not roll back task changes. Targeted
assignment, reassignment, deadline, priority, review, and cancellation activity
also appears in the existing notification bell. Read state remains a local
display preference. Task attachments are not included because the approved
ImageKit upload flow currently supports profile and image media, not general
task documents.

Task list and productivity routes use 50-record cursor pages. A task can have up
to 100 assignees. The admin candidate picker reads at most 500 linked team
records; task detail loads at most 101 assignments, 200 comments, and 50
submissions per assignment. Member status summaries query up to 200 assignments
and 100 todos. Larger deployments should move those detail and dashboard views
to additional cursor pages and Firestore aggregation queries.

The Phase 4 rules probe is `npm run test:phase4-rules`, using a local demo
Firestore emulator and no production project. Firebase CLI requires Java on
`PATH`; emulator and external Gmail tests are not claimed as passed unless the
probe and a configured test mailbox are actually available.

## Profiles, settings, and appearance

Member settings live at `platforms/gdg/users/{uid}.settings` and use the typed
shape in `src/lib/settings.ts`. The page supports notification preferences,
privacy options, theme, start page, timezone, date format, and sidebar
preference. Each server write rechecks the session and validates known keys.

The `/profile` editor also manages a professional headline, bio, skills,
expertise, project and contribution summaries, achievements, education, and
LinkedIn, GitHub, and portfolio links. These optional fields remain on the
existing `platforms/gdg/users/{uid}` document. A validated server operation
mirrors the public-safe fields to a linked `teamMembers` record. The member
chooses visibility separately for bio, skills/expertise, links, projects,
achievements, and education. Existing official name, chapter role, department,
session, and team visibility remain under staff control. Public team pages do
not expose account email, Firebase identity metadata, or Firestore document
IDs.

`/team` and `/team/[slug]` provide the directory and profile pages. The
`/team/profile`, `/team/members`, and `/team/members/[memberId]` paths are
compatibility redirects to the existing route structure. The profile editor's
completion score measures photo, headline, bio, skills/expertise, and at least
one professional link. Optional projects, achievements, and education do not
reduce completion when omitted.

LinkedIn is a member-supplied profile URL only. The UI can show that a profile
link was added; it never claims an official LinkedIn connection. This repo has
no approved LinkedIn OAuth app, product approval, scopes, or credentials. The
platform does not scrape LinkedIn or handle LinkedIn passwords. OAuth would
require an approved app and authorization before a later implementation.

`/admin/member-profiles` is read-only for personal fields. Admins can review
the paginated profile list; a lead's list is limited to linked team entries in
the group assigned by the lead's own team entry. Official organizational
changes continue through `/admin/members/team`. No new Firestore collection or
index is required. Member updates use Firebase Admin through the authenticated
`/api/profile/update` route. Firestore rules now deny public direct reads of
`teamMembers` documents because raw staff-managed records include private
fields; public pages use the server allowlist projection. Deploy the rule
change with `firebase deploy --only firestore:rules`. The focused emulator
check is `npm run test:phase5-rules`.

The site theme supports Light, Dark, and System, with System as the default.
Theme colors are semantic variables in `src/app/globals.css`; components use
tokens such as `bg-paper`, `bg-card`, `text-ink`, `text-mute`, and `border-line`.
Certificate previews and QR codes stay white and high contrast regardless of
site theme. Reduced-motion and visible keyboard focus styles are part of the
global accessibility baseline.

## Media uploads

ImageKit is the media store. Browser uploads use `FileDropzone` and
`uploadToImageKit` from `src/lib/imagekit/upload.ts`. The browser requests a
short-lived signature from `/api/imagekit-auth`; that endpoint validates the
Firebase ID token and staff role before signing. Deletion uses the staff-only
`/api/imagekit-delete` endpoint. Keep `IMAGEKIT_PRIVATE_KEY` server-only.

Approved media folders include `/gdg-dbuu/profiles`, `/gdg-dbuu/team`,
`/gdg-dbuu/events`, `/gdg-dbuu/certificate-templates`,
`/gdg-dbuu/certificate-assets`, and `/gdg-dbuu/fonts`. Render images through
`ImageKitImage` and the shared URL helpers. Do not add Firebase Storage imports
or bucket configuration.

Legacy Firebase Storage references can be migrated with
`npm run migrate:storage-to-imagekit -- --dry-run` followed by a reviewed
`--execute`. The migration requires Firebase Admin and ImageKit credentials and
does not delete original storage objects.

## Firestore data model

Application data is namespaced under `platforms/gdg`. This keeps the GDG
organization's records separate from other platform data.

| Collection/path                                         | Purpose                                                     |
| ------------------------------------------------------- | ----------------------------------------------------------- |
| `platforms/gdg/users/{uid}`                             | Member profile, settings, onboarding and personal records   |
| `platforms/gdg/userAccess/{uid}`                        | Current organization role and access state                  |
| `platforms/gdg/events/{eventId}`                        | Event details and status                                    |
| `platforms/gdg/events/{eventId}/registrations/{uid}`    | Registration, waitlist, check-in, and member snapshot       |
| `platforms/gdg/events/{eventId}/activity/{activityId}`  | Event changes and staff actions                             |
| `platforms/gdg/teamMembers/{memberId}`                  | Public or hidden team directory records and profile links   |
| `platforms/gdg/invitations/{invitationId}`              | Private invitation lifecycle records; server only           |
| `platforms/gdg/invitationEmailIndex/{hash}`             | Private duplicate-email guard; server only                  |
| `platforms/gdg/offerLetterTemplates/{templateId}`       | Offer template metadata and active/draft version pointers   |
| `platforms/gdg/offerLetterTemplateVersions/{versionId}` | Immutable offer template content versions                   |
| `platforms/gdg/offerLetters/{offerLetterId}`            | Member-bound issued offer snapshots and current status      |
| `platforms/gdg/offerLetterAcceptances/{acceptanceId}`   | Immutable offer acceptance evidence                         |
| `platforms/gdg/legalDocuments/{documentId}`             | Published/draft privacy and terms pointers                  |
| `platforms/gdg/legalDocumentVersions/{versionId}`       | Immutable policy content versions                           |
| `platforms/gdg/documentAcceptances/{acceptanceId}`      | Immutable legal document acceptance evidence                |
| `platforms/gdg/documentCounters/{counterId}`            | Transactional annual offer number allocation                |
| `platforms/gdg/tasks/{taskId}`                          | Official task metadata and current assignee list            |
| `platforms/gdg/taskAssignments/{assignmentId}`          | Per-member task status and progress                         |
| `platforms/gdg/taskSubmissions/{submissionId}`          | Submission and revision history                             |
| `platforms/gdg/taskComments/{commentId}`                | Task comments and clarification requests                    |
| `platforms/gdg/taskActivity/{activityId}`               | Task-specific activity trail                                |
| `platforms/gdg/personalTodos/{todoId}`                  | Member-owned private todo records                           |
| `platforms/gdg/certificates/{certId}`                   | Issued certificates, immutable snapshots, status, and token |
| `platforms/gdg/certificates/{certId}/scans/{scanId}`    | Private certificate verification scan metadata              |
| `platforms/gdg/subscribers/{id}`                        | Newsletter subscriber records                               |
| `platforms/gdg/campaigns/{id}`                          | Newsletter campaign records                                 |
| `platforms/gdg/mailQuota/{id}` and `mailSettings/{id}`  | Server-managed mail quota and settings                      |
| `platforms/gdg/auditLog/{id}`                           | Append-only staff and security activity                     |
| `platforms/gdg/masterData/{category}`                   | Shared choices used by administrative forms                 |

Firestore rules are defined in `firestore.rules`, with indexes in
`firestore.indexes.json`. Admin SDK operations bypass client rules, so every
server action and API route must enforce identity, role, input validation, and
ownership itself.

## Security rules and operational commands

Review rule changes before deploying. Deploy rules and indexes with:

```bash
firebase deploy --only firestore:rules,firestore:indexes
```

Deploy rules alone with:

```bash
firebase deploy --only firestore:rules
```

Firestore client rules deny public reads of invitations, private invitation
indexes, certificate QR tokens, and scan records. Member self-edits cannot
change protected role/status or attendance/certificate data. Do not weaken
these rules to make a UI feature work; use a validated server operation.

The `/api/health` endpoint returns only `{ "ok": true }`. It is not an
environment or Firebase configuration diagnostic.

## Deployment

1. Import the repository into Vercel (or a compatible Next.js host).
2. Set the required environment variables for the deployment environment.
3. Enable Google sign-in in Firebase Authentication and add deployment domains
   to the authorized domains list.
4. Confirm Firebase Admin and ImageKit credentials are present as server-only
   variables.
5. Set `NEXT_PUBLIC_SITE_URL` to the canonical HTTPS production URL.
6. Review and deploy Firestore rules and indexes.
7. Deploy the application and check the public routes, sign-in, member page,
   event registration, and health endpoint.
8. Configure Gmail SMTP if invitation, password reset, or newsletter email
   delivery is required.

Vercel builds the app during deployment. Before deploying a change locally, use
`npm run lint`, `npm test`, and `npx tsc --noEmit`. Run `npm run build` when a
production-build verification is explicitly needed.

## Troubleshooting

### A protected page redirects or returns forbidden

- Confirm the Firebase session cookie is being created at `/api/auth/session`.
- Confirm the Firebase Admin environment values are valid.
- Check the user's current `platforms/gdg/userAccess/{uid}` role and status.
- For invitation acceptance, verify the link is current and the Firebase email
  is verified and matches the invited address.

### Email is not delivered

- Check `GMAIL_USER`, `GMAIL_APP_PASSWORD`, and server logs.
- Use an App Password for the dedicated Gmail account; a normal account
  password is not supported for Gmail SMTP.
- Check delivery state on the invitation or newsletter admin page.
- Verify `NEWSLETTER_SECRET` is set for signed newsletter links.

### Image uploads fail

- Check the ImageKit endpoint and public key.
- Confirm the user is signed in and has the required staff role for the upload
  folder.
- Confirm `IMAGEKIT_PRIVATE_KEY` is set on the server only.

### Certificate links do not show details

- Confirm the QR URL includes the token and the certificate has a current token.
- Check `NEXT_PUBLIC_SITE_URL` and the recipient's certificate visibility
  preference.
- ID-only lookups intentionally show limited information.

### Vercel reports a 500

Inspect the first failing request in Vercel Runtime Logs. Check that the
deployment is ready and that the feature's environment values are configured
for the correct Vercel environment, then redeploy. The health endpoint does not
reveal configuration details.

## Known boundaries

- Full integration tests against Firebase Authentication, Firestore, and SMTP
  require emulator or dedicated test-service configuration; the current test
  suite covers isolated policy and validation behavior.
- Email delivery depends on configured Gmail SMTP credentials and account
  limits.
- Firebase client-side access is constrained by Firestore rules; privileged
  server routes still require their own checks because the Admin SDK bypasses
  those rules.
- Feature availability depends on Firebase, ImageKit, and mail services being
  configured for the relevant environment.
