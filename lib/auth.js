// =====================================================
// المصادقة والصلاحيات والجلسات
// =====================================================

import { randomToken, sha256 } from './crypto.js';
import { fail } from './http.js';

// اسم ملف تعريف الارتباط الخاص بالجلسة
export const COOKIE_NAME = 'sps_session';

// مدة الجلسة بالساعات
export const SESSION_HOURS = 8;

// قائمة الصلاحيات المتاحة في النظام
export const PERMISSIONS = [
  'dashboard.view',
  'policies.view',
  'policies.create',
  'policies.edit',
  'policies.delete',
  'compliance.view',
  'compliance.update',
  'employees.view',
  'employees.create',
  'employees.edit',
  'incidents.view',
  'incidents.create',
  'incidents.manage',
  'reports.view',
  'reports.export',
  'audit.view'
];

// الأدوار المتاحة
export const ROLES = ['admin', 'officer', 'employee'];

// الصلاحيات الافتراضية للموظف الجديد
export const DEFAULT_EMPLOYEE_PERMS = [
  'policies.view',
  'incidents.create'
];

// التحقق من امتلاك المستخدم لصلاحية معينة
// مدير النظام يملك جميع الصلاحيات تلقائياً
export function can(user, permission) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return user.permissions.includes(permission);
}

// التحقق من امتلاك صلاحية واحدة على الأقل من قائمة
export function canAny(user, list) {
  return list.some((p) => can(user, p));
}

// إرجاع خطأ 403 إذا لم يملك المستخدم الصلاحية، وإلا null
export function requirePerm(user, permission) {
  if (can(user, permission)) {
    return null;
  }
  return fail('ليس لديك صلاحية لتنفيذ هذه العملية', 403);
}

// إنشاء جلسة جديدة وإرجاع الرمز الأصلي (يُرسل للمتصفح فقط)
export async function createSession(db, userId) {
  const token = randomToken();
  const hash = await sha256(token);
  await db
    .prepare(
      `INSERT INTO sessions (token_hash, user_id, expires_at)
       VALUES (?, ?, datetime('now', ?))`
    )
    .bind(hash, userId, `+${SESSION_HOURS} hours`)
    .run();
  return token;
}

// نص ملف تعريف الارتباط للجلسة (HttpOnly + Secure + SameSite)
export function sessionCookie(token) {
  const maxAge = SESSION_HOURS * 3600;
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; Secure; ` +
    `SameSite=Strict; Max-Age=${maxAge}`;
}

// نص ملف تعريف ارتباط منتهي (لتسجيل الخروج)
export function clearCookie() {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; Secure; ` +
    'SameSite=Strict; Max-Age=0';
}

// جلب المستخدم الحالي من رمز الجلسة
export async function userFromToken(db, token) {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) {
    return null;
  }
  const hash = await sha256(token);
  const user = await db
    .prepare(
      `SELECT u.id, u.full_name, u.username, u.email, u.role,
              u.department, u.job_title, u.must_change_password
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?
         AND s.expires_at > datetime('now')
         AND u.is_active = 1`
    )
    .bind(hash)
    .first();

  if (!user) {
    return null;
  }

  const { results } = await db
    .prepare('SELECT permission FROM user_permissions WHERE user_id = ?')
    .bind(user.id)
    .all();

  user.permissions = results.map((r) => r.permission);
  user.tokenHash = hash;
  return user;
}

// حفظ صلاحيات مستخدم (حذف القديمة وإضافة الجديدة)
export function permissionStatements(db, userId, list) {
  const clean = list.filter((p) => PERMISSIONS.includes(p));
  const statements = [
    db.prepare('DELETE FROM user_permissions WHERE user_id = ?').bind(userId)
  ];
  for (const p of clean) {
    statements.push(
      db
        .prepare(
          'INSERT INTO user_permissions (user_id, permission) VALUES (?, ?)'
        )
        .bind(userId, p)
    );
  }
  return statements;
}
