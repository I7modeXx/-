// =====================================================
// صفحة الإعداد الأولي
// 1) إنشاء حساب المدير والبيانات التجريبية
// 2) توليد كلمة مرور مؤقتة لكل حساب تجريبي (طلب لكل حساب)
// =====================================================

const setupForm = document.getElementById('setupForm');
const setupBtn = document.getElementById('setupBtn');
const credRows = document.getElementById('credRows');

// قائمة البيانات المعروضة (للنسخ)
const credentials = [];

// التحقق من حالة النظام عند فتح الصفحة
async function checkSetup() {
  try {
    const state = await api('/api/setup', { noRedirect: true });
    const box = state.needed ? setupForm : document.getElementById('doneBox');
    box.classList.remove('hidden');
  } catch (err) {
    toast(err.message, 'error');
  } finally {
    document.getElementById('setupLoading').classList.add('hidden');
  }
}

// إضافة صف في جدول بيانات الدخول
function addCredRow(item) {
  credentials.push(item);
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td>${escapeHtml(item.name)}${item.active ? '' :
      ' <span class="badge badge-gray">معطل</span>'}</td>
    <td>${LABELS.role[item.role]}</td>
    <td><span class="cred">${escapeHtml(item.username)}</span></td>
    <td><span class="cred">${escapeHtml(item.password)}</span></td>`;
  credRows.appendChild(tr);
}

// تنفيذ الإعداد
setupForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const key = document.getElementById('setupKey').value;
  const name = document.getElementById('adminName').value.trim();
  const email = document.getElementById('adminEmail').value.trim();

  // التحقق من الحقول
  if (!key) return showFormError(setupForm, 'يرجى إدخال مفتاح الإعداد');
  if (name.length < 3) return showFormError(setupForm, 'يرجى إدخال اسم المدير');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return showFormError(setupForm, 'البريد الإلكتروني غير صالح');
  }

  setBusy(setupBtn, true, 'جارٍ إنشاء البيانات...');

  let result;
  try {
    result = await api('/api/setup', {
      method: 'POST',
      body: { step: 'init', setup_key: key, admin_name: name, admin_email: email },
      noRedirect: true
    });
  } catch (err) {
    showFormError(setupForm, err.message);
    setBusy(setupBtn, false);
    return;
  }

  // عرض بيانات المدير
  setupForm.classList.add('hidden');
  document.getElementById('resultBox').classList.remove('hidden');
  addCredRow({
    name,
    role: 'admin',
    active: true,
    username: result.admin.username,
    password: result.admin.password
  });

  // توليد كلمات المرور للحسابات التجريبية واحداً تلو الآخر
  for (const username of result.accounts) {
    try {
      const acc = await api('/api/setup', {
        method: 'POST',
        body: { step: 'account', setup_key: key, username },
        noRedirect: true
      });
      addCredRow({
        name: acc.full_name,
        role: acc.role,
        active: acc.active,
        username: acc.username,
        password: acc.password
      });
    } catch (err) {
      toast(`تعذر توليد كلمة مرور ${username}: ${err.message}`, 'error');
    }
  }

  toast('تم إعداد النظام بنجاح');
});

// نسخ البيانات كنص
document.getElementById('copyBtn').addEventListener('click', async () => {
  const lines = credentials.map((c) =>
    `${c.name} | ${LABELS.role[c.role]} | ${c.username} | ${c.password}`
  );
  try {
    await navigator.clipboard.writeText(lines.join('\n'));
    toast('تم نسخ البيانات');
  } catch (e) {
    toast('تعذر النسخ، يرجى نسخ البيانات يدوياً', 'error');
  }
});

document.getElementById('printBtn').addEventListener('click', () => {
  window.print();
});

checkSetup();
