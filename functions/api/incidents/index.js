// =====================================================
// الحوادث الأمنية
// GET  /api/incidents   القائمة (incidents.view أو بلاغات المستخدم فقط)
// POST /api/incidents   الإبلاغ عن حادثة (incidents.create)
// =====================================================

import { json, fail, readBody } from '../../../lib/http.js';
import { can, requirePerm } from '../../../lib/auth.js';
import { text, oneOf, SEVERITIES } from '../../../lib/validate.js';
import { auditStatement } from '../../../lib/audit.js';

export async function onRequestGet({ env, data }) {
  const user = data.user;
  const all = can(user, 'incidents.view');

  // من لا يملك صلاحية العرض يرى بلاغاته فقط
  if (!all && !can(user, 'incidents.create')) {
    return fail('ليس لديك صلاحية لعرض الحوادث', 403);
  }

  const where = all ? '' : 'WHERE i.reported_by = ?';
  let query = env.DB.prepare(
    `SELECT i.id, i.title, i.severity, i.status, i.created_at,
            i.resolved_at, i.reported_by, i.assigned_to,
            r.full_name AS reporter_name, a.full_name AS assignee_name
     FROM incidents i
     LEFT JOIN users r ON r.id = i.reported_by
     LEFT JOIN users a ON a.id = i.assigned_to
     ${where}
     ORDER BY i.created_at DESC`
  );
  if (!all) query = query.bind(user.id);

  const { results } = await query.all();
  return json({ incidents: results, scope: all ? 'all' : 'mine' });
}

// الإبلاغ عن حادثة جديدة
export async function onRequestPost({ request, env, data }) {
  const db = env.DB;
  const user = data.user;

  const denied = requirePerm(user, 'incidents.create');
  if (denied) return denied;

  const body = await readBody(request);
  if (!body) return fail('بيانات الطلب غير صالحة');

  const title = text(body.title, 5, 150);
  const description = text(body.description, 10, 3000);
  const severity = oneOf(body.severity, SEVERITIES);

  if (!title) return fail('عنوان الحادثة مطلوب (5 أحرف على الأقل)');
  if (!description) return fail('وصف الحادثة مطلوب (10 أحرف على الأقل)');
  if (!severity) return fail('يرجى اختيار مستوى الخطورة');

  const result = await db
    .prepare(
      `INSERT INTO incidents (title, description, severity, reported_by)
       VALUES (?, ?, ?, ?)`
    )
    .bind(title, description, severity, user.id)
    .run();

  await auditStatement(db, user, 'إبلاغ عن حادثة', title, request).run();

  return json({ id: result.meta.last_row_id }, 201);
}
