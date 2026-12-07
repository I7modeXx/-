// =====================================================
// التحقق من صحة المدخلات على الخادم
// =====================================================

// الأقسام المعتمدة في المنظمة
export const DEPARTMENTS = [
  'الإدارة العليا',
  'الأمن السيبراني',
  'تقنية المعلومات',
  'الموارد البشرية',
  'المالية',
  'العمليات'
];

// تصنيفات السياسات
export const CATEGORIES = [
  'إدارة الهوية والوصول',
  'حماية البيانات',
  'أمن الشبكات',
  'أمن الأجهزة',
  'أمن التطبيقات',
  'استمرارية الأعمال',
  'الاستخدام المقبول'
];

export const POLICY_STATUSES = ['draft', 'active', 'review', 'archived'];
export const COMPLIANCE_STATUSES = ['compliant', 'non_compliant', 'review'];
export const SEVERITIES = ['low', 'medium', 'high', 'critical'];
export const INCIDENT_STATUSES = ['new', 'in_progress', 'resolved'];

// تنظيف نص والتحقق من طوله
// يرجع النص المنظف أو null إذا كان غير صالح
export function text(value, min, max) {
  if (typeof value !== 'string') return null;
  const clean = value.trim();
  if (clean.length < min || clean.length > max) return null;
  return clean;
}

// التحقق من البريد الإلكتروني
export function email(value) {
  const clean = text(value, 5, 120);
  if (!clean) return null;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean) ? clean.toLowerCase() : null;
}

// التحقق من اسم المستخدم (أحرف إنجليزية وأرقام ونقطة وشرطة)
export function username(value) {
  const clean = text(value, 3, 40);
  if (!clean) return null;
  return /^[a-zA-Z0-9._-]+$/.test(clean) ? clean.toLowerCase() : null;
}

// التحقق من التاريخ بصيغة YYYY-MM-DD
export function date(value) {
  if (typeof value !== 'string') return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = new Date(value + 'T00:00:00Z');
  return isNaN(d.getTime()) ? null : value;
}

// التحقق من أن القيمة ضمن قائمة مسموحة
export function oneOf(value, list) {
  return list.includes(value) ? value : null;
}

// التحقق من قوة كلمة المرور الجديدة
// يرجع رسالة خطأ أو null إذا كانت مقبولة
export function passwordProblem(value) {
  if (typeof value !== 'string' || value.length < 8) {
    return 'كلمة المرور يجب ألا تقل عن 8 أحرف';
  }
  if (value.length > 128) {
    return 'كلمة المرور طويلة جداً';
  }
  if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) {
    return 'كلمة المرور يجب أن تحتوي على أحرف وأرقام';
  }
  return null;
}

// التحقق من حقول السياسة (مشتركة بين الإضافة والتعديل)
export function readPolicy(body) {
  const policy = {
    title: text(body.title, 3, 150),
    description: text(body.description, 10, 4000),
    category: oneOf(body.category, CATEGORIES),
    department: oneOf(body.department, DEPARTMENTS),
    status: oneOf(body.status, POLICY_STATUSES),
    review_date: date(body.review_date)
  };

  if (!policy.title) {
    return { error: 'عنوان السياسة مطلوب (3 أحرف على الأقل)' };
  }
  if (!policy.description) {
    return { error: 'وصف السياسة مطلوب (10 أحرف على الأقل)' };
  }
  if (!policy.category) return { error: 'يرجى اختيار تصنيف السياسة' };
  if (!policy.department) return { error: 'يرجى اختيار القسم المسؤول' };
  if (!policy.status) return { error: 'حالة السياسة غير صالحة' };
  if (!policy.review_date) return { error: 'يرجى تحديد تاريخ المراجعة' };
  return { policy };
}
