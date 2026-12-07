// =====================================================
// سجل النشاطات
// GET /api/audit-log?q=&from=&to=   (audit.view)
// =====================================================

import { json } from '../../lib/http.js';
import { requirePerm } from '../../lib/auth.js';
import { date } from '../../lib/validate.js';

export async function onRequestGet({ request, env, data }) {
  const denied = requirePerm(data.user, 'audit.view');
  if (denied) return denied;

  const params = new URL(request.url).searchParams;
  const from = date(params.get('from') || '') || '0000-01-01';
  const to = date(params.get('to') || '') || '9999-12-31';
  const q = String(params.get('q') || '').trim().slice(0, 100);
  const like = `%${q}%`;

  // البحث في اسم المستخدم والعملية والتفاصيل
  const { results } = await env.DB
    .prepare(
      `SELECT id, user_name, action, details, ip, created_at
       FROM audit_log
       WHERE date(created_at) BETWEEN ? AND ?
         AND (? = '' OR user_name LIKE ? OR action LIKE ? OR details LIKE ?)
       ORDER BY created_at DESC, id DESC
       LIMIT 500`
    )
    .bind(from, to, q, like, like, like)
    .all();

  return json({ entries: results });
}
