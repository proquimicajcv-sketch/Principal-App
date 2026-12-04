/**
 * Payload-First Security TDD Spec for Dirección Secundaria Firestore Rules.
 * Verifies the "Dirty Dozen" adversarial payloads against the Eight Pillars.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  actor: { uid: string; email: string; email_verified: boolean; isAdmin?: boolean };
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Self-Admin Escalation on Registration',
    path: '/members/user_attacker',
    operation: 'create',
    actor: { uid: 'user_attacker', email: 'attacker@school.edu', email_verified: true },
    payload: { isAdmin: true, status: 'active', roleId: 'admin', rank: 'Directora' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Role Tampering on Self Update',
    path: '/members/user_member',
    operation: 'update',
    actor: { uid: 'user_member', email: 'member@school.edu', email_verified: true },
    payload: { roleName: 'Directora Secundaria', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow Field Injection on Task Create',
    path: '/tasks/t_shadow',
    operation: 'create',
    actor: { uid: 'admin_1', email: 'proquimicajcv@icloud.com', email_verified: true, isAdmin: true },
    payload: { title: 'Test', ghostField: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'PII Blanket Read on MemberPrivate',
    path: '/memberPrivate/other_user',
    operation: 'get',
    actor: { uid: 'user_member', email: 'member@school.edu', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Unverified Email Spoofing of Bootstrap Admin',
    path: '/roles/r_spoof',
    operation: 'create',
    actor: { uid: 'spoof_uid', email: 'proquimicajcv@icloud.com', email_verified: false },
    payload: { name: 'Spoof Role' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'ID Poisoning with Invalid Path Characters',
    path: '/tasks/invalid$id!with*badchars',
    operation: 'create',
    actor: { uid: 'admin_1', email: 'proquimicajcv@icloud.com', email_verified: true, isAdmin: true },
    payload: { title: 'Poison' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Author Spoofing in Global Chat',
    path: '/globalMessages/m_spoof',
    operation: 'create',
    actor: { uid: 'user_member', email: 'member@school.edu', email_verified: true },
    payload: { authorId: 'dhylana_uid', text: 'Fake directive' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Client Timestamp Forgery',
    path: '/globalMessages/m_backdate',
    operation: 'create',
    actor: { uid: 'user_member', email: 'member@school.edu', email_verified: true },
    payload: { authorId: 'user_member', text: 'Backdated', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Orphaned Subcollection Write on Missing Task',
    path: '/tasks/nonexistent_task/messages/m_orphan',
    operation: 'create',
    actor: { uid: 'user_member', email: 'member@school.edu', email_verified: true },
    payload: { taskId: 'nonexistent_task', authorId: 'user_member', text: 'Orphan' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Terminal State Modification by Non-Admin',
    path: '/tasks/t_resolved',
    operation: 'update',
    actor: { uid: 'user_member', email: 'member@school.edu', email_verified: true },
    payload: { column: 'pendientes', progress: 10 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Unbounded Array Bloat on Task Assignees',
    path: '/tasks/t_bloat',
    operation: 'create',
    actor: { uid: 'admin_1', email: 'proquimicajcv@icloud.com', email_verified: true, isAdmin: true },
    payload: { assignees: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'] },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unauthorized Custom Role Creation by Non-Admin',
    path: '/roles/r_unauth',
    operation: 'create',
    actor: { uid: 'user_member', email: 'member@school.edu', email_verified: true },
    payload: { name: 'Super Comite', rank: 'Nivel 1' },
    expected: 'PERMISSION_DENIED',
  },
];
