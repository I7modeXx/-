// =====================================================
// بيانات المستخدم الحالي وصلاحياته
// GET /api/auth/me
// =====================================================

import { json } from '../../../lib/http.js';
import { PERMISSIONS } from '../../../lib/auth.js';

export async function onRequestGet({ env, data }) {
  const user = data.user;

  // عدد السياسات التي تنتظر إقرار المستخدم (للإشعارات)
  const row = await env.DB
    .prepare(
      `SELECT COUNT(*) AS total FROM compliance_records c
       JOIN policies p ON p.id = c.policy_id
       WHERE c.user_id = ? AND c.acknowledged_at IS NULL
         AND p.status <> 'archived'`
    )
    .bind(user.id)
    .first();

  // مدير النظام يملك جميع الصلاحيات
  const permissions = user.role === 'admin' ? PERMISSIONS : user.permissions;

  return json({
    user: {
      id: user.id,
      full_name: user.full_name,
      username: user.username,
      email: user.email,
      role: user.role,
      department: user.department,
      job_title: user.job_title,
      must_change_password: user.must_change_password === 1,
      permissions
    },
    pending_ack: row.total
  });
}
