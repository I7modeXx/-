// =====================================================
// سياسة محددة
// GET    /api/policies/:id   التفاصيل والإصدارات والإسناد (policies.view)
// PUT    /api/policies/:id   تعديل السياسة وإنشاء إصدار جديد (policies.edit)
// DELETE /api/policies/:id   حذف السياسة (policies.delete)
// POST   /api/policies/:id   إسناد السياسة لموظفين أو قسم (policies.edit)
// =====================================================

import { json, fail, readBody, toId } from '../../../lib/http.js';
import { requirePerm } from '../../../lib/auth.js';
import { readPolicy, DEPARTMENTS } from '../../../lib/validate.js';
import { auditStatement } from '../../../lib/audit.js';

// جلب سياسة بالمعرف
async function loadPolicy(db, id) {
  if (!id) return null;
  return db
    .prepare(
      `SELECT p.*, u.full_name AS created_by_name
       FROM policies p LEFT JOIN users u ON u.id = p.created_by
       WHERE p.id = ?`
    )
    .bind(id)
    .first();
}

// عرض تفاصيل السياسة
export async function onRequestGet({ params, env, data }) {
  const db = env.DB;
  const denied = requirePerm(data.user, 'policies.view');
  if (denied) return denied;

  const policy = await loadPolicy(db, toId(params.id));
  if (!policy) return fail('السياسة غير موجودة', 404);

  // سجل الإصدارات
  const versions = await db
    .prepare(
      `SELECT v.version, v.change_note, v.changed_at,
              u.full_name AS changed_by_name
       FROM policy_versions v LEFT JOIN users u ON u.id = v.changed_by
       WHERE v.policy_id = ? ORDER BY v.version DESC`
    )
    .bind(policy.id)
    .all();

  // الإسنادات (موظف أو قسم)
  const assignments = await db
    .prepare(
      `SELECT a.target_type, a.target_value, a.assigned_at,
              u.full_name AS user_name
       FROM policy_assignments a
       LEFT JOIN users u
         ON a.target_type = 'user' AND u.id = CAST(a.target_value AS INTEGER)
       WHERE a.policy_id = ? ORDER BY a.assigned_at DESC`
    )
    .bind(policy.id)
    .all();

  // حالة امتثال الموظفين لهذه السياسة
  const compliance = await db
    .prepare(
      `SELECT c.status, c.acknowledged_at, u.full_name, u.department
       FROM compliance_records c JOIN users u ON u.id = c.user_id
       WHERE c.policy_id = ? ORDER BY u.full_name`
    )
    .bind(policy.id)
    .all();

  return json({
    policy,
    versions: versions.results,
    assignments: assignments.results,
    compliance: compliance.results
  });
}

// تعديل السياسة مع زيادة رقم الإصدار
export async function onRequestPut({ request, params, env, data }) {
  const db = env.DB;
  const user = data.user;

  const denied = requirePerm(user, 'policies.edit');
  if (denied) return denied;

  const old = await loadPolicy(db, toId(params.id));
  if (!old) return fail('السياسة غير موجودة', 404);

  const body = await readBody(request);
  if (!body) return fail('بيانات الطلب غير صالحة');

  const { policy, error } = readPolicy(body);
  if (error) return fail(error);

  const note = String(body.change_note || '').trim().slice(0, 300) ||
    'تحديث السياسة';
  const version = old.version + 1;

  await db.batch([
    db.prepare(
      `UPDATE policies SET title = ?, description = ?, category = ?,
         department = ?, status = ?, review_date = ?, version = ?,
         updated_at = datetime('now')
       WHERE id = ?`
    ).bind(
      policy.title, policy.description, policy.category,
      policy.department, policy.status, policy.review_date,
      version, old.id
    ),
    db.prepare(
      `INSERT INTO policy_versions (policy_id, version, title, description,
         change_note, changed_by)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).bind(old.id, version, policy.title, policy.description, note, user.id),
    auditStatement(
      db, user, 'تعديل سياسة',
      `${policy.title} (الإصدار ${version})`, request
    )
  ]);

  return json({ ok: true, version });
}

// حذف السياسة (تُحذف معها الإصدارات وسجلات الامتثال)
export async function onRequestDelete({ request, params, env, data }) {
  const db = env.DB;
  const user = data.user;

  const denied = requirePerm(user, 'policies.delete');
  if (denied) return denied;

  const policy = await loadPolicy(db, toId(params.id));
  if (!policy) return fail('السياسة غير موجودة', 404);

  await db.batch([
    db.prepare('DELETE FROM policies WHERE id = ?').bind(policy.id),
    auditStatement(db, user, 'حذف سياسة', policy.title, request)
  ]);

  return json({ ok: true });
}

// إسناد السياسة إلى موظفين أو قسم كامل
export async function onRequestPost({ request, params, env, data }) {
  const db = env.DB;
  const user = data.user;

  const denied = requirePerm(user, 'policies.edit');
  if (denied) return denied;

  const policy = await loadPolicy(db, toId(params.id));
  if (!policy) return fail('السياسة غير موجودة', 404);
  if (policy.status === 'archived') {
    return fail('لا يمكن إسناد سياسة مؤرشفة');
  }

  const body = await readBody(request);
  if (!body) return fail('بيانات الطلب غير صالحة');

  const statements = [];
  let details = '';

  if (body.target_type === 'department') {
    // إسناد لقسم: ينشئ سجل امتثال لكل موظف نشط في القسم
    const dept = DEPARTMENTS.includes(body.department) ? body.department : null;
    if (!dept) return fail('يرجى اختيار القسم');

    statements.push(
      db.prepare(
        `INSERT OR IGNORE INTO policy_assignments
           (policy_id, target_type, target_value, assigned_by)
         VALUES (?, 'department', ?, ?)`
      ).bind(policy.id, dept, user.id),
      db.prepare(
        `INSERT OR IGNORE INTO compliance_records (policy_id, user_id)
         SELECT ?, id FROM users WHERE department = ? AND is_active = 1`
      ).bind(policy.id, dept)
    );
    details = `${policy.title} ← قسم ${dept}`;
  } else if (body.target_type === 'user') {
    // إسناد لموظفين محددين
    const ids = Array.isArray(body.user_ids)
      ? body.user_ids.map(Number).filter((n) => Number.isInteger(n) && n > 0)
      : [];
    if (!ids.length) return fail('يرجى اختيار موظف واحد على الأقل');
    if (ids.length > 200) return fail('عدد الموظفين كبير جداً');

    for (const uid of ids) {
      statements.push(
        db.prepare(
          `INSERT OR IGNORE INTO policy_assignments
             (policy_id, target_type, target_value, assigned_by)
           SELECT ?, 'user', CAST(id AS TEXT), ? FROM users
           WHERE id = ? AND is_active = 1`
        ).bind(policy.id, user.id, uid),
        db.prepare(
          `INSERT OR IGNORE INTO compliance_records (policy_id, user_id)
           SELECT ?, id FROM users WHERE id = ? AND is_active = 1`
        ).bind(policy.id, uid)
      );
    }
    details = `${policy.title} ← ${ids.length} موظف`;
  } else {
    return fail('نوع الإسناد غير صالح');
  }

  statements.push(auditStatement(db, user, 'إسناد سياسة', details, request));
  await db.batch(statements);

  return json({ ok: true });
}
