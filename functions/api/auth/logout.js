// =====================================================
// تسجيل الخروج وإنهاء الجلسة
// POST /api/auth/logout
// =====================================================

import { json } from '../../../lib/http.js';
import { clearCookie } from '../../../lib/auth.js';
import { logAction } from '../../../lib/audit.js';

export async function onRequestPost({ request, env, data }) {
  const user = data.user;

  // حذف الجلسة من قاعدة البيانات
  await env.DB
    .prepare('DELETE FROM sessions WHERE token_hash = ?')
    .bind(user.tokenHash)
    .run();

  await logAction(env.DB, user, 'تسجيل الخروج', '', request);

  return json({ ok: true }, 200, { 'Set-Cookie': clearCookie() });
}
