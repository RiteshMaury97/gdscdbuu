# Phase 2 TODO: secure team invitations and member onboarding

## 0. Confirm the integration boundaries

- [x] Recheck the current App Router, Firebase client/Admin helpers, auth flows,
      member/team admin screens, mail templates, central activity service,
      Firestore rules, indexes, environment access, and Vercel setup.
- [x] Keep Firebase Authentication and current Google/email-password login.
- [x] Keep existing paths under `platforms/gdg/`; do not migrate or rewrite
      existing team, user, access, certificate, or activity documents.
- [x] Keep `teamMembers` as the platform membership/profile record. Reuse an
      existing member record when it is already linked; never create a second
      record just to issue another invitation.
- [x] Confirm the private invitation-record location and fields. Prefer a new
      server-only invitation collection only if existing collections cannot
      safely represent invitation lifecycle; never put raw tokens on public
      team documents.
- [x] Confirm whether the project should add a validation dependency. The
      current dependency list has no established validation library.
- [x] Confirm Redis is unavailable in this repository. Implement a Firestore
      transaction-backed invitation store and adapter boundary; document that
      rate limits and revocation are not Redis-backed.

## 1. Define and secure the invitation data model

- [x] Define typed platform, role, account, onboarding, invitation, and mail
      delivery states without accepting these trusted fields from the browser.
- [x] Store member email in normalized form for lookup and duplicate checks.
- [x] Store only a cryptographic hash of each invitation token.
- [x] Bind each invitation to the existing/new member record, normalized email,
      platform, creation/expiry times, status, actor, and redemption identity.
- [x] Set 48 hours as the default expiry and validate configurable expiry bounds.
- [x] Add transaction-safe create, rotate/reissue, revoke, validate, and redeem
      operations. Redemption must atomically consume the invitation once.
- [x] Add a Firestore rule denying all client reads and writes to invitation
      records; use Admin SDK code after server authorization.
- [x] Add any required indexes only after the final list/filter queries exist.

## 2. Add superadmin member creation

- [x] Add a responsive member-creation form in the existing admin area for
      name, email, title, department, platform, role, status, and optional data.
- [x] Allow GDG in this phase. Keep the form/data model extensible for AWS SBGL
      and both platforms, but do not create AWS records or claim integration.
- [x] Recheck the configured superadmin UID inside every server action/API
      operation that creates or manages invitations.
- [x] Validate all input server-side and normalize email consistently.
- [x] Detect existing member records, linked UIDs, Firebase Auth email matches,
      and active invitations before writing anything.
- [x] Prevent non-superadmins from granting admin/superadmin access. Preserve
      existing role/status safeguards and member records.
- [x] Create or update the appropriate membership record once, then issue an
      invitation without exposing the raw token to any logs or database fields.
- [x] Show clear duplicate, validation, Auth lookup, and mail delivery outcomes.

## 3. Implement invitation email and retry behavior

- [x] Reuse `src/lib/mail/send.ts` and the configured Gmail transport.
- [x] Add an escaped, responsive invitation template with member name, GDG
      identity, title, portal URL, expiry, one-time-use note, and configured
      support/reply-to details.
- [x] Build the acceptance URL from the configured site URL and put the token
      only in the first-party invitation link.
- [x] Record mail delivery status and safe error classification on the private
      invitation record; never save raw SMTP errors if they might contain links.
- [x] If sending fails, leave the member record intact and show a safe retry
      action. A retry must rotate to a new token and invalidate the old one,
      because only a token hash is retained.
- [x] Retry delivery only through the existing mailer's bounded retry policy;
      avoid duplicate member creation or duplicate active invitations.

## 4. Build invitation management

- [x] Add `/admin/invitations`, guarded on the server for the configured
      superadmin UID.
- [x] List member, email, title, platform, status, created/expiry/redeemed
      timestamps, and delivery status without rendering token hashes.
- [x] Support status/platform/date filters and name/email search with bounded
      server queries and pagination.
- [x] Add revoke and reissue actions. Reissue must invalidate the previous
      invitation before creating and mailing a new token.
- [x] Add confirmation and success/failure feedback; record every transition.
- [x] Add a superadmin-only sidebar link without relying on client visibility
      as the authorization boundary.

## 5. Add server-validated acceptance and account activation

- [x] Add `/invite/accept` with loading, invalid, expired, revoked, redeemed,
      and ready states. Reveal only the minimum invitation information needed.
- [x] Add a server endpoint that validates the token hash, expiry, state,
      member association, and platform. Do not trust client-only validation.
- [x] Add password-strength validation and create new password accounts with
      Firebase Authentication; never send or persist a temporary password.
- [x] Require the authenticated Firebase UID and verified email to match the
      invitation before linking. Never silently attach an existing account or
      overwrite a UID already linked to another member.
- [x] Provide a safe existing-account path: authenticate the intended person,
      require verified matching email, then link only if no conflicting UID is
      recorded. Handle email-already-in-use without account enumeration.
- [x] For new accounts, send Firebase email verification and finish activation
      only after verified identity is proven to the server.
- [x] Redeem invitation and update membership/access/profile records in an
      atomic transaction after Firebase identity verification. Handle concurrent
      redemption so only one request succeeds.
- [x] Create/update `platforms/gdg/users/{uid}`, `userAccess/{uid}`, and the
      existing team member's UID association without duplicating documents.
- [x] Mark the account activated and profile incomplete; do not mark it fully
      onboarded just because a password was created.
- [x] Return generic safe errors for invalid/replayed tokens and never include
      token material in logs, URLs beyond the first-party link, or analytics.

## 6. Enforce onboarding and profile access

- [x] Add a typed onboarding status model with at least invited, expired,
      activated, profile-incomplete, active, and suspended states.
- [x] Integrate activation/profile completion into the existing member layout
      and profile flow; do not create a duplicate dashboard or layout.
- [x] Route activated but incomplete members through a protected profile
      completion step, with safe exceptions for logout and required auth flows.
- [x] Let members edit only allowed personal fields (photo, bio, skills,
      LinkedIn URL) through validated server operations.
- [x] Keep registered email, official title, department, platform, role,
      permissions, and status administrator-controlled on the server.
- [x] Ensure suspended accounts remain blocked by existing verified server
      checks and that established member login continues to work.

## 7. Central activity records

- [x] Extend the central activity type/service for team creation, invitation
      creation/sent/failed/resent/reissued/revoked/expired/accepted, account
      activation, profile completion/update, and suspension.
- [x] Include actor/target IDs, GDG platform, website hostname, UTC timestamp,
      success/failure, and correlation ID where available.
- [x] Never log raw tokens, passwords, cookies, or authentication secrets.
- [x] Keep the existing `/admin/activity` superadmin-only page working and show
      invitation lifecycle actions there.

## 8. Security, tests, and delivery

- [x] Add server-side rate limiting for invitation validation/redemption and
      administrative reissue operations using the available protected store;
      document Firestore-vs-Redis tradeoffs.
- [x] Add CSRF/origin protections to cookie-authenticated mutations and validate
      Firebase ID tokens on public activation endpoints.
- [x] Review IDOR, replay, brute force, duplicate account, transaction retry,
      role escalation, token leakage, and email failure cases.
- [x] Add automated tests for member creation authorization, duplicate email,
      mail success/failure, valid/expired/revoked/single-use invitation,
      reissue invalidation, secure existing-account linking, protected profile
      fields, suspension, and activity logging.
- [x] Run existing automated tests, `npm run lint`, and `npm run build`; fix
      regressions introduced by this phase and report pre-existing failures.
- [x] Document invitation schema, environment variables, email setup, Redis
      status, Firestore rule/index changes, and Firebase/Vercel manual steps.
- [x] Do not deploy rules, modify production configuration, or migrate
      production data automatically.

## Definition of done

- [x] A superadmin can create one GDG member record and issue an invitation.
- [x] The member receives a single-use link, proves control of the invited
      verified email, activates a permanent Firebase password account, and
      completes their profile before unrestricted member access.
- [x] Expired, revoked, replayed, and superseded links fail closed.
- [x] Superadmin can inspect and safely reissue invitations without creating
      duplicate team-member records.
- [x] Existing users can still sign in, suspended users remain blocked, and
      all lifecycle actions appear in the existing central audit dashboard.
