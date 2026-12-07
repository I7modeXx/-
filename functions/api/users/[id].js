// =====================================================
// موظف محدد
// GET  /api/users/:id   تفاصيل الموظف ونشاطه (employees.view)
// PUT  /api/users/:id   تعديل البيانات أو الحالة أو الصلاحيات
// POST /api/users/:id   إعادة تعيين كلمة المرور (employees.edit)
// =====================================================

import { json, fail, readBody, toId } from '../../../lib/http.js';
import { hashPassword, tempPassword } from '../../../lib/crypto.js';
import {
  requirePerm,
  permissionStatements,
  PERMISSIONS,
  ROLES
} from '../../../lib/auth.js';
import * as v from '../../../lib/validate.js';
import { auditStatement } from '../../../lib/audit.js';

// جلب الموظف مع صلاحياته
async function loadUser(db, id) {
  const user = await db
    .prepare(
      `SELECT id, full_name, username, email, role, department, job_title,
              is_active, last_login_at, created_at
       FROM users WHERE id = ?`
    )
    .bind(id)
    .first();
  if (!user) return null;

  const { results } = await db
    .prepare('SELECT permission FROM user_permissions WHERE user_id = ?')
    .bind(id)
    .all();
  user.permissions = results.map((r) => r.permission);
  return user;
}

// عدد المدراء النشطين باستثناء مستخدم معين
async function otherActiveAdmins(db, exceptId) {
  const row = await db
    .prepare(
      `SELECT COUNT(*) AS total FROM users
       WHERE role = 'admin' AND is_active = 1 AND id <> ?`
    )
    .bind(exceptId)
    .first();
  return row.total;
}

// عرض تفاصيل الموظف
export async function onRequestGet({ params, env, data }) {
  const db = env.DB;
  const denied = requirePerm(data.user, 'employees.view');
  if (denied) return denied;

  const id = toId(params.id);
  const user = id && (await loadUser(db, id));
  if (!user) return fail('الموظف غير موجود', 404);

  // آخر نشاطات الموظف
  const activity = await db
    .prepare(
      `SELECT action, details, created_at FROM audit_log
       WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 30`
    )
    .bind(id)
    .all();

  // سجلات امتثال الموظف
  const compliance = await db
    .prepare(
      `SELECT c.status, c.acknowledged_at, p.title
       FROM compliance_records c
       JOIN policies p ON p.id = c.policy_id
       WHERE c.user_id = ? ORDER BY p.title`
    )
    .bind(id)
    .all();

  return json({
    user,
    activity: activity.results,
    compliance: compliance.results
  });
}

// تعديل بيانات الموظف
export async function onRequestPut({ request, params, env, data }) {
  const db = env.DB;
  const actor = data.user;

  const denied = requirePerm(actor, 'employees.edit');
  if (denied) return denied;

  const id = toId(params.id);
  const target = id && (await loadUser(db, id));
  if (!target) return fail('الموظف غير موجود', 404);

  const body = await readBody(request);
  if (!body) return fail('بيانات الطلب غير صالحة');

  const isAdmin = actor.role === 'admin';
  const isSelf = actor.id === target.id;

  // غير المدير لا يعدل حسابات المدراء
  if (target.role === 'admin' && !isAdmin) {
    return fail('لا يمكنك تعديل حساب مدير النظام', 403);
  }

  // القيم الجديدة (القيمة الحالية إذا لم تُرسل)
  const fullName = body.full_name === undefined
    ? target.full_name : v.text(body.full_name, 3, 80);
  const mail = body.email === undefined
    ? target.email : v.email(body.email);
  const department = body.department === undefined
    ? target.department : v.oneOf(body.department, v.DEPARTMENTS);
  const jobTitle = body.job_title === undefined
    ? target.job_title : v.text(body.job_title, 0, 80);
  const role = body.role === undefined
    ? target.role : v.oneOf(body.role, ROLES);
  const active = body.is_active === undefined
    ? target.is_active : (body.is_active ? 1 : 0);

  if (!fullName) return fail('الاسم الكامل مطلوب (3 أحرف على الأقل)');
  if (!mail) return fail('البريد الإلكتروني غير صالح');
  if (!department) return fail('يرجى اختيار القسم');
  if (jobTitle === null) return fail('المسمى الوظيفي طويل جداً');
  if (!role) return fail('الدور غير صالح');

  // مقارنة الصلاحيات المرسلة بالحالية
  let perms = target.permissions;
  if (Array.isArray(body.permissions)) {
    perms = body.permissions.filter((p) => PERMISSIONS.includes(p));
  }
  const permsChanged =
    [...perms].sort().join(',') !== [...target.permissions].sort().join(',');
  const roleChanged = role !== target.role;
  const statusChanged = active !== target.is_active;

  // تعديل الأدوار والصلاحيات لمدير النظام فقط
  if ((permsChanged || roleChanged) && !isAdmin) {
    return fail('تعديل الأدوار والصلاحيات متاح لمدير النظام فقط', 403);
  }

  // لا يمكن للمستخدم تعديل صلاحياته أو حالته بنفسه
  if (isSelf && (permsChanged || roleChanged || statusChanged)) {
    return fail('لا يمكنك تعديل دورك أو صلاحياتك أو حالة حسابك بنفسك', 403);
  }

  // ضمان بقاء مدير نشط واحد على الأقل
  const losesAdmin =
    target.role === 'admin' && (role !== 'admin' || active === 0);
  if (losesAdmin && (await otherActiveAdmins(db, target.id)) === 0) {
    return fail('يجب أن يبقى في النظام مدير نشط واحد على الأقل');
  }

  // التأكد من عدم تكرار البريد
  const dup = await db
    .prepare('SELECT id FROM users WHERE email = ? AND id <> ?')
    .bind(mail, target.id)
    .first();
  if (dup) return fail('البريد الإلكتروني مستخدم لحساب آخر', 409);

  const statements = [
    db.prepare(
      `UPDATE users SET full_name = ?, email = ?, department = ?,
         job_title = ?, role = ?, is_active = ? WHERE id = ?`
    ).bind(fullName, mail, department, jobTitle, role, active, target.id),
    auditStatement(db, actor, 'تعديل بيانات موظف', fullName, request)
  ];

  if (permsChanged || roleChanged) {
    const list = role === 'admin' ? [] : perms;
    statements.push(...permissionStatements(db, target.id, list));
    statements.push(
      auditStatement(
        db,
        actor,
        'تغيير الصلاحيات',
        `${fullName}: ${role === 'admin' ? 'جميع الصلاحيات' : list.length + ' صلاحية'}`,
        request
      )
    );
  }

  // تعطيل الحساب ينهي جميع جلساته
  if (statusChanged) {
    statements.push(
      auditStatement(
        db,
        actor,
        active ? 'تفعيل حساب' : 'تعطيل حساب',
        fullName,
        request
      )
    );
    if (!active) {
      statements.push(
        db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(target.id)
      );
    }
  }

  await db.batch(statements);
  return json({ ok: true });
}

// إعادة تعيين كلمة المرور
export async function onRequestPost({ request, params, env, data }) {
  const db = env.DB;
  const actor = data.user;

  const denied = requirePerm(actor, 'employees.edit');
  if (denied) return denied;

  const id = toId(params.id);
  const target = id && (await loadUser(db, id));
  if (!target) return fail('الموظف غير موجود', 404);

  if (target.role === 'admin' && actor.role !== 'admin') {
    return fail('لا يمكنك إعادة تعيين كلمة مرور مدير النظام', 403);
  }
  if (target.id === actor.id) {
    return fail('استخدم صفحة تغيير كلمة المرور لحسابك الشخصي');
  }

  const password = tempPassword();
  const hash = await hashPassword(password);

  await db.batch([
    db.prepare(
      `UPDATE users SET password_hash = ?, must_change_password = 1,
         failed_attempts = 0, locked_until = NULL WHERE id = ?`
    ).bind(hash, target.id),
    db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(target.id),
    auditStatement(
      db,
      actor,
      'إعادة تعيين كلمة المرور',
      target.full_name,
      request
    )
  ]);

  return json({ username: target.username, temp_password: password });
}
