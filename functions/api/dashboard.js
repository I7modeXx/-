// =====================================================
// بيانات لوحة التحكم
// GET /api/dashboard   (dashboard.view)
// =====================================================

import { json } from '../../lib/http.js';
import { requirePerm } from '../../lib/auth.js';

export async function onRequestGet({ env, data }) {
  const db = env.DB;
  const denied = requirePerm(data.user, 'dashboard.view');
  if (denied) return denied;

  // تنفيذ جميع الاستعلامات في طلب واحد لقاعدة البيانات
  const [counts, byDept, bySeverity, byStatus, recent, done] =
    await db.batch([
      // الأرقام الرئيسية
      db.prepare(
        `SELECT
           (SELECT COUNT(*) FROM users WHERE is_active = 1) AS employees,
           (SELECT COUNT(*) FROM policies) AS policies,
           (SELECT COUNT(*) FROM policies WHERE status = 'active')
             AS active_policies,
           (SELECT COUNT(*) FROM policies
             WHERE status = 'review'
                OR (status = 'active' AND review_date <= date('now')))
             AS pending_reviews,
           (SELECT COUNT(*) FROM compliance_records) AS records,
           (SELECT COUNT(*) FROM compliance_records
             WHERE status = 'compliant') AS compliant,
           (SELECT COUNT(*) FROM compliance_records
             WHERE status = 'non_compliant') AS non_compliant,
           (SELECT COUNT(*) FROM compliance_records
             WHERE acknowledged_at IS NULL) AS pending_ack,
           (SELECT COUNT(*) FROM incidents WHERE status <> 'resolved')
             AS open_incidents`
      ),

      // الامتثال حسب القسم
      db.prepare(
        `SELECT u.department, COUNT(*) AS total,
                SUM(c.status = 'compliant') AS compliant
         FROM compliance_records c JOIN users u ON u.id = c.user_id
         GROUP BY u.department ORDER BY u.department`
      ),

      // الحوادث المفتوحة حسب الخطورة
      db.prepare(
        `SELECT severity, COUNT(*) AS total FROM incidents
         WHERE status <> 'resolved' GROUP BY severity`
      ),

      // السياسات حسب الحالة
      db.prepare(
        'SELECT status, COUNT(*) AS total FROM policies GROUP BY status'
      ),

      // آخر النشاطات
      db.prepare(
        `SELECT user_name, action, details, created_at FROM audit_log
         ORDER BY created_at DESC, id DESC LIMIT 8`
      ),

      // آخر الأعمال المكتملة (إقرارات وحوادث محلولة)
      db.prepare(
        `SELECT 'ack' AS kind, u.full_name AS who, p.title AS what,
                c.acknowledged_at AS done_at
         FROM compliance_records c
         JOIN users u ON u.id = c.user_id
         JOIN policies p ON p.id = c.policy_id
         WHERE c.acknowledged_at IS NOT NULL
         UNION ALL
         SELECT 'resolved', COALESCE(a.full_name, ''), i.title, i.resolved_at
         FROM incidents i LEFT JOIN users a ON a.id = i.assigned_to
         WHERE i.status = 'resolved'
         ORDER BY done_at DESC LIMIT 6`
      )
    ]);

  const c = counts.results[0];
  const percent = c.records ? Math.round((c.compliant / c.records) * 100) : 0;

  return json({
    stats: { ...c, compliance_percent: percent },
    by_department: byDept.results,
    by_severity: bySeverity.results,
    by_status: byStatus.results,
    recent: recent.results,
    completed: done.results
  });
}
