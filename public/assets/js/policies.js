// =====================================================
// صفحة السياسات الأمنية
// =====================================================

let currentUser = null;
let policies = [];
let editingId = null;   // معرف السياسة أثناء التعديل
let viewingId = null;   // معرف السياسة المعروضة في نافذة التفاصيل

const rows = document.getElementById('policyRows');
const searchInput = document.getElementById('searchInput');
let currentStatus = '';   // الحالة المختارة من أزرار التصفية
const categoryFilter = document.getElementById('categoryFilter');
const policyForm = document.getElementById('policyForm');
const assignForm = document.getElementById('assignForm');

// تعبئة القوائم المنسدلة
fillSelect(categoryFilter, optionsList(CATEGORIES), 'كل التصنيفات');
fillSelect(document.getElementById('pCategory'), optionsList(CATEGORIES), 'اختر التصنيف');
fillSelect(document.getElementById('pDepartment'), optionsList(DEPARTMENTS), 'اختر القسم');
fillSelect(document.getElementById('pStatus'), optionsFrom(LABELS.policy));
fillSelect(document.getElementById('assignDept'), optionsList(DEPARTMENTS), 'اختر القسم');

// ---------- تحميل السياسات ----------
async function loadPolicies() {
  try {
    const data = await api('/api/policies');
    policies = data.policies;
    updateCounts();
    renderTable();
  } catch (err) {
    rows.innerHTML = `<tr><td colspan="7" class="empty">${escapeHtml(err.message)}</td></tr>`;
  }
}

// تحديث أعداد السياسات حسب الحالة
function updateCounts() {
  const count = (s) => policies.filter((p) => p.status === s).length;
  document.getElementById('countAll').textContent = policies.length;
  document.getElementById('countActive').textContent = count('active');
  document.getElementById('countReview').textContent = count('review');
  document.getElementById('countDraft').textContent = count('draft');
  document.getElementById('countArchived').textContent = count('archived');
}

// عرض الجدول بعد تطبيق البحث والتصفية
function renderTable() {
  const term = searchInput.value.trim();
  const status = currentStatus;
  const category = categoryFilter.value;

  const list = policies.filter((p) => {
    if (status && p.status !== status) return false;
    if (category && p.category !== category) return false;
    if (term && !(p.title + ' ' + p.department).includes(term)) return false;
    return true;
  });

  // تمييز زر الحالة النشط
  document.querySelectorAll('.status-tab').forEach((tab) => {
    tab.classList.toggle('active', tab.dataset.status === status);
  });

  if (!list.length) {
    rows.innerHTML = '<tr><td colspan="7" class="empty">لا توجد سياسات مطابقة</td></tr>';
    return;
  }

  const today = todayIso();
  const canEdit = hasPerm(currentUser, 'policies.edit');
  const canDelete = hasPerm(currentUser, 'policies.delete');

  rows.innerHTML = list.map((p) => {
    const late = p.review_date && p.review_date < today && p.status !== 'archived';
    const review = late
      ? `<span class="overdue">${formatDate(p.review_date)}
           <span class="overdue-note">تجاوز موعد المراجعة</span></span>`
      : formatDate(p.review_date);
    const compliance = p.assigned
      ? progressBar(percent(p.compliant, p.assigned))
      : '<span class="muted">غير مسندة</span>';

    return `<tr>
        <td><div class="row-main">
          <span class="row-icon">${icon('policy', 18)}</span>
          <div>
            <div class="cell-title">${escapeHtml(p.title)}</div>
            <div class="cell-sub">${escapeHtml(p.category)}</div>
          </div>
        </div></td>
        <td>${escapeHtml(p.department)}</td>
        <td>${badge('policy', p.status)}</td>
        <td>v${p.version}</td>
        <td>${review}</td>
        <td>${compliance}</td>
        <td><div class="actions">
          <button class="icon-btn" data-view="${p.id}" title="عرض التفاصيل">${icon('eye', 16)}</button>
          ${canEdit ? `<button class="icon-btn" data-edit="${p.id}" title="تعديل">${icon('edit', 16)}</button>` : ''}
          ${canDelete ? `<button class="icon-btn danger" data-delete="${p.id}" title="حذف">${icon('trash', 16)}</button>` : ''}
        </div></td>
      </tr>`;
  }).join('');
}

// ---------- أحداث الجدول ----------
rows.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  if (btn.dataset.view) openView(Number(btn.dataset.view));
  if (btn.dataset.edit) openEdit(Number(btn.dataset.edit));
  if (btn.dataset.delete) deletePolicy(Number(btn.dataset.delete));
});

searchInput.addEventListener('input', renderTable);
categoryFilter.addEventListener('change', renderTable);

// أزرار التصفية السريعة
document.getElementById('statusTabs').addEventListener('click', (e) => {
  const tab = e.target.closest('.status-tab');
  if (!tab) return;
  currentStatus = tab.dataset.status;
  renderTable();
});

// ---------- إضافة وتعديل سياسة ----------
function openAdd() {
  editingId = null;
  policyForm.reset();
  document.getElementById('policyModalTitle').textContent = 'إضافة سياسة جديدة';
  document.getElementById('noteField').classList.add('hidden');
  document.getElementById('pStatus').value = 'draft';
  openModal('policyModal');
}

function openEdit(id) {
  const p = policies.find((item) => item.id === id);
  if (!p) return;
  editingId = id;
  policyForm.reset();
  document.getElementById('policyModalTitle').textContent = 'تعديل السياسة';
  document.getElementById('noteField').classList.remove('hidden');
  document.getElementById('pTitle').value = p.title;
  document.getElementById('pCategory').value = p.category;
  document.getElementById('pDepartment').value = p.department;
  document.getElementById('pStatus').value = p.status;
  document.getElementById('pReview').value = p.review_date || '';
  document.getElementById('pDescription').value = p.description;
  closeModal('viewModal');
  openModal('policyModal');
}

// التحقق من نموذج السياسة
function readPolicyForm() {
  const data = {
    title: document.getElementById('pTitle').value.trim(),
    category: document.getElementById('pCategory').value,
    department: document.getElementById('pDepartment').value,
    status: document.getElementById('pStatus').value,
    review_date: document.getElementById('pReview').value,
    description: document.getElementById('pDescription').value.trim(),
    change_note: document.getElementById('pNote').value.trim()
  };
  if (data.title.length < 3) return { error: 'عنوان السياسة مطلوب (3 أحرف على الأقل)' };
  if (!data.category) return { error: 'يرجى اختيار التصنيف' };
  if (!data.department) return { error: 'يرجى اختيار القسم المسؤول' };
  if (!data.review_date) return { error: 'يرجى تحديد تاريخ المراجعة' };
  if (data.description.length < 10) return { error: 'نص السياسة قصير جداً' };
  return { data };
}

// حفظ السياسة
policyForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const { data, error } = readPolicyForm();
  if (error) return showFormError(policyForm, error);

  const saveBtn = document.getElementById('policySave');
  setBusy(saveBtn, true);
  try {
    if (editingId) {
      const res = await api(`/api/policies/${editingId}`, { method: 'PUT', body: data });
      toast(`تم تحديث السياسة (الإصدار ${res.version})`);
    } else {
      await api('/api/policies', { method: 'POST', body: data });
      toast('تمت إضافة السياسة بنجاح');
    }
    closeModal('policyModal');
    loadPolicies();
  } catch (err) {
    showFormError(policyForm, err.message);
  } finally {
    setBusy(saveBtn, false);
  }
});

// ---------- حذف سياسة ----------
async function deletePolicy(id) {
  const p = policies.find((item) => item.id === id);
  if (!p) return;
  const ok = await confirmDialog(
    `هل تريد حذف «${p.title}»؟ سيتم حذف إصداراتها وسجلات الامتثال المرتبطة بها نهائياً.`,
    'حذف السياسة'
  );
  if (!ok) return;
  try {
    await api(`/api/policies/${id}`, { method: 'DELETE' });
    toast('تم حذف السياسة');
    loadPolicies();
  } catch (err) {
    toast(err.message, 'error');
  }
}

// ---------- عرض تفاصيل السياسة ----------
async function openView(id) {
  viewingId = id;
  const body = document.getElementById('viewBody');
  body.innerHTML = '<p class="loading">جارٍ التحميل...</p>';
  openModal('viewModal');

  try {
    const data = await api(`/api/policies/${id}`);
    const p = data.policy;
    document.getElementById('viewTitle').textContent = p.title;

    // أزرار التعديل والإسناد حسب الصلاحية
    const canEdit = hasPerm(currentUser, 'policies.edit');
    document.getElementById('viewEdit').classList.toggle('hidden', !canEdit);
    document.getElementById('viewAssign').classList.toggle(
      'hidden', !canEdit || p.status === 'archived'
    );

    body.innerHTML = `
      <dl class="detail-list">
        <dt>الحالة</dt><dd>${badge('policy', p.status)}</dd>
        <dt>التصنيف</dt><dd>${escapeHtml(p.category)}</dd>
        <dt>القسم المسؤول</dt><dd>${escapeHtml(p.department)}</dd>
        <dt>الإصدار الحالي</dt><dd>v${p.version}</dd>
        <dt>تاريخ الإنشاء</dt><dd>${formatDate(p.created_at)}</dd>
        <dt>موعد المراجعة</dt><dd>${formatDate(p.review_date)}</dd>
        <dt>أنشأها</dt><dd>${escapeHtml(p.created_by_name || '—')}</dd>
      </dl>
      <div class="policy-text">${escapeHtml(p.description)}</div>
      ${renderAssignments(data.assignments)}
      ${renderCompliance(data.compliance)}
      ${renderVersions(data.versions)}`;
  } catch (err) {
    body.innerHTML = `<p class="empty">${escapeHtml(err.message)}</p>`;
  }
}

// قائمة جهات الإسناد
function renderAssignments(list) {
  if (!list.length) {
    return '<h4 class="sub-title">الإسناد</h4><p class="muted">لم تُسند هذه السياسة بعد.</p>';
  }
  const chips = list.map((a) => {
    const name = a.target_type === 'department'
      ? `قسم ${a.target_value}` : (a.user_name || 'موظف');
    return `<span class="chip">${escapeHtml(name)}</span>`;
  }).join('');
  return `<h4 class="sub-title">الإسناد</h4><div class="chips">${chips}</div>`;
}

// حالة امتثال الموظفين للسياسة
function renderCompliance(list) {
  if (!list.length) return '';
  const body = list.map((c) => `<tr>
      <td>${escapeHtml(c.full_name)}</td>
      <td>${escapeHtml(c.department)}</td>
      <td>${badge('compliance', c.status)}</td>
      <td>${c.acknowledged_at ? formatDate(c.acknowledged_at) : '<span class="muted">لم يقر بعد</span>'}</td>
    </tr>`).join('');
  return `<h4 class="sub-title">امتثال الموظفين</h4>
    <div class="table-wrap"><table class="mini-table">
      <thead><tr><th>الموظف</th><th>القسم</th><th>الحالة</th><th>الإقرار</th></tr></thead>
      <tbody>${body}</tbody>
    </table></div>`;
}

// سجل الإصدارات
function renderVersions(list) {
  const body = list.map((v) => `<tr>
      <td>v${v.version}</td>
      <td>${escapeHtml(v.change_note)}</td>
      <td>${escapeHtml(v.changed_by_name || '—')}</td>
      <td>${formatDate(v.changed_at)}</td>
    </tr>`).join('');
  return `<h4 class="sub-title">سجل الإصدارات</h4>
    <div class="table-wrap"><table class="mini-table">
      <thead><tr><th>الإصدار</th><th>ملاحظة التعديل</th><th>بواسطة</th><th>التاريخ</th></tr></thead>
      <tbody>${body}</tbody>
    </table></div>`;
}

document.getElementById('viewEdit').addEventListener('click', () => {
  openEdit(viewingId);
});

// ---------- إسناد السياسة ----------
const deptField = document.getElementById('deptField');
const usersField = document.getElementById('usersField');
let usersLoaded = false;

// التبديل بين الإسناد لقسم أو لموظفين
assignForm.addEventListener('change', (e) => {
  if (e.target.name !== 'target') return;
  const byUser = e.target.value === 'user';
  deptField.classList.toggle('hidden', byUser);
  usersField.classList.toggle('hidden', !byUser);
});

// تحميل قائمة الموظفين النشطين مرة واحدة
async function loadAssignUsers() {
  if (usersLoaded) return;
  const box = document.getElementById('assignUsers');
  try {
    const data = await api('/api/users?brief=1');
    box.innerHTML = data.users.map((u) => `<label>
        <input type="checkbox" value="${u.id}">
        ${escapeHtml(u.full_name)}
        <small>${escapeHtml(u.department)}</small>
      </label>`).join('');
    usersLoaded = true;
  } catch (err) {
    box.innerHTML = `<p class="muted">${escapeHtml(err.message)}</p>`;
  }
}

document.getElementById('viewAssign').addEventListener('click', () => {
  const p = policies.find((item) => item.id === viewingId);
  assignForm.reset();
  deptField.classList.remove('hidden');
  usersField.classList.add('hidden');
  document.getElementById('assignPolicyName').textContent = p ? p.title : '';
  closeModal('viewModal');
  openModal('assignModal');
  loadAssignUsers();
});

assignForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const type = assignForm.querySelector('input[name="target"]:checked').value;
  const body = { target_type: type };

  if (type === 'department') {
    body.department = document.getElementById('assignDept').value;
    if (!body.department) return showFormError(assignForm, 'يرجى اختيار القسم');
  } else {
    const checked = assignForm.querySelectorAll('#assignUsers input:checked');
    body.user_ids = [...checked].map((c) => Number(c.value));
    if (!body.user_ids.length) {
      return showFormError(assignForm, 'يرجى اختيار موظف واحد على الأقل');
    }
  }

  const btn = document.getElementById('assignSave');
  setBusy(btn, true);
  try {
    await api(`/api/policies/${viewingId}`, { method: 'POST', body });
    toast('تم إسناد السياسة وإنشاء سجلات الامتثال');
    closeModal('assignModal');
    loadPolicies();
  } catch (err) {
    showFormError(assignForm, err.message);
  } finally {
    setBusy(btn, false);
  }
});

// ---------- بدء الصفحة ----------
document.getElementById('addBtn').addEventListener('click', openAdd);

initPage().then((user) => {
  if (!user) return;
  currentUser = user;
  if (hasPerm(user, 'policies.create')) {
    document.getElementById('addBtn').classList.remove('hidden');
    // فتح نموذج الإضافة مباشرة عند القدوم من اختصار لوحة التحكم
    if (wantsNew()) openAdd();
  }
  loadPolicies();
});
