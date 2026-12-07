// =====================================================
// حادثة محددة
// GET  /api/incidents/:id   التفاصيل والملاحظات
// PUT  /api/incidents/:id   تغيير الحالة أو الإسناد (incidents.manage)
// POST /api/incidents/:id   إضافة ملاحظة تحقيق (incidents.manage)
// =====================================================

import { json, fail, readBody, toId } from '../../../lib/http.js';
import { can, requirePerm } from '../../../lib/auth.js';
import { text, oneOf, INCIDENT_STATUSES } from '../../../lib/validate.js';
import { auditStatement } from '../../../lib/audit.js';

const STATUS_LABELS = {
  new: 'جديد',
  in_progress: 'قيد المعالجة',
  resolved: 'تم الحل'
};

// جلب الحادثة بالمعرف
async function loadIncident(db, id) {
  if (!id) return null;
  return db
    .prepare(
      `SELECT i.*, r.full_name AS reporter_name,
              a.full_name AS assignee_name
       FROM incidents i
       LEFT JOIN users r ON r.id = i.reported_by
       LEFT JOIN users a ON a.id = i.assigned_to
       WHERE i.id = ?`
    )
    .bind(id)
    .first();
}

// عرض تفاصيل الحادثة
export async function onRequestGet({ params, env, data }) {
  const db = env.DB;
  const user = data.user;

  const incident = await loadIncident(db, toId(params.id));
  if (!incident) return fail('الحادثة غير موجودة', 404);

  // صاحب البلاغ يستطيع رؤية بلاغه حتى دون صلاحية العرض
  const owner = incident.reported_by === user.id;
  if (!can(user, 'incidents.view') && !owner) {
    return fail('ليس لديك صلاحية لعرض هذه الحادثة', 403);
  }

  const notes = await db
    .prepare(
      `SELECT n.note, n.created_at, u.full_name
       FROM incident_notes n LEFT JOIN users u ON u.id = n.user_id
       WHERE n.incident_id = ? ORDER BY n.created_at DESC, n.id DESC`
    )
    .bind(incident.id)
    .all();

  return json({ incident, notes: notes.results });
}

// تغيير حالة الحادثة أو الموظف المسؤول
export async function onRequestPut({ request, params, env, data }) {
  const db = env.DB;
  const user = data.user;

  const denied = requirePerm(user, 'incidents.manage');
  if (denied) return denied;

  const incident = await loadIncident(db, toId(params.id));
  if (!incident) return fail('الحادثة غير موجودة', 404);

  const body = await readBody(request);
  if (!body) return fail('بيانات الطلب غير صالحة');

  const status = oneOf(body.status, INCIDENT_STATUSES);
  if (!status) return fail('حالة الحادثة غير صالحة');

  // التحقق من الموظف المسؤول (اختياري)
  let assignee = null;
  if (body.assigned_to) {
    assignee = toId(body.assigned_to);
    const exists = assignee && await db
      .prepare('SELECT id FROM users WHERE id = ? AND is_active = 1')
      .bind(assignee)
      .first();
    if (!exists) return fail('الموظف المحدد غير موجود أو غير نشط');
  }

  const statements = [
    db.prepare(
      `UPDATE incidents SET status = ?, assigned_to = ?,
         resolved_at = CASE
           WHEN ? = 'resolved' THEN COALESCE(resolved_at, datetime('now'))
           ELSE NULL END
       WHERE id = ?`
    ).bind(status, assignee, status, incident.id)
  ];

  if (status !== incident.status) {
    statements.push(
      auditStatement(
        db, user, 'تغيير حالة حادثة',
        `${incident.title}: ${STATUS_LABELS[status]}`, request
      )
    );
  }
  if (assignee !== incident.assigned_to) {
    statements.push(
      auditStatement(db, user, 'إسناد حادثة', incident.title, request)
    );
  }

  await db.batch(statements);
  return json({ ok: true });
}

// إضافة ملاحظة تحقيق
export async function onRequestPost({ request, params, env, data }) {
  const db = env.DB;
  const user = data.user;

  const denied = requirePerm(user, 'incidents.manage');
  if (denied) return denied;

  const incident = await loadIncident(db, toId(params.id));
  if (!incident) return fail('الحادثة غير موجودة', 404);

  const body = await readBody(request);
  const note = body && text(body.note, 3, 1000);
  if (!note) return fail('نص الملاحظة مطلوب (3 أحرف على الأقل)');

  await db.batch([
    db.prepare(
      `INSERT INTO incident_notes (incident_id, user_id, note)
       VALUES (?, ?, ?)`
    ).bind(incident.id, user.id, note),
    auditStatement(db, user, 'إضافة ملاحظة تحقيق', incident.title, request)
  ]);

  return json({ ok: true }, 201);
}
