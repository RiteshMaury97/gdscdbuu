# GDG invitation and onboarding operations

## Records and access

Invitations live at `platforms/gdg/invitations/{id}`. Records contain a SHA-256
token hash, linked `teamMembers` ID, normalized email, GDG platform, trusted role,
title and department, actor, creation and expiry timestamps, lifecycle status,
redemption UID/time, and safe delivery status/error classification. Raw tokens
are returned only to the mail template and are never stored or logged.

The member/profile remains in `platforms/gdg/teamMembers`. The invitation email
index at `platforms/gdg/invitationEmailIndex/{sha256(email)}` prevents duplicate
active invitations. Rate-limit windows live at
`platforms/gdg/invitationRateLimits/{sha256(bucket and identity)}`. Firestore
rules deny all client access to these collections; server code uses Admin SDK
after authorization. Lifecycle calls use the `InvitationStoreAdapter` boundary;
the current implementation is `firestoreInvitationStore`. Existing user and
access paths are unchanged.

Invitations expire after 48 hours. The internal expiry setting accepts 1 to 168
hours. Redemption transactionally checks status, expiry, email, platform,
member association, conflicting links, and consumes the invitation once. A
reissue supersedes the prior record before mailing the new link.

## Email and deployment configuration

No new environment variable is required. Set the existing
`NEXT_PUBLIC_SITE_URL`, `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `MAIL_FROM_NAME`, and
`MAIL_REPLY_TO` in the local server environment and Vercel project environment.
The site URL must be HTTPS outside localhost. Email is sent through
`src/lib/mail/send.ts`, which owns the bounded SMTP retry policy and daily quota.
Invitation delivery failures store only a safe category and can be retried from
`/admin/invitations` by reissuing a fresh link.

In Firebase Authentication, keep the current Google and email/password
providers enabled and authorize the deployed site domain. Configure the
project's email verification flow for password accounts. The public activation
endpoint requires a verified Firebase ID token and same-origin request.

## Rate limits and indexes

This repository has no Redis client or Redis deployment configuration. Rate
limits and revocation use Firestore transactions and server-only records, not
Redis. This keeps the feature within the current infrastructure, but Firestore
rate limits have more write latency and contention than a dedicated Redis
counter. Current queries use a single-field token hash lookup and an ordered
invitation list; no composite indexes were added.

Automated tests cover authorization, duplicate email checks, delivery outcomes,
expiry/revocation/replay policy, reissue invalidation, verified-email linking,
protected profile fields, suspension, and central activity record construction
with `npm test`. These are isolated policy/service tests; Firebase transaction,
Auth emulator, and SMTP integration tests still need a local emulator or test
service configuration.

## Manual production steps

1. Add the listed mail and site URL values to Vercel's environment settings.
2. Confirm Firebase email/password and Google sign-in providers and the
   production authorized domain.
3. Review the new invitation rules, then deploy them manually with
   `firebase deploy --only firestore:rules`.
4. Verify the Firebase email verification template and test with a non-staff
   GDG account before using the superadmin invitation screen.

No production rules, Vercel settings, or production data were changed by this
implementation.
