// =====================================================
// تسجيل الدخول
// POST /api/auth/login
// =====================================================

import { json, fail, readBody } from '../../../lib/http.js';
import { verifyPassword } from '../../../lib/crypto.js';
import { createSession, sessionCookie } from '../../../lib/auth.js';
import { logAction } from '../../../lib/audit.js';

// عدد المحاولات الفاشلة قبل القفل المؤقت
const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

const WRONG = 'اسم المستخدم أو كلمة المرور غير صحيحة';

export async function onRequestPost({ request, env }) {
  const db = env.DB;
  const body = await readBody(request);
  if (!body) {
    return fail('بيانات الطلب غير صالحة');
  }

  const login = String(body.username || '').trim().toLowerCase();
  const password = String(body.password || '');
  if (!login || !password || login.length > 120 || password.length > 128) {
    return fail('يرجى إدخال اسم المستخدم وكلمة المرور');
  }

  // البحث عن المستخدم باسم المستخدم أو البريد
  const user = await db
    .prepare(
      `SELECT id, full_name, username, role, password_hash, is_active,
              must_change_password, failed_attempts,
              locked_until > datetime('now') AS locked
       FROM users WHERE username = ? OR email = ?`
    )
    .bind(login, login)
    .first();

  if (!user || !user.password_hash) {
    return fail(WRONG, 401);
  }

  // الحساب مقفل مؤقتاً بسبب محاولات فاشلة
  if (user.locked) {
    return fail(
      `تم قفل الحساب مؤقتاً بسبب محاولات متكررة. حاول بعد ${LOCK_MINUTES} دقيقة`,
      423
    );
  }

  const valid = await verifyPassword(password, user.password_hash);

  // تسجيل محاولة فاشلة وقفل الحساب عند تجاوز الحد
  if (!valid) {
    const attempts = user.failed_attempts + 1;
    if (attempts >= MAX_ATTEMPTS) {
      await db
        .prepare(
          `UPDATE users SET failed_attempts = 0,
             locked_until = datetime('now', ?) WHERE id = ?`
        )
        .bind(`+${LOCK_MINUTES} minutes`, user.id)
        .run();
      await logAction(db, user, 'قفل حساب', 'تجاوز عدد المحاولات', request);
    } else {
      await db
        .prepare('UPDATE users SET failed_attempts = ? WHERE id = ?')
        .bind(attempts, user.id)
        .run();
    }
    return fail(WRONG, 401);
  }

  if (!user.is_active) {
    return fail('هذا الحساب معطل. تواصل مع مدير النظام', 403);
  }

  // نجاح الدخول: تصفير المحاولات وإنشاء جلسة
  await db.batch([
    db.prepare(
      `UPDATE users SET failed_attempts = 0, locked_until = NULL,
         last_login_at = datetime('now') WHERE id = ?`
    ).bind(user.id),
    db.prepare("DELETE FROM sessions WHERE expires_at <= datetime('now')")
  ]);

  const token = await createSession(db, user.id);
  await logAction(db, user, 'تسجيل الدخول', '', request);

  return json(
    {
      ok: true,
      must_change_password: user.must_change_password === 1
    },
    200,
    { 'Set-Cookie': sessionCookie(token) }
  );
}
