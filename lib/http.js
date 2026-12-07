// =====================================================
// دوال مساعدة للتعامل مع الطلبات والاستجابات
// =====================================================

// إرجاع استجابة JSON
export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...headers
    }
  });
}

// إرجاع رسالة خطأ بالعربية
export function fail(message, status = 400) {
  return json({ error: message }, status);
}

// قراءة جسم الطلب بصيغة JSON بأمان
export async function readBody(request) {
  const type = request.headers.get('Content-Type') || '';
  if (!type.includes('application/json')) {
    return null;
  }
  try {
    const body = await request.json();
    return body && typeof body === 'object' ? body : null;
  } catch (e) {
    return null;
  }
}

// قراءة قيمة ملف تعريف ارتباط محدد
export function getCookie(request, name) {
  const header = request.headers.get('Cookie') || '';
  const parts = header.split(';');
  for (const part of parts) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) {
      return rest.join('=');
    }
  }
  return null;
}

// عنوان IP الخاص بالطلب (يُستخدم في سجل النشاطات)
export function clientIp(request) {
  return request.headers.get('CF-Connecting-IP') || '';
}

// تحويل المعرف القادم من الرابط إلى رقم صحيح
export function toId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}
