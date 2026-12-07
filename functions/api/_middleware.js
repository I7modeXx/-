// =====================================================
// وسيط مشترك لجميع مسارات /api
// - حماية من الطلبات القادمة من مواقع أخرى
// - التحقق من الجلسة وتحميل المستخدم الحالي
// - إلزام تغيير كلمة المرور المؤقتة قبل أي عملية
// =====================================================

import { fail } from '../../lib/http.js';
import { getCookie } from '../../lib/http.js';
import { COOKIE_NAME, userFromToken } from '../../lib/auth.js';

// المسارات التي لا تحتاج تسجيل دخول
const PUBLIC_PATHS = ['/api/auth/login', '/api/setup'];

// المسارات المسموحة قبل تغيير كلمة المرور المؤقتة
const FIRST_LOGIN_PATHS = [
  '/api/auth/me',
  '/api/auth/logout',
  '/api/auth/change-password'
];

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, '');

  // التأكد من ربط قاعدة البيانات
  if (!env.DB) {
    return fail('قاعدة البيانات غير مربوطة. راجع إعداد الربط DB', 500);
  }

  // منع الطلبات المعدِّلة القادمة من نطاق آخر
  if (request.method !== 'GET') {
    const origin = request.headers.get('Origin');
    if (origin && origin !== url.origin) {
      return fail('طلب غير مسموح', 403);
    }
  }

  try {
    if (PUBLIC_PATHS.includes(path)) {
      return await context.next();
    }

    // التحقق من صلاحية الجلسة
    const token = getCookie(request, COOKIE_NAME);
    const user = await userFromToken(env.DB, token);
    if (!user) {
      return fail('انتهت الجلسة، يرجى تسجيل الدخول مجدداً', 401);
    }

    // إلزام المستخدم بتغيير كلمة المرور المؤقتة
    if (user.must_change_password && !FIRST_LOGIN_PATHS.includes(path)) {
      return fail('يجب تغيير كلمة المرور المؤقتة أولاً', 403);
    }

    context.data.user = user;
    return await context.next();
  } catch (err) {
    console.error(err);
    return fail('حدث خطأ غير متوقع في الخادم', 500);
  }
}
