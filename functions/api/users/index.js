// =====================================================
// إدارة الموظفين
// GET  /api/users           قائمة الموظفين (employees.view)
// GET  /api/users?brief=1   قائمة مختصرة لاختيار موظف
// POST /api/users           إنشاء موظف جديد (employees.create)
// =====================================================

import { json, fail, readBody } from '../../../lib/http.js';
import { hashPassword, tempPassword } from '../../../lib/crypto.js';
import {
  canAny,
  requirePerm,
  permissionStatements,
  ROLES,
  DEFAULT_EMPLOYEE_PERMS
} from '../../../lib/auth.js';
import * as v from '../../../lib/validate.js';
import { auditStatement } from '../../../lib/audit.js';

// عرض الموظفين
export async function onRequestGet({ request, env, data }) {
  const db = env.DB;
  const user = data.user;
  const url = new URL(request.url);

  // القائمة المختصرة تُستخدم في نوافذ الإسناد
  if (url.searchParams.get('brief') === '1') {
    const allowed = canAny(user, [
      'employees.view',
      'policies.edit',
      'incidents.manage',
      'compliance.update'
    ]);
    if (!allowed) {
      return fail('ليس لديك صلاحية لعرض الموظفين', 403);
    }
    const { results } = await db
      .prepare(
        `SELECT id, full_name, department FROM users
         WHERE is_active = 1 ORDER BY full_name`
      )
      .all();
    return json({ users: results });
  }

  const denied = requirePerm(user, 'employees.view');
  if (denied) return denied;

  const { results } = await db
    .prepare(
      `SELECT u.id, u.full_name, u.username, u.email, u.role, u.department,
              u.job_title, u.is_active, u.last_login_at, u.created_at,
              (SELECT group_concat(permission) FROM user_permissions
                WHERE user_id = u.id) AS perms,
              (SELECT COUNT(*) FROM compliance_records
                WHERE user_id = u.id) AS records,
              (SELECT COUNT(*) FROM compliance_records
                WHERE user_id = u.id AND status = 'compliant') AS compliant
       FROM users u
       ORDER BY u.is_active DESC, u.full_name`
    )
    .all();

  const users = results.map((u) => ({
    ...u,
    permissions: u.perms ? u.perms.split(',') : []
  }));

  return json({ users });
}

// إنشاء موظف جديد
export async function onRequestPost({ request, env, data }) {
  const db = env.DB;
  const actor = data.user;

  const denied = requirePerm(actor, 'employees.create');
  if (denied) return denied;

  const body = await readBody(request);
  if (!body) {
    return fail('بيانات الطلب غير صالحة');
  }

  // التحقق من الحقول
  const fullName = v.text(body.full_name, 3, 80);
  const username = v.username(body.username);
  const mail = v.email(body.email);
  const department = v.oneOf(body.department, v.DEPARTMENTS);
  const jobTitle = v.text(body.job_title || '', 0, 80);

  if (!fullName) return fail('الاسم الكامل مطلوب (3 أحرف على الأقل)');
  if (!username) {
    return fail('اسم المستخدم يجب أن يكون بالأحرف الإنجليزية والأرقام فقط');
  }
  if (!mail) return fail('البريد الإلكتروني غير صالح');
  if (!department) return fail('يرجى اختيار القسم');
  if (jobTitle === null) return fail('المسمى الوظيفي طويل جداً');

  // تحديد الدور والصلاحيات
  // غير المدير لا يستطيع إنشاء مدير أو منح صلاحيات
  let role = 'employee';
  let perms = DEFAULT_EMPLOYEE_PERMS;
  if (actor.role === 'admin') {
    role = v.oneOf(body.role, ROLES);
    if (!role) return fail('الدور غير صالح');
    perms = Array.isArray(body.permissions) ? body.permissions : [];
  } else if (body.role && body.role !== 'employee') {
    return fail('إنشاء حسابات المدراء أو المسؤولين متاح لمدير النظام فقط', 403);
  }

  // التأكد من عدم تكرار اسم المستخدم أو البريد
  const exists = await db
    .prepare('SELECT id FROM users WHERE username = ? OR email = ?')
    .bind(username, mail)
    .first();
  if (exists) {
    return fail('اسم المستخدم أو البريد الإلكتروني مستخدم مسبقاً', 409);
  }

  const password = tempPassword();
  const hash = await hashPassword(password);

  const result = await db
    .prepare(
      `INSERT INTO users (full_name, username, email, password_hash, role,
         department, job_title, must_change_password)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
    )
    .bind(fullName, username, mail, hash, role, department, jobTitle)
    .run();

  const newId = result.meta.last_row_id;

  await db.batch([
    ...permissionStatements(db, newId, role === 'admin' ? [] : perms),
    auditStatement(
      db,
      actor,
      'إنشاء موظف',
      `${fullName} (${username})`,
      request
    )
  ]);

  // كلمة المرور المؤقتة تُرجع مرة واحدة فقط لعرضها للمدير
  return json({ id: newId, username, temp_password: password }, 201);
}
