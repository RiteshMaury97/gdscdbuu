# Security operations

This runbook describes the operational steps for the GDG on Campus DBUU site.
Keep this document current when owners, providers, or recovery procedures change.

## Audit activity and alerts

Authentication and administrative activity is recorded in Firestore audit
collections. Central identity activity is stored under
`platforms/global/auditLog`; GDG member administration activity is stored under
`platforms/gdg/auditLog`. Client writes to these logs are denied by Firestore
rules. Review entries when investigating a report and preserve relevant records
before changing or deleting an account. Never put passwords, ID tokens, session
cookies, or reset tokens in logs or incident notes.

The application records successful login/logout, SSO authentication failures
and throttling, and member role or suspension changes. It also notifies a member
when a login is from a new device. Failed attempts handled entirely by Firebase
Authentication are not all represented in the application's Firestore logs.

The repository does not provision cloud alert policies. In each Firebase /
Google Cloud project, enable Identity Platform activity and audit logging, then
create Cloud Logging alerts for repeated authentication failures, suspicious
session activity, privilege changes, and unusual API error or rate-limit
patterns. Route alerts to an actively monitored chapter security contact and
test delivery after setup. Avoid putting personal data or credentials in alert
labels. Application Firestore audit records need an approved export or
monitoring integration before Cloud Logging can alert on their contents.

## Dependency and secret scanning

`.github/workflows/security.yml` runs on pushes, pull requests, and weekly. It
runs `npm audit`, lint, TypeScript checking, the project test suite, and the
Firestore Emulator authorization checks. The separate Gitleaks job scans full
Git history. `.github/dependabot.yml` opens weekly npm and GitHub Actions update
requests. Review and merge security updates promptly, and rerun CI after
resolving any findings.

If the repository is owned by a GitHub organization, configure the
`GITLEAKS_LICENSE` Actions secret if required by the Gitleaks plan. The scan
does not need production Firebase or Upstash credentials.

## Firestore backups and restore drills

Backups are not created by this repository. Configure scheduled Firestore
exports to a dedicated Cloud Storage bucket in the database's region, with
restricted access, retention, and monitoring. Scheduled exports require the
Blaze billing plan and incur export read operations. Follow Google's
[scheduled export guide](https://firebase.google.com/docs/firestore/solutions/schedule-export)
and [export/import guide](https://firebase.google.com/docs/firestore/manage-data/export-import)
to configure the scheduler, bucket permissions, and Firestore service agent.

At least quarterly, restore a recent export into an isolated non-production
project. Never import into production as a test: imports can overwrite existing
documents with matching IDs. Verify representative users, events,
registrations, and audit records; confirm indexes and security rules are
deployed; document the export timestamp, restore duration, findings, and owner.
Protect exported data with access controls and retention at least as strict as
the source database.

Example manual commands (replace every placeholder and use a disposable target
project for the import):

```sh
gcloud firestore export gs://<BACKUP_BUCKET>/firestore/<UTC_TIMESTAMP> \
  --project=<SOURCE_PROJECT_ID> --database='(default)'

gcloud firestore import gs://<BACKUP_BUCKET>/firestore/<EXPORT_ID>/ \
  --project=<RESTORE_PROJECT_ID> --database='(default)'
```

## Environment separation

Use distinct Firebase projects and Upstash databases/credentials for
development, staging, and production. Local development uses `.env.local` and
must not reuse production service-account keys. Configure Vercel Preview with
staging credentials and Production with production credentials. Keep Firebase
Admin keys and Upstash tokens in server-only environment settings; rotate them
independently and grant each environment only its required access. CI uses
Firestore demo projects and emulators and must not receive production secrets.
The actual cloud projects, buckets, and provider credentials must be created
and configured by the project owner.

## Incident response

1. **Triage:** The lead or designated administrator records the report time,
   affected systems, reporter, and suspected impact. Assign one incident lead
   and use a private channel.
2. **Contain:** Suspend affected accounts or remove compromised admin roles.
   Revoke Firebase sessions, disable exposed credentials, and restrict affected
   integrations. Preserve audit entries and relevant provider logs first when
   doing so does not extend active harm.
3. **Investigate:** Establish the likely entry point and time window. Review
   central and GDG audit logs, Identity Platform logs, API and hosting logs,
   recent deployments, and secret-access history. Record evidence without
   copying secrets or unnecessary personal data.
4. **Recover:** Rotate exposed credentials, patch the cause, restore data only
   after validation, and verify access rules and critical flows. Require a
   second administrator to review restored privileges.
5. **Communicate and close:** Notify affected people and providers when
   appropriate. Record actions, impact, decisions, and follow-up owners; review
   alert coverage and the runbook after containment.

For an account compromise, revoke sessions promptly, reset credentials using
the provider's verified recovery flow, inspect role and profile changes, and
remove unknown sessions or access. Never request a password, OTP, reset link,
or session cookie from the account owner. Escalate lead-account recovery to a
second trusted administrator and verify ownership through a known contact
channel. The project contact listed for recovery is `gdgdbuu@gmail.com`; verify
that this mailbox remains monitored before relying on it.
