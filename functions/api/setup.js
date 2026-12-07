// =====================================================
// الإعداد الأولي للنظام (يعمل مرة واحدة فقط)
// GET  /api/setup  -> هل الإعداد مطلوب؟
// POST /api/setup  -> step: 'init'    إنشاء المدير والبيانات التجريبية
//                  -> step: 'account' توليد كلمة مرور لحساب تجريبي
//
// الحماية:
// - يتطلب مفتاح الإعداد SETUP_KEY المخزن كمتغير سري في Cloudflare
// - يتوقف نهائياً بعد إنشاء حساب المدير
// - كل كلمة مرور مؤقتة تُعرض مرة واحدة فقط
// =====================================================

import { json, fail, readBody } from '../../lib/http.js';
import {
  hashPassword,
  tempPassword,
  safeCompareText
} from '../../lib/crypto.js';
import { PERMISSIONS } from '../../lib/auth.js';
import { text, email } from '../../lib/validate.js';
import { seedStatements, DEMO_USERS } from '../../lib/seed.js';
import { auditStatement } from '../../lib/audit.js';

// هل تم تنفيذ الإعداد سابقاً؟
async function isDone(db) {
  const row = await db
    .prepare("SELECT value FROM system_settings WHERE key = 'setup_done'")
    .first();
  return Boolean(row);
}

export async function onRequestGet({ env }) {
  const done = await isDone(env.DB);
  return json({ needed: !done });
}

export async function onRequestPost({ request, env }) {
  const db = env.DB;

  // التأكد من تعريف مفتاح الإعداد في إعدادات Cloudflare
  if (!env.SETUP_KEY || env.SETUP_KEY.length < 8) {
    return fail(
      'لم يتم تعريف مفتاح الإعداد SETUP_KEY في إعدادات المشروع',
      500
    );
  }

  const body = await readBody(request);
  if (!body) {
    return fail('بيانات الطلب غير صالحة');
  }

  if (!safeCompareText(body.setup_key || '', env.SETUP_KEY)) {
    return fail('مفتاح الإعداد غير صحيح', 403);
  }

  if (body.step === 'init') {
    return initSystem(db, body, request);
  }
  if (body.step === 'account') {
    return createDemoPassword(db, body);
  }
  return fail('خطوة غير معروفة');
}

// الخطوة الأولى: إنشاء حساب المدير والبيانات التجريبية
async function initSystem(db, body, request) {
  if (await isDone(db)) {
    return fail('تم تنفيذ الإعداد الأولي مسبقاً', 409);
  }

  const name = text(body.admin_name, 3, 80);
  const mail = email(body.admin_email);
  if (!name) {
    return fail('يرجى إدخال اسم المدير (3 أحرف على الأقل)');
  }
  if (!mail) {
    return fail('البريد الإلكتروني للمدير غير صالح');
  }

  const password = tempPassword();
  const hash = await hashPassword(password);

  // تنفيذ كل العمليات كمعاملة واحدة: إما تنجح كلها أو لا شيء
  // إدراج setup_done أولاً يمنع تنفيذ الإعداد مرتين في نفس الوقت
  const statements = [
    db.prepare(
      "INSERT INTO system_settings (key, value) VALUES ('setup_done', datetime('now'))"
    ),
    db.prepare(
      `INSERT INTO users (full_name, username, email, password_hash, role,
         department, job_title, must_change_password)
       VALUES (?, 'admin', ?, ?, 'admin', 'الإدارة العليا', 'مدير النظام', 1)`
    ).bind(name, mail, hash),
    ...seedStatements(db),
    auditStatement(
      db,
      { id: null, full_name: name },
      'الإعداد الأولي للنظام',
      'إنشاء حساب المدير والبيانات التجريبية',
      request
    )
  ];

  try {
    await db.batch(statements);
  } catch (err) {
    console.error(err);
    return fail('تعذر تنفيذ الإعداد، ربما تم تنفيذه مسبقاً', 409);
  }

  return json({
    admin: { username: 'admin', password },
    accounts: DEMO_USERS.map((u) => u.username),
    permissions_count: PERMISSIONS.length
  });
}

// الخطوة الثانية: توليد كلمة مرور مؤقتة لحساب تجريبي
// تعمل فقط للحسابات التي لم تُولَّد لها كلمة مرور بعد
async function createDemoPassword(db, body) {
  const username = String(body.username || '');
  const demo = DEMO_USERS.find((u) => u.username === username);
  if (!demo) {
    return fail('الحساب غير موجود ضمن الحسابات التجريبية');
  }

  const password = tempPassword();
  const hash = await hashPassword(password);

  const result = await db
    .prepare(
      `UPDATE users SET password_hash = ?, must_change_password = 1
       WHERE username = ? AND password_hash = ''`
    )
    .bind(hash, username)
    .run();

  if (!result.meta.changes) {
    return fail('تم توليد كلمة مرور هذا الحساب مسبقاً', 409);
  }

  return json({
    username,
    full_name: demo.full_name,
    role: demo.role,
    active: demo.active === 1,
    password
  });
}
