// =====================================================
// السياسات الأمنية
// GET  /api/policies   قائمة السياسات (policies.view)
// POST /api/policies   إضافة سياسة جديدة (policies.create)
// =====================================================

import { json, fail, readBody } from '../../../lib/http.js';
import { requirePerm } from '../../../lib/auth.js';
import { readPolicy } from '../../../lib/validate.js';
import { auditStatement } from '../../../lib/audit.js';

// عرض قائمة السياسات مع نسب الامتثال
export async function onRequestGet({ env, data }) {
  const denied = requirePerm(data.user, 'policies.view');
  if (denied) return denied;

  const { results } = await env.DB
    .prepare(
      `SELECT p.id, p.title, p.description, p.category, p.department,
              p.status, p.version, p.review_date, p.created_at,
              p.updated_at, u.full_name AS created_by_name,
              (SELECT COUNT(*) FROM compliance_records
                WHERE policy_id = p.id) AS assigned,
              (SELECT COUNT(*) FROM compliance_records
                WHERE policy_id = p.id AND status = 'compliant') AS compliant
       FROM policies p
       LEFT JOIN users u ON u.id = p.created_by
       ORDER BY p.updated_at DESC`
    )
    .all();

  return json({ policies: results });
}

// إضافة سياسة جديدة
export async function onRequestPost({ request, env, data }) {
  const db = env.DB;
  const user = data.user;

  const denied = requirePerm(user, 'policies.create');
  if (denied) return denied;

  const body = await readBody(request);
  if (!body) return fail('بيانات الطلب غير صالحة');

  const { policy, error } = readPolicy(body);
  if (error) return fail(error);

  const result = await db
    .prepare(
      `INSERT INTO policies (title, description, category, department,
         status, review_date, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      policy.title, policy.description, policy.category,
      policy.department, policy.status, policy.review_date, user.id
    )
    .run();

  const id = result.meta.last_row_id;

  // حفظ الإصدار الأول وتسجيل العملية
  await db.batch([
    db.prepare(
      `INSERT INTO policy_versions (policy_id, version, title, description,
         change_note, changed_by)
       VALUES (?, 1, ?, ?, 'الإصدار الأول', ?)`
    ).bind(id, policy.title, policy.description, user.id),
    auditStatement(db, user, 'إنشاء سياسة', policy.title, request)
  ]);

  return json({ id }, 201);
}
