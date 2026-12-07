// =====================================================
// صفحة سجل النشاطات
// =====================================================

const filterForm = document.getElementById('filterForm');
const searchInput = document.getElementById('searchInput');
const actionFilter = document.getElementById('actionFilter');
const fromDate = document.getElementById('fromDate');
const toDate = document.getElementById('toDate');
const logRows = document.getElementById('logRows');

// أنواع العمليات المسجلة في النظام
const ACTIONS = [
  'تسجيل الدخول',
  'تسجيل الخروج',
  'تغيير كلمة المرور',
  'إنشاء سياسة',
  'تعديل سياسة',
  'حذف سياسة',
  'إسناد سياسة',
  'الإقرار بسياسة',
  'تحديث امتثال',
  'إنشاء موظف',
  'تعديل بيانات موظف',
  'تغيير الصلاحيات',
  'تفعيل حساب',
  'تعطيل حساب',
  'إعادة تعيين كلمة المرور',
  'إبلاغ عن حادثة',
  'تغيير حالة حادثة',
  'إسناد حادثة',
  'إضافة ملاحظة تحقيق',
  'تصدير تقرير',
  'قفل حساب',
  'الإعداد الأولي للنظام'
];

// العمليات الحساسة تظهر بلون مختلف
const SENSITIVE = ['حذف سياسة', 'تعطيل حساب', 'تغيير الصلاحيات', 'قفل حساب'];

fillSelect(actionFilter, optionsList(ACTIONS), 'كل العمليات');

let entries = [];

// تحميل السجل من الخادم حسب البحث والتاريخ
async function loadLog() {
  if (fromDate.value && toDate.value && fromDate.value > toDate.value) {
    toast('تاريخ البداية يجب أن يسبق تاريخ النهاية', 'error');
    return;
  }
  const params = new URLSearchParams();
  if (searchInput.value.trim()) params.set('q', searchInput.value.trim());
  if (fromDate.value) params.set('from', fromDate.value);
  if (toDate.value) params.set('to', toDate.value);

  try {
    const data = await api('/api/audit-log?' + params.toString());
    entries = data.entries;
    renderLog();
  } catch (err) {
    logRows.innerHTML = `<tr><td colspan="6" class="empty">${escapeHtml(err.message)}</td></tr>`;
  }
}

// عرض السجل مع تصفية نوع العملية
function renderLog() {
  const action = actionFilter.value;
  const list = action ? entries.filter((e) => e.action === action) : entries;

  document.getElementById('logCount').textContent =
    `عدد السجلات المعروضة: ${list.length}` +
    (entries.length >= 500 ? ' (آخر 500 عملية، استخدم التصفية للمزيد)' : '');

  if (!list.length) {
    logRows.innerHTML = '<tr><td colspan="6" class="empty">لا توجد عمليات مطابقة</td></tr>';
    return;
  }

  logRows.innerHTML = list.map((e) => {
    const warn = SENSITIVE.includes(e.action) ? ' warn' : '';
    return `<tr>
        <td class="cell-title">${escapeHtml(e.user_name || 'النظام')}</td>
        <td><span class="action-tag${warn}">${escapeHtml(e.action)}</span></td>
        <td>${escapeHtml(e.details || '—')}</td>
        <td>${formatDate(e.created_at)}</td>
        <td>${formatTime(e.created_at)}</td>
        <td><span class="ip">${escapeHtml(e.ip || '—')}</span></td>
      </tr>`;
  }).join('');
}

filterForm.addEventListener('submit', (e) => {
  e.preventDefault();
  loadLog();
});

actionFilter.addEventListener('change', renderLog);

document.getElementById('resetBtn').addEventListener('click', () => {
  filterForm.reset();
  loadLog();
});

// بدء الصفحة
initPage().then((user) => {
  if (user) loadLog();
});
