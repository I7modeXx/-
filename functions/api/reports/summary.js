// =====================================================
// التقارير
// GET /api/reports/summary?from=&to=&cstatus=&istatus=
//     ملخص التقارير (reports.view)
// GET /api/reports/summary?...&format=csv&section=employees
//     تصدير قسم من التقرير بصيغة CSV (reports.export)
// =====================================================

import { json, fail } from '../../../lib/http.js';
import { requirePerm } from '../../../lib/auth.js';
import * as v from '../../../lib/validate.js';
import { logAction } from '../../../lib/audit.js';

// أسماء الحالات بالعربية لملفات CSV
const LABELS = {
  compliant: 'ملتزم',
  non_compliant: 'غير ملتزم',
  review: 'قيد المراجعة',
  draft: 'مسودة',
  active: 'فعالة',
  archived: 'مؤرشفة',
  low: 'منخفض',
  medium: 'متوسط',
  high: 'مرتفع',
  critical: 'حرج',
  new: 'جديد',
  in_progress: 'قيد المعالجة',
  resolved: 'تم الحل'
};

// قراءة عوامل التصفية من الرابط
function readFilters(params) {
  return {
    from: v.date(params.get('from') || '') || '0000-01-01',
    to: v.date(params.get('to') || '') || '9999-12-31',
    cstatus: v.oneOf(params.get('cstatus'), v.COMPLIANCE_STATUSES) || '',
    istatus: v.oneOf(params.get('istatus'), v.INCIDENT_STATUSES) || ''
  };
}

// جلب بيانات التقرير كاملة
async function loadReport(db, f) {
  const [summary, employees, policies, incidents] = await db.batch([
    // ملخص الامتثال
    db.prepare(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(status = 'compliant'), 0) AS compliant,
              COALESCE(SUM(status = 'non_compliant'), 0) AS non_compliant,
              COALESCE(SUM(status = 'review'), 0) AS review,
              COALESCE(SUM(acknowledged_at IS NULL), 0) AS pending_ack
       FROM compliance_records
       WHERE date(created_at) BETWEEN ? AND ?
         AND (? = '' OR status = ?)`
    ).bind(f.from, f.to, f.cstatus, f.cstatus),

    // امتثال الموظفين
    db.prepare(
      `SELECT u.full_name, u.department, COUNT(c.id) AS total,
              SUM(c.status = 'compliant') AS compliant,
              SUM(c.status = 'non_compliant') AS non_compliant,
              SUM(c.status = 'review') AS review,
              SUM(c.acknowledged_at IS NULL) AS pending_ack
       FROM compliance_records c JOIN users u ON u.id = c.user_id
       WHERE date(c.created_at) BETWEEN ? AND ?
         AND (? = '' OR c.status = ?)
       GROUP BY u.id ORDER BY u.full_name`
    ).bind(f.from, f.to, f.cstatus, f.cstatus),

    // حالة السياسات
    db.prepare(
      `SELECT p.title, p.category, p.department, p.status, p.version,
              p.review_date,
              (SELECT COUNT(*) FROM compliance_records
                WHERE policy_id = p.id) AS assigned,
              (SELECT COUNT(*) FROM compliance_records
                WHERE policy_id = p.id AND status = 'compliant') AS compliant
       FROM policies p
       WHERE date(p.created_at) BETWEEN ? AND ?
       ORDER BY p.title`
    ).bind(f.from, f.to),

    // الحوادث الأمنية
    db.prepare(
      `SELECT i.title, i.severity, i.status, i.created_at, i.resolved_at,
              r.full_name AS reporter_name, a.full_name AS assignee_name
       FROM incidents i
       LEFT JOIN users r ON r.id = i.reported_by
       LEFT JOIN users a ON a.id = i.assigned_to
       WHERE date(i.created_at) BETWEEN ? AND ?
         AND (? = '' OR i.status = ?)
       ORDER BY i.created_at DESC`
    ).bind(f.from, f.to, f.istatus, f.istatus)
  ]);

  return {
    summary: summary.results[0],
    employees: employees.results,
    policies: policies.results,
    incidents: incidents.results
  };
}

// تهيئة قيمة لخلية CSV (مع منع حقن الصيغ في برامج الجداول)
function cell(value) {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@]/.test(text)) {
    text = "'" + text;
  }
  return '"' + text.replace(/"/g, '""') + '"';
}

// نسبة مئوية
function pct(part, total) {
  return total ? Math.round((part / total) * 100) + '%' : '-';
}

// بناء محتوى CSV لقسم معين
function buildCsv(report, section) {
  let rows = [];

  if (section === 'employees') {
    rows.push(['الموظف', 'القسم', 'عدد السياسات', 'ملتزم', 'غير ملتزم',
      'قيد المراجعة', 'بانتظار الإقرار', 'نسبة الامتثال']);
    for (const r of report.employees) {
      rows.push([r.full_name, r.department, r.total, r.compliant,
        r.non_compliant, r.review, r.pending_ack, pct(r.compliant, r.total)]);
    }
  } else if (section === 'policies') {
    rows.push(['السياسة', 'التصنيف', 'القسم المسؤول', 'الحالة', 'الإصدار',
      'تاريخ المراجعة', 'المسندة', 'نسبة الامتثال']);
    for (const r of report.policies) {
      rows.push([r.title, r.category, r.department, LABELS[r.status],
        r.version, r.review_date, r.assigned, pct(r.compliant, r.assigned)]);
    }
  } else if (section === 'incidents') {
    rows.push(['الحادثة', 'الخطورة', 'الحالة', 'المبلِّغ', 'المسؤول',
      'تاريخ الإبلاغ', 'تاريخ الحل']);
    for (const r of report.incidents) {
      rows.push([r.title, LABELS[r.severity], LABELS[r.status],
        r.reporter_name, r.assignee_name || 'غير مسند',
        r.created_at, r.resolved_at || '']);
    }
  } else {
    return null;
  }

  // إضافة BOM ليظهر النص العربي بشكل صحيح في Excel
  return '﻿' + rows.map((row) => row.map(cell).join(',')).join('\r\n');
}

export async function onRequestGet({ request, env, data }) {
  const db = env.DB;
  const user = data.user;

  const denied = requirePerm(user, 'reports.view');
  if (denied) return denied;

  const params = new URL(request.url).searchParams;
  const filters = readFilters(params);
  const report = await loadReport(db, filters);

  // التصدير بصيغة CSV يتطلب صلاحية منفصلة
  if (params.get('format') === 'csv') {
    const exportDenied = requirePerm(user, 'reports.export');
    if (exportDenied) return exportDenied;

    const section = params.get('section');
    const csv = buildCsv(report, section);
    if (!csv) return fail('نوع التقرير غير صالح');

    const names = {
      employees: 'امتثال الموظفين',
      policies: 'حالة السياسات',
      incidents: 'الحوادث الأمنية'
    };
    await logAction(db, user, 'تصدير تقرير', `تقرير ${names[section]}`, request);

    return new Response(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition':
          `attachment; filename="report-${section}.csv"`,
        'Cache-Control': 'no-store'
      }
    });
  }

  return json(report);
}
