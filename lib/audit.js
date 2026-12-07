// =====================================================
// تسجيل العمليات في سجل النشاطات
// =====================================================

import { clientIp } from './http.js';

// إنشاء جملة إدراج في سجل النشاطات (للاستخدام داخل batch)
export function auditStatement(db, user, action, details, request) {
  return db
    .prepare(
      `INSERT INTO audit_log (user_id, user_name, action, details, ip)
       VALUES (?, ?, ?, ?, ?)`
    )
    .bind(
      user ? user.id : null,
      user ? user.full_name : '',
      action,
      details || '',
      request ? clientIp(request) : ''
    );
}

// تسجيل عملية مباشرة
export async function logAction(db, user, action, details, request) {
  await auditStatement(db, user, action, details, request).run();
}
