// =====================================================
// الدوال المشتركة لجميع الصفحات الداخلية
// - الاتصال بالخادم
// - التحقق من الجلسة والصلاحيات
// - بناء القائمة الجانبية والشريط العلوي
// - الإشعارات والنوافذ المنبثقة والتنسيق
// =====================================================

// ---------- الأيقونات (SVG مضمنة) ----------
const ICONS = {
  shield: '<path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3z"/>',
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1"/>' +
    '<rect x="14" y="3" width="7" height="5" rx="1"/>' +
    '<rect x="14" y="12" width="7" height="9" rx="1"/>' +
    '<rect x="3" y="16" width="7" height="5" rx="1"/>',
  policy: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/>' +
    '<path d="M14 3v5h5M9 13h6M9 17h6"/>',
  compliance: '<path d="M9 11l2 2 4-4"/><rect x="4" y="4" width="16" height="17" rx="2"/>' +
    '<path d="M9 2h6v4H9z"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/>' +
    '<path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.8.7 3 2.5 3 5.2"/>',
  incident: '<path d="M12 3L2 20h20L12 3z"/><path d="M12 10v4M12 17.5v.5"/>',
  reports: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  audit: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  key: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/>' +
    '<path d="M10 16l-4-4 4-4M6 12h10"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4l2-2z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/>' +
    '<circle cx="12" cy="12" r="3"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  print: '<path d="M7 9V3h10v6M7 18H4v-7h16v7h-3M7 14h10v7H7z"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M4 20h16"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/>' +
    '<path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  reset: '<path d="M4 12a8 8 0 1 0 2.3-5.7L4 8.5M4 4v4.5h4.5"/>',
  power: '<path d="M12 3v9M6.3 6.3a8 8 0 1 0 11.4 0"/>',
  activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.5"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/>' +
    '<circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/>' +
    '<circle cx="4.5" cy="18" r="1"/>',
  percent: '<path d="M19 5L5 19"/><circle cx="7" cy="7" r="2.5"/>' +
    '<circle cx="17" cy="17" r="2.5"/>'
};

// إنشاء عنصر SVG لأيقونة
function icon(name, size = 20) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" ` +
    'fill="none" stroke="currentColor" stroke-width="1.8" ' +
    `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
    `${ICONS[name] || ''}</svg>`;
}

// ---------- أيقونات شريط التنقل العائم ----------
// short: الاسم القصير تحت الأيقونة، label: الاسم الكامل عند تمرير المؤشر
// perm: الصلاحيات المطلوبة (يكفي امتلاك واحدة منها)
const NAV_ITEMS = [
  { page: 'dashboard', href: 'dashboard.html', short: 'الرئيسية',
    label: 'لوحة التحكم', icon: 'dashboard', perm: ['dashboard.view'] },
  { page: 'policies', href: 'policies.html', short: 'السياسات',
    label: 'السياسات الأمنية', icon: 'policy', perm: ['policies.view'] },
  { page: 'compliance', href: 'compliance.html', short: 'الامتثال',
    label: 'الامتثال وسياساتي', icon: 'compliance', perm: [] },
  { page: 'employees', href: 'employees.html', short: 'الموظفون',
    label: 'إدارة الموظفين', icon: 'users', perm: ['employees.view'] },
  { page: 'incidents', href: 'incidents.html', short: 'الحوادث',
    label: 'الحوادث الأمنية', icon: 'incident',
    perm: ['incidents.view', 'incidents.create'] },
  { page: 'reports', href: 'reports.html', short: 'التقارير',
    label: 'التقارير والإحصائيات', icon: 'reports', perm: ['reports.view'] },
  { page: 'audit', href: 'audit-log.html', short: 'السجل',
    label: 'سجل النشاطات', icon: 'audit', perm: ['audit.view'] }
];

// أيقونة حساب المستخدم في نهاية الشريط
const ACCOUNT_ITEM = {
  page: 'password',
  href: 'change-password.html',
  short: 'حسابي',
  label: 'تغيير كلمة المرور',
  icon: 'key'
};

// ---------- النصوص العربية للحالات والقيم ----------
const LABELS = {
  role: {
    admin: 'مدير النظام',
    officer: 'مسؤول الأمن السيبراني',
    employee: 'موظف'
  },
  policy: {
    draft: 'مسودة',
    active: 'فعالة',
    review: 'قيد المراجعة',
    archived: 'مؤرشفة'
  },
  compliance: {
    compliant: 'ملتزم',
    non_compliant: 'غير ملتزم',
    review: 'قيد المراجعة'
  },
  severity: {
    low: 'منخفض',
    medium: 'متوسط',
    high: 'مرتفع',
    critical: 'حرج'
  },
  incident: {
    new: 'جديد',
    in_progress: 'قيد المعالجة',
    resolved: 'تم الحل'
  }
};

// ألوان الشارات لكل قيمة
const BADGE_COLORS = {
  draft: 'gray',
  active: 'green',
  review: 'amber',
  archived: 'slate',
  compliant: 'green',
  non_compliant: 'red',
  low: 'slate',
  medium: 'amber',
  high: 'red',
  critical: 'red',
  new: 'slate',
  in_progress: 'amber',
  resolved: 'green'
};

// الأقسام والتصنيفات (مطابقة لما يقبله الخادم)
const DEPARTMENTS = [
  'الإدارة العليا',
  'الأمن السيبراني',
  'تقنية المعلومات',
  'الموارد البشرية',
  'المالية',
  'العمليات'
];

const CATEGORIES = [
  'إدارة الهوية والوصول',
  'حماية البيانات',
  'أمن الشبكات',
  'أمن الأجهزة',
  'أمن التطبيقات',
  'استمرارية الأعمال',
  'الاستخدام المقبول'
];

// الصلاحيات مجمعة حسب القسم (لواجهة اختيار الصلاحيات)
const PERMISSION_GROUPS = [
  { title: 'لوحة التحكم', items: [
    ['dashboard.view', 'عرض لوحة التحكم']
  ] },
  { title: 'السياسات', items: [
    ['policies.view', 'عرض السياسات'],
    ['policies.create', 'إنشاء السياسات'],
    ['policies.edit', 'تعديل وإسناد السياسات'],
    ['policies.delete', 'حذف السياسات']
  ] },
  { title: 'الامتثال', items: [
    ['compliance.view', 'عرض الامتثال'],
    ['compliance.update', 'تحديث الامتثال']
  ] },
  { title: 'الموظفون', items: [
    ['employees.view', 'عرض الموظفين'],
    ['employees.create', 'إنشاء الموظفين'],
    ['employees.edit', 'تعديل الموظفين']
  ] },
  { title: 'الحوادث', items: [
    ['incidents.view', 'عرض الحوادث'],
    ['incidents.create', 'الإبلاغ عن الحوادث'],
    ['incidents.manage', 'إدارة الحوادث']
  ] },
  { title: 'التقارير والسجل', items: [
    ['reports.view', 'عرض التقارير'],
    ['reports.export', 'تصدير التقارير'],
    ['audit.view', 'عرض سجل النشاطات']
  ] }
];

// ---------- الاتصال بالخادم ----------
// يرسل الطلب ويرجع البيانات، أو يرمي خطأ برسالة عربية
async function api(path, options = {}) {
  const settings = {
    method: options.method || 'GET',
    credentials: 'same-origin',
    headers: {}
  };
  if (options.body !== undefined) {
    settings.headers['Content-Type'] = 'application/json';
    settings.body = JSON.stringify(options.body);
  }

  let response;
  try {
    response = await fetch(path, settings);
  } catch (e) {
    throw new Error('تعذر الاتصال بالخادم، تحقق من الاتصال بالشبكة');
  }

  // انتهاء الجلسة: العودة لصفحة الدخول
  if (response.status === 401 && !options.noRedirect) {
    window.location.href = 'index.html';
    throw new Error('انتهت الجلسة');
  }

  let data = {};
  try {
    data = await response.json();
  } catch (e) {
    data = {};
  }

  if (!response.ok) {
    throw new Error(data.error || 'حدث خطأ غير متوقع');
  }
  return data;
}

// ---------- الصلاحيات ----------
function hasPerm(user, perm) {
  return user.role === 'admin' || user.permissions.includes(perm);
}

function hasAny(user, list) {
  return list.length === 0 || list.some((p) => hasPerm(user, p));
}

// أول صفحة مسموحة للمستخدم بعد الدخول
function homePage(user) {
  return hasPerm(user, 'dashboard.view') ? 'dashboard.html' : 'compliance.html';
}

// ---------- تهيئة الصفحة الداخلية ----------
// تتحقق من الجلسة، تبني القائمة، وتتحقق من صلاحية الصفحة
// ترجع المستخدم الحالي أو null إذا لم يُسمح بالوصول
async function initPage() {
  const body = document.body;
  const page = body.dataset.page;
  const needed = body.dataset.perm ? body.dataset.perm.split(' ') : [];

  let me;
  try {
    me = await api('/api/auth/me');
  } catch (e) {
    return null;
  }

  const user = me.user;

  // إلزام تغيير كلمة المرور المؤقتة
  if (user.must_change_password && page !== 'password') {
    window.location.href = 'change-password.html';
    return null;
  }

  renderDock(user, me.pending_ack, page);
  renderTopbar(user, me.pending_ack);

  // منع الوصول للصفحة عند عدم امتلاك الصلاحية
  if (!hasAny(user, needed)) {
    showNoAccess(user);
    return null;
  }
  return user;
}

// بناء شريط التنقل العائم (أيقونة واسم قصير لكل قسم)
function renderDock(user, pending, page) {
  const dock = document.getElementById('dock');
  if (!dock) return;

  // أثناء الدخول الأول لا يظهر التنقل حتى تُغيَّر كلمة المرور المؤقتة
  if (user.must_change_password) {
    dock.remove();
    document.body.classList.add('no-dock');
    return;
  }

  const links = NAV_ITEMS
    .filter((item) => hasAny(user, item.perm))
    .map((item) => {
      const count = item.page === 'compliance' ? pending : 0;
      return dockLink(item, page, count);
    })
    .join('');

  dock.innerHTML = links + '<span class="dock-sep"></span>' +
    dockLink(ACCOUNT_ITEM, page, 0);
}

// زر واحد داخل شريط التنقل
function dockLink(item, page, count) {
  const active = item.page === page;
  const badgeHtml = count ? `<span class="dock-badge">${count}</span>` : '';
  return `<a class="dock-item${active ? ' active' : ''}" href="${item.href}"
      title="${item.label}"${active ? ' aria-current="page"' : ''}>
      <span class="dock-icon">${icon(item.icon, 22)}${badgeHtml}</span>
      <span class="dock-label">${item.short}</span>
    </a>`;
}

// بناء معلومات المستخدم في الشريط العلوي
function renderTopbar(user, pending) {
  const box = document.getElementById('topbarUser');
  if (!box) return;

  const initial = user.full_name.trim().charAt(0);
  const dot = pending ? `<span class="bell-dot">${pending}</span>` : '';
  const bellTitle = pending
    ? `لديك ${pending} سياسة بانتظار الإقرار`
    : 'لا توجد إشعارات جديدة';

  box.innerHTML = `
    <a class="bell" href="compliance.html" title="${bellTitle}">
      ${icon('bell')}${dot}
    </a>
    <div class="user-chip">
      <span class="avatar">${escapeHtml(initial)}</span>
      <div>
        <strong>${escapeHtml(user.full_name)}</strong>
        <span>${LABELS.role[user.role]} · ${escapeHtml(user.department)}</span>
      </div>
    </div>
    <div class="profile-links">
      <a class="btn btn-ghost btn-sm" href="change-password.html"
         title="تغيير كلمة المرور">${icon('key', 18)}<span>كلمة المرور</span></a>
      <button class="btn btn-ghost btn-sm" type="button" id="topLogout"
         title="تسجيل الخروج">${icon('logout', 18)}<span>خروج</span></button>
    </div>`;

  document.getElementById('topLogout').addEventListener('click', logout);

  // شعار النظام يعيد المستخدم لصفحته الرئيسية
  const brand = document.getElementById('brandLink');
  if (brand) {
    brand.href = homePage(user);
    brand.innerHTML = `<span class="brand-mark">${icon('shield', 20)}</span>` +
      '<span class="brand-name">حصين</span>';
  }
}

// عرض رسالة عدم الصلاحية بدل محتوى الصفحة
function showNoAccess(user) {
  const content = document.querySelector('.page-content');
  content.innerHTML = `
    <div class="panel no-access">
      ${icon('key', 32)}
      <h2>لا تملك صلاحية الوصول لهذه الصفحة</h2>
      <p>تواصل مع مدير النظام إذا كنت بحاجة إلى هذه الصلاحية.</p>
      <a class="btn btn-primary" href="${homePage(user)}">العودة للصفحة الرئيسية</a>
    </div>`;
}

// تسجيل الخروج
async function logout() {
  try {
    await api('/api/auth/logout', { method: 'POST', body: {} });
  } catch (e) {
    // حتى لو فشل الطلب ننتقل لصفحة الدخول
  }
  window.location.href = 'index.html';
}

// ---------- الإشعارات المنبثقة ----------
function toast(message, type = 'success') {
  let box = document.querySelector('.toast-box');
  if (!box) {
    box = document.createElement('div');
    box.className = 'toast-box';
    document.body.appendChild(box);
  }
  const item = document.createElement('div');
  item.className = 'toast' + (type === 'error' ? ' error' : '');
  item.setAttribute('role', 'status');
  item.textContent = message;
  box.appendChild(item);
  setTimeout(() => item.remove(), 4000);
}

// ---------- نافذة التأكيد ----------
// ترجع Promise بقيمة true عند الموافقة
function confirmDialog(message, okText = 'تأكيد', danger = true) {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'modal';
    dialog.innerHTML = `
      <div class="modal-head"><h3>تأكيد العملية</h3></div>
      <div class="modal-body"><p></p></div>
      <div class="modal-foot">
        <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}"
          data-ok>${okText}</button>
        <button type="button" class="btn btn-secondary" data-cancel>إلغاء</button>
      </div>`;
    dialog.querySelector('p').textContent = message;
    document.body.appendChild(dialog);

    const finish = (value) => {
      dialog.close();
      dialog.remove();
      resolve(value);
    };
    dialog.querySelector('[data-ok]').addEventListener('click', () => finish(true));
    dialog.querySelector('[data-cancel]').addEventListener('click', () => finish(false));
    dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      finish(false);
    });
    dialog.showModal();
  });
}

// ---------- النوافذ المنبثقة ----------
function openModal(id) {
  const dialog = document.getElementById(id);
  const error = dialog.querySelector('.form-error');
  if (error) error.classList.add('hidden');
  if (!dialog.open) dialog.showModal();
}

function closeModal(id) {
  document.getElementById(id).close();
}

// أزرار الإغلاق داخل أي نافذة تحمل data-close
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-close]');
  if (btn) {
    btn.closest('dialog').close();
  }
});

// عرض خطأ داخل نموذج
function showFormError(form, message) {
  const box = form.querySelector('.form-error');
  if (box) {
    box.textContent = message;
    box.classList.remove('hidden');
  } else {
    toast(message, 'error');
  }
}

// تعطيل الزر أثناء الإرسال
function setBusy(button, busy, text) {
  if (busy) {
    button.dataset.label = button.innerHTML;
    button.textContent = text || 'جارٍ الحفظ...';
    button.disabled = true;
  } else {
    if (button.dataset.label) button.innerHTML = button.dataset.label;
    button.disabled = false;
  }
}

// ---------- التنسيق ----------
// حماية النصوص قبل إدراجها في HTML
function escapeHtml(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// تحويل تاريخ قاعدة البيانات (UTC) إلى كائن تاريخ
function parseDate(value) {
  if (!value) return null;
  if (value.length === 10) return new Date(value + 'T00:00:00');
  return new Date(value.replace(' ', 'T') + 'Z');
}

const LOCALE = 'ar-SA-u-ca-gregory-nu-latn';

function formatDate(value) {
  const d = parseDate(value);
  if (!d) return '—';
  return d.toLocaleDateString(LOCALE, {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

function formatTime(value) {
  const d = parseDate(value);
  if (!d) return '—';
  return d.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });
}

function formatDateTime(value) {
  if (!value) return '—';
  return formatDate(value) + ' - ' + formatTime(value);
}

// تاريخ اليوم بصيغة YYYY-MM-DD
function todayIso() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

// شارة حالة ملونة
function badge(group, value) {
  const text = LABELS[group][value] || value;
  const color = BADGE_COLORS[value] || 'gray';
  return `<span class="badge badge-${color}">${text}</span>`;
}

// نسبة مئوية
function percent(part, total) {
  return total ? Math.round((part / total) * 100) : 0;
}

// شريط تقدم مع النسبة
function progressBar(value) {
  let level = '';
  if (value < 50) level = ' low';
  else if (value < 80) level = ' mid';
  return `<div class="progress-cell">
      <div class="bar-track"><div class="bar-fill${level}"
        style="width:${value}%"></div></div>
      <span>${value}%</span>
    </div>`;
}

// تعبئة قائمة منسدلة بخيارات
// items: مصفوفة من [القيمة، النص]
function fillSelect(select, items, placeholder) {
  select.innerHTML = '';
  if (placeholder !== undefined) {
    select.add(new Option(placeholder, ''));
  }
  for (const [value, label] of items) {
    select.add(new Option(label, value));
  }
}

// تحويل كائن نصوص إلى مصفوفة خيارات
function optionsFrom(map) {
  return Object.entries(map);
}

// خيارات من قائمة نصوص بسيطة
function optionsList(list) {
  return list.map((item) => [item, item]);
}

// مجموعة أزرار تصفية بضغطة واحدة (بدل القوائم المنسدلة)
// items: مصفوفة من [القيمة، النص]، والعنصر الأول هو الاختيار الافتراضي
// القيمة المختارة تُقرأ من box.value مثل القائمة المنسدلة
function chipFilter(box, items, onChange) {
  box.classList.add('chip-group');
  box.setAttribute('role', 'group');
  box.innerHTML = items.map(([value, label], i) =>
    `<button type="button" class="chip-btn${i === 0 ? ' active' : ''}"
      data-value="${value}" aria-pressed="${i === 0}">${label}</button>`
  ).join('');
  box.value = items[0][0];

  box.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip-btn');
    if (!chip) return;
    box.querySelectorAll('.chip-btn').forEach((btn) => {
      btn.classList.toggle('active', btn === chip);
      btn.setAttribute('aria-pressed', btn === chip);
    });
    box.value = chip.dataset.value;
    onChange();
  });
}

// هل فُتحت الصفحة من اختصار "إضافة جديد"؟ (?new=1)
// تُزال العلامة من الرابط حتى لا تُفتح النافذة مرة أخرى عند التحديث
function wantsNew() {
  const params = new URLSearchParams(window.location.search);
  if (!params.has('new')) return false;
  history.replaceState(null, '', window.location.pathname);
  return true;
}

// وضع الأيقونات المعرفة بـ data-icon في HTML (data-size لتحديد الحجم)
function placeIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((el) => {
    const size = Number(el.dataset.size) || 18;
    el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon, size));
    el.removeAttribute('data-icon');
  });
}

placeIcons();
