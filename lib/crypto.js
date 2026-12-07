// =====================================================
// دوال التشفير: تجزئة كلمات المرور وتوليد الرموز
// تعتمد على Web Crypto المتوفر في بيئة Cloudflare
// =====================================================

// عدد دورات PBKDF2 (الحد الأقصى المسموح في Cloudflare هو 100000)
const ITERATIONS = 100000;

// تحويل البايتات إلى Base64
function toBase64(bytes) {
  let text = '';
  for (const b of bytes) {
    text += String.fromCharCode(b);
  }
  return btoa(text);
}

// تحويل Base64 إلى بايتات
function fromBase64(value) {
  const text = atob(value);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) {
    bytes[i] = text.charCodeAt(i);
  }
  return bytes;
}

// تحويل البايتات إلى نص سداسي عشري
function toHex(bytes) {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// اشتقاق مفتاح من كلمة المرور والملح
async function derive(password, salt, iterations) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    key,
    256
  );
  return new Uint8Array(bits);
}

// مقارنة ثابتة الزمن لمنع هجمات التوقيت
function safeEqual(a, b) {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

// تجزئة كلمة المرور مع ملح عشوائي فريد
// الصيغة المخزنة: pbkdf2$الدورات$الملح$التجزئة
export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(password, salt, ITERATIONS);
  return `pbkdf2$${ITERATIONS}$${toBase64(salt)}$${toBase64(hash)}`;
}

// التحقق من كلمة المرور مقابل التجزئة المخزنة
export async function verifyPassword(password, stored) {
  if (!stored || !stored.startsWith('pbkdf2$')) {
    return false;
  }
  const [, iter, saltText, hashText] = stored.split('$');
  const expected = fromBase64(hashText);
  const actual = await derive(password, fromBase64(saltText), Number(iter));
  return safeEqual(actual, expected);
}

// توليد رمز عشوائي آمن (يُستخدم لرموز الجلسات)
export function randomToken(size = 32) {
  return toHex(crypto.getRandomValues(new Uint8Array(size)));
}

// تجزئة SHA-256 (لتخزين رموز الجلسات بشكل آمن)
export async function sha256(value) {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return toHex(new Uint8Array(digest));
}

// توليد كلمة مرور مؤقتة سهلة القراءة
// تستبعد الأحرف المتشابهة مثل O و 0 و l و 1
export function tempPassword() {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnpqrstuvwxyz';
  const digits = '23456789';
  const all = upper + lower + digits;
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const chars = [];
  for (let i = 0; i < bytes.length; i++) {
    let set = all;
    if (i === 0) set = upper;
    if (i === 1) set = lower;
    if (i === 2) set = digits;
    chars.push(set[bytes[i] % set.length]);
  }
  return chars.join('');
}

// مقارنة نصين بزمن ثابت (لمفتاح الإعداد الأولي)
export function safeCompareText(a, b) {
  const enc = new TextEncoder();
  return safeEqual(enc.encode(String(a)), enc.encode(String(b)));
}
