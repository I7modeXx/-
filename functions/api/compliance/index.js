// =====================================================
// الامتثال
// GET  /api/compliance            جميع السجلات (compliance.view)
// GET  /api/compliance?scope=mine سياسات المستخدم الحالي (أي مستخدم)
// POST /api/compliance            إقرار الموظف بقراءة سياسة
// =====================================================

import { json, fail, readBody, toId } from '../../../lib/http.js';
import { can } from '../../../lib/auth.js';
import { auditStatement } from '../../../lib/audit.js';

export async function onRequestGet({ request, env, data }) {
  const db = env.DB;
  const user = data.user;
  const scope = new URL(request.url).searchParams.get('scope');

  // سياسات المستخدم الحالي فقط
  if (scope === 'mine') {
    const { results } = await db
      .prepare(
        `SELECT c.id, c.status, c.acknowledged_at, c.notes, c.created_at,
                p.title, p.description, p.category, p.version
         FROM compliance_records c
         JOIN policies p ON p.id = c.policy_id
         WHERE c.user_id = ? AND p.status <> 'archived'
         ORDER BY c.acknowledged_at IS NOT NULL, p.title`
      )
      .bind(user.id)
      .all();
    return json({ records: results });
  }

  // جميع السجلات تتطلب صلاحية عرض الامتثال
  if (!can(user, 'compliance.view')) {
    return fail('ليس لديك صلاحية لعرض سجلات الامتثال', 403);
  }

  const { results } = await db
    .prepare(
      `SELECT c.id, c.status, c.acknowledged_at, c.reviewed_at, c.notes,
              c.policy_id, p.title AS policy_title,
              c.user_id, u.full_name, u.department,
              r.full_name AS reviewed_by_name
       FROM compliance_records c
       JOIN policies p ON p.id = c.policy_id
       JOIN users u ON u.id = c.user_id
       LEFT JOIN users r ON r.id = c.reviewed_by
       ORDER BY u.full_name, p.title`
    )
    .all();

  return json({ records: results });
}

// إقرار الموظف بقراءة السياسة المسندة إليه
export async function onRequestPost({ request, env, data }) {
  const db = env.DB;
  const user = data.user;
  const body = await readBody(request);
  if (!body) return fail('بيانات الطلب غير صالحة');

  const id = toId(body.record_id);
  const record = id && await db
    .prepare(
      `SELECT c.id, c.acknowledged_at, p.title
       FROM compliance_records c JOIN policies p ON p.id = c.policy_id
       WHERE c.id = ? AND c.user_id = ?`
    )
    .bind(id, user.id)
    .first();

  // يُسمح فقط بالإقرار على السجلات الخاصة بالمستخدم نفسه
  if (!record) return fail('السجل غير موجود', 404);
  if (record.acknowledged_at) return fail('تم الإقرار بهذه السياسة مسبقاً');

  await db.batch([
    db.prepare(
      `UPDATE compliance_records SET acknowledged_at = datetime('now')
       WHERE id = ?`
    ).bind(record.id),
    auditStatement(db, user, 'الإقرار بسياسة', record.title, request)
  ]);

  return json({ ok: true });
}
