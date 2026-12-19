# BM Apps Firestore Security Specification

## Data Invariants
1. Default-deny catch-all at root of `/databases/{database}/documents`.
2. Public visitors can ONLY read/list `apps` where `status == 'published'` and `versions` where `published == true && scanStatus == 'clean'`. Draft, unpublished, pending, and quarantined entries are strictly hidden from non-admins.
3. Public visitors can create anonymized `downloadEvents` only when referencing an existing published `appId`, with exact allowlisted keys and server timestamp `request.time`. No PII is stored in `downloadEvents`.
4. Public visitors can submit `contactMessages` with `status == 'new'` and server timestamp `request.time`. Only verified admins can read, list, update, or delete messages (PII isolation).
5. Admin privileges require `request.auth != null && request.auth.token.email_verified == true` and either the bootstrapped admin email (`baitullahmohmand024@gmail.com`) or existence in `/admins/{uid}`.
6. `auditLogs` are admin-read, admin-create (with `actorUid == request.auth.uid` and `createdAt == request.time`), and strictly immutable (no updates or deletes).
7. Every string field has strict `.size()` bounds, every array has strict `.size()` bounds and first-element type validation when non-empty, and every document ID is validated with `isValidId()` on single-document operations.

## Adversarial Test Cases (Dirty Dozen)
1. **Unverified Admin Email Spoof**: Caller sets `email: 'baitullahmohmand024@gmail.com'` with `email_verified: false` attempting to create an app -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on App Create**: Admin sends `isVerified: true` alongside valid app fields -> `PERMISSION_DENIED`.
3. **Invalid Document ID Poisoning**: Request targets `/apps/` + 200-char string or special chars -> `PERMISSION_DENIED`.
4. **Draft App Scraping**: Unauthenticated user runs `list` on `/apps` without `where('status', '==', 'published')` -> `PERMISSION_DENIED`.
5. **Quarantined Version Read**: Unauthenticated user reads `/apps/tailormate/versions/v-bad` where `scanStatus == 'quarantined'` -> `PERMISSION_DENIED`.
6. **Public Download Inflation Tampering**: Visitor attempts to update `totalDownloads` by `+500` or also modify `latestApkId` -> `PERMISSION_DENIED`.
7. **Orphaned Download Event**: Visitor creates `downloadEvents` pointing to non-existent `appId` -> `PERMISSION_DENIED`.
8. **Fake Timestamp on Contact Message**: Visitor submits `contactMessages` with client-chosen past timestamp -> `PERMISSION_DENIED`.
9. **Contact PII Read by Non-Admin**: Signed-in non-admin tries `get` or `list` on `/contactMessages` -> `PERMISSION_DENIED`.
10. **Audit Log Tampering**: Even admin tries to `update` or `delete` an `/auditLogs/{id}` document -> `PERMISSION_DENIED`.
11. **Self-Assigned Admin Escalation**: Regular user writes `/admins/{uid}` with `role: 'super_admin'` -> `PERMISSION_DENIED`.
12. **Oversized String / Unbounded Array**: Caller sends 6000-char `shortDescription` or 50 items in `permissions` -> `PERMISSION_DENIED`.
