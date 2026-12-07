// =====================================================
// تغيير كلمة المرور للمستخدم الحالي
// POST /api/auth/change-password
// =====================================================

import { json, fail, readBody } from '../../../lib/http.js';
import { hashPassword, verifyPassword } from '../../../lib/crypto.js';
import { passwordProblem } from '../../../lib/validate.js';
import { auditStatement } from '../../../lib/audit.js';

export async function onRequestPost({ request, env, data }) {
  const db = env.DB;
  const user = data.user;
  const body = await readBody(request);
  if (!body) {
    return fail('بيانات الطلب غير صالحة');
  }

  const current = String(body.current_password || '');
  const next = String(body.new_password || '');

  // التحقق من قوة كلمة المرور الجديدة
  const problem = passwordProblem(next);
  if (problem) {
    return fail(problem);
  }
  if (current === next) {
    return fail('كلمة المرور الجديدة يجب أن تختلف عن الحالية');
  }

  // التحقق من كلمة المرور الحالية
  const row = await db
    .prepare('SELECT password_hash FROM users WHERE id = ?')
    .bind(user.id)
    .first();
  const valid = await verifyPassword(current, row.password_hash);
  if (!valid) {
    return fail('كلمة المرور الحالية غير صحيحة');
  }

  const hash = await hashPassword(next);

  // حفظ كلمة المرور وإنهاء الجلسات الأخرى للمستخدم
  await db.batch([
    db.prepare(
      `UPDATE users SET password_hash = ?, must_change_password = 0
       WHERE id = ?`
    ).bind(hash, user.id),
    db.prepare(
      'DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?'
    ).bind(user.id, user.tokenHash),
    auditStatement(db, user, 'تغيير كلمة المرور', '', request)
  ]);

  return json({ ok: true });
}
