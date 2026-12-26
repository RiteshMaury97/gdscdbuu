# Firestore platform namespace migration

## Target layout

All GDG collections use `platforms/gdg/{collection}/{documentId}`. The 16
collection names are `applications`, `auditLog`, `certificateTemplates`,
`certificateVerifyLimits`, `certificates`, `counters`, `events`, `mailQuota`,
`organizations`, `passwordResetRate`, `passwordResetTokens`, `subscribers`,
`teamMembers`, `teamSlugIndex`, `userAccess`, and `users`. Existing event
registrations and activity, certificate scans, and member admin notes remain
nested under their owning documents. Firestore Authentication accounts and
UIDs stay in the existing Firebase project.

GDG profile data lives in `platforms/gdg/users/{uid}`; GDG permission data
lives in `platforms/gdg/userAccess/{uid}`. The future shared identity service
is intended to use `platforms/globalUsers/{uid}`. No global user records or
AWS SBGL collections are created by this migration.

## Source inventory before this migration

The production read-only inventory found:

| Source                    |                                                                                                     Documents |
| ------------------------- | ------------------------------------------------------------------------------------------------------------: |
| `applications`            |                                                                                                             1 |
| `auditLog`                |                                                                                                            47 |
| `certificateTemplates`    |                                                                                                             1 |
| `certificateVerifyLimits` |                                                                                                            11 |
| `certificates`            |                                                                                              3, with 16 scans |
| `counters`                |                                                                                                             1 |
| `events`                  |                                                                     2, with 6 registration/activity documents |
| `mailQuota`               |                                                                                                             1 |
| `passwordResetRate`       |                                                                                                             1 |
| `passwordResetTokens`     |                                                                                                             1 |
| `subscribers`             |                                                                                                             1 |
| `teamMembers`             |                                                                                                            15 |
| `teamSlugIndex`           |                                                                                                            15 |
| `userAccess`              |                                                                                                             1 |
| `users`                   |                                                                                                             1 |
| `organizations`           | 0 root documents; a virtual legacy `organizations/gdg` parent has the nested organization copies listed below |

The legacy `organizations/gdg` subcollections include 47 `auditLogs`, one
certificate template, three certificates with 16 scans, one counter, two
events with six nested records, one mail quota, one subscriber, 15 team
members, and 15 slug index records. Its `members` subcollection has one user.
The organization security subcollections contain 11 certificate verification
limits, one password reset rate record, and one password reset token. The
legacy user and member records for the shared UID have identical fields.
`platforms/gdg` did not exist at inventory time, so the destination had no
known conflicts.

## Migration behavior

`scripts/migrate-firestore-platforms.ts` is an Admin SDK, paginated,
create-only copier. Dry-run is the default. Execute mode preserves document
IDs, Firestore values, references, and nested subcollections; it skips exact
existing matches and reports differing destination documents without
overwriting them. It leaves every source record in place. Verification checks
each source record against its target. Reports are written to ignored
`reports/` files.

Use a quiet write window. Review dry-run counts and conflicts before execute,
then verify immediately afterward and before deploying application code and
rules. Resolve any reported conflict before cutover. The registration copy
adds `organizationId: "gdg"` where needed to preserve the app’s collection
group query scope; all existing fields are retained.

```bash
npm run migrate:firestore-platforms -- --dry-run
npm run migrate:firestore-platforms -- --execute
npm run migrate:firestore-platforms -- --verify
```

The migration does not delete old collections, deploy rules, or create
`platforms/globalUsers` or `platforms/awsSbgl`. Roll back by redeploying the
prior application and rules. Reconcile any post-cutover writes before another
forward copy.

## Production migration result

The dry run identified 124 unique destination records to copy and 122
identical source mirrors, with zero conflicts. Execute copied all 124 records
with create-only writes, then created `platforms/gdg` with `{ platformId:
"gdg" }`. Verification compared 246 source records (including mirrored
sources and nested records) and reported zero conflicts and zero errors. All
original source documents remain in place. Detailed dry-run, execute, and
verification reports are in the ignored `reports/` directory.

## Security and indexes

`firestore.rules` applies the existing GDG authorization model below
`platforms/gdg`: member self-service remains limited to allowed profile fields,
role writes remain server-only, staff access remains role-gated, reset/rate
limit data is private, and audit writes remain server-only. The rules are not
deployed by this change. `firestore.indexes.json` retains event registration
and team indexes and updates the audit collection-group name to `auditLog`.

## Validation and deployment

Run `npx tsc --noEmit`, `npm run lint`, and `npm run build` after migration
code and paths are reviewed. Exercise sign-in/out, registration, profiles,
permissions, events, certificates, password reset, newsletter, and migration
verification against a suitable environment. Emulator rule tests require
Java; the available environment did not have Java installed.

After successful verification, deploy the app and then deploy the reviewed
rules and indexes with `firebase deploy --only firestore:rules,firestore:indexes`.
Vercel Firebase and ImageKit environment variable names do not change.
