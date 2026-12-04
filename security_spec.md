# Security Specification — Dirección Secundaria (RBAC & Real-Time Firestore)

## 1. Data Invariants
1. **Verified Identity Gate**: Every read and write operation requires `request.auth != null && request.auth.token.email_verified == true`.
2. **Admin Privilege Source of Truth**: Admin privileges derive strictly from:
   - Bootstrapped owner email (`proquimicajcv@icloud.com`, verified), OR
   - Trusted document in `/admins/{uid}`, OR
   - Trusted email in `/adminEmails/{email}` (e.g., Lic. Dhylana Céspedes added by coordinator).
   Never from client-claimed fields inside `/members/{uid}`.
3. **No Self-Assigned Roles**: When a non-admin registers in `/members/{uid}`, `isAdmin` MUST be `false`, and unless a matching `/invitations/{email}` exists, `status` MUST be `'pending'`, `roleId == 'pendiente'`, and `rank == 'Pendiente de asignación'`.
4. **PII Isolation**: Emails live exclusively in `/memberPrivate/{uid}`, `/invitations/{email}`, and `/adminEmails/{email}`, readable only by the owner (`uid == request.auth.uid` or verified email match) or an Admin.
5. **Relational Master Gate on Subcollections**: `/tasks/{taskId}/messages/{messageId}` requires the parent `/tasks/{taskId}` to exist and the user to be an active member or admin.
6. **Temporal & Immutability Integrity**: `createdAt` must equal `request.time` on creation and never change on update; `updatedAt` must equal `request.time` on update; `createdBy` / `authorId` / `uid` are immutable.
7. **Terminal State Protection**: Once a task reaches `column == 'resuelto'`, non-admin contributors cannot alter it; only Admins (Coordinadora General / Co-Coordinador) can reopen or edit resolved tasks.
8. **Strict Key & Size Guards**: Every document enforces `keys().hasAll(...) && keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, bounded array sizes, and `.size()` limits on every string.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Self-Admin Escalation**: Non-admin creating `/members/{uid}` with `{ isAdmin: true, status: "active" }`.
2. **Role Tampering on Update**: Active non-admin updating `/members/{uid}` to change `roleId`, `rank`, or `isAdmin`.
3. **Shadow Field Injection**: Creating a task with an undeclared ghost field `{ isApprovedOverride: true }`.
4. **PII Blanket Read**: Non-admin reading `/memberPrivate/{otherUid}`.
5. **Email Spoofing**: Unverified token (`email_verified: false`) matching `proquimicajcv@icloud.com` attempting admin write.
6. **ID Poisoning**: Writing to `/tasks/a...<200 chars>` or invalid characters (`../bad`).
7. **Author Spoofing in Chat**: Creating `/globalMessages/{id}` where `authorId != request.auth.uid`.
8. **Timestamp Forgery**: Creating a task with client-supplied past timestamp instead of `request.time`.
9. **Orphaned Thread Write**: Creating `/tasks/nonexistent_task/messages/m1`.
10. **Terminal Task Tampering**: Non-admin modifying a task whose existing `column == 'resuelto'`.
11. **Unbounded Array / Payload Bloat**: Creating a task with `assignees.size() > 10` or `title.size() > 140`.
12. **Unauthorized Role Creation**: Non-admin attempting to create or delete a role in `/roles/{roleId}`.
