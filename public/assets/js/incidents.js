// =====================================================
// صفحة الحوادث الأمنية
// =====================================================

let currentUser = null;
let incidents = [];
let viewingId = null;
let assigneesLoaded = false;

// لون مربع الأيقونة لكل مستوى خطورة
const SEVERITY_TONES = {
  critical: 'red',
  high: 'red',
  medium: 'amber',
  low: 'slate'
};

const incidentRows = document.getElementById('incidentRows');
const searchInput = document.getElementById('searchInput');
const severityFilter = document.getElementById('severityFilter');
const statusFilter = document.getElementById('statusFilter');
const reportForm = document.getElementById('reportForm');
const manageForm = document.getElementById('manageForm');
const noteForm = document.getElementById('noteForm');

chipFilter(severityFilter, [['', 'كل المستويات'], ...optionsFrom(LABELS.severity)], renderTable);
chipFilter(statusFilter, [['', 'كل الحالات'], ...optionsFrom(LABELS.incident)], renderTable);
fillSelect(document.getElementById('rSeverity'), optionsFrom(LABELS.severity), 'اختر مستوى الخطورة');
fillSelect(document.getElementById('mStatus'), optionsFrom(LABELS.incident));

// ---------- تحميل الحوادث ----------
async function loadIncidents() {
  try {
    const data = await api('/api/incidents');
    incidents = data.incidents;
    document.getElementById('scopeNote').classList.toggle('hidden', data.scope === 'all');
    renderStats();
    renderTable();
  } catch (err) {
    incidentRows.innerHTML = `<tr><td colspan="7" class="empty">${escapeHtml(err.message)}</td></tr>`;
  }
}

function renderStats() {
  const count = (fn) => incidents.filter(fn).length;
  document.getElementById('sNew').textContent = count((i) => i.status === 'new');
  document.getElementById('sProgress').textContent = count((i) => i.status === 'in_progress');
  document.getElementById('sResolved').textContent = count((i) => i.status === 'resolved');
  document.getElementById('sCritical').textContent = count((i) =>
    i.status !== 'resolved' && (i.severity === 'critical' || i.severity === 'high'));
}

function renderTable() {
  const term = searchInput.value.trim();
  const list = incidents.filter((i) => {
    if (severityFilter.value && i.severity !== severityFilter.value) return false;
    if (statusFilter.value && i.status !== statusFilter.value) return false;
    return !term || i.title.includes(term);
  });

  if (!list.length) {
    incidentRows.innerHTML = '<tr><td colspan="7" class="empty">لا توجد حوادث مطابقة</td></tr>';
    return;
  }

  incidentRows.innerHTML = list.map((i) => {
    const critical = i.severity === 'critical' && i.status !== 'resolved';
    // لون مربع الأيقونة حسب الخطورة (المحلولة تظهر بالأخضر)
    let tone = SEVERITY_TONES[i.severity];
    if (i.status === 'resolved') tone = 'green';
    const iconName = i.status === 'resolved' ? 'check' : 'incident';
    return `<tr class="${critical ? 'row-critical' : ''}">
        <td><div class="row-main">
          <span class="row-icon ${tone}">${icon(iconName, 18)}</span>
          <div>
            <div class="cell-title">${escapeHtml(i.title)}</div>
            <div class="cell-sub">رقم الحادثة #${i.id}</div>
          </div>
        </div></td>
        <td>${badge('severity', i.severity)}</td>
        <td>${badge('incident', i.status)}</td>
        <td>${escapeHtml(i.reporter_name || '—')}</td>
        <td>${i.assignee_name ? escapeHtml(i.assignee_name) : '<span class="muted">غير مسندة</span>'}</td>
        <td>${formatDate(i.created_at)}</td>
        <td><button class="btn btn-secondary btn-sm" data-view="${i.id}">عرض</button></td>
      </tr>`;
  }).join('');
}

searchInput.addEventListener('input', renderTable);

incidentRows.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-view]');
  if (btn) openView(Number(btn.dataset.view));
});

// ---------- الإبلاغ عن حادثة ----------
document.getElementById('reportBtn').addEventListener('click', () => {
  reportForm.reset();
  openModal('reportModal');
});

reportForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = {
    title: document.getElementById('rTitle').value.trim(),
    severity: document.getElementById('rSeverity').value,
    description: document.getElementById('rDescription').value.trim()
  };
  if (data.title.length < 5) return showFormError(reportForm, 'عنوان الحادثة قصير جداً');
  if (!data.severity) return showFormError(reportForm, 'يرجى اختيار مستوى الخطورة');
  if (data.description.length < 10) return showFormError(reportForm, 'يرجى كتابة وصف أوضح للحادثة');

  const btn = document.getElementById('reportSave');
  setBusy(btn, true, 'جارٍ الإرسال...');
  try {
    await api('/api/incidents', { method: 'POST', body: data });
    toast('تم إرسال البلاغ، وسيتم متابعته من فريق الأمن');
    closeModal('reportModal');
    loadIncidents();
  } catch (err) {
    showFormError(reportForm, err.message);
  } finally {
    setBusy(btn, false);
  }
});

// ---------- تفاصيل الحادثة ----------
async function loadAssignees() {
  if (assigneesLoaded) return;
  const data = await api('/api/users?brief=1');
  const items = data.users.map((u) => [String(u.id), `${u.full_name} - ${u.department}`]);
  fillSelect(document.getElementById('mAssignee'), items, 'غير مسندة');
  assigneesLoaded = true;
}

async function openView(id) {
  viewingId = id;
  const details = document.getElementById('viewDetails');
  details.innerHTML = '<p class="loading">جارٍ التحميل...</p>';
  document.getElementById('notesList').innerHTML = '';
  noteForm.reset();
  openModal('viewModal');

  const canManage = hasPerm(currentUser, 'incidents.manage');
  manageForm.classList.toggle('hidden', !canManage);
  noteForm.classList.toggle('hidden', !canManage);

  try {
    if (canManage) await loadAssignees();
    const data = await api(`/api/incidents/${id}`);
    const i = data.incident;

    document.getElementById('viewTitle').textContent = `حادثة #${i.id}: ${i.title}`;
    details.innerHTML = `
      <dl class="detail-list">
        <dt>الخطورة</dt><dd>${badge('severity', i.severity)}</dd>
        <dt>الحالة</dt><dd>${badge('incident', i.status)}</dd>
        <dt>المبلِّغ</dt><dd>${escapeHtml(i.reporter_name || '—')}</dd>
        <dt>تاريخ الإبلاغ</dt><dd>${formatDateTime(i.created_at)}</dd>
        <dt>الموظف المسؤول</dt><dd>${escapeHtml(i.assignee_name || 'غير مسندة')}</dd>
        <dt>تاريخ الحل</dt><dd>${i.resolved_at ? formatDateTime(i.resolved_at) : '—'}</dd>
      </dl>
      <div class="incident-text">${escapeHtml(i.description)}</div>`;

    if (canManage) {
      document.getElementById('mStatus').value = i.status;
      document.getElementById('mAssignee').value = i.assigned_to ? String(i.assigned_to) : '';
    }
    renderNotes(data.notes);
  } catch (err) {
    details.innerHTML = `<p class="empty">${escapeHtml(err.message)}</p>`;
  }
}

function renderNotes(notes) {
  const list = document.getElementById('notesList');
  if (!notes.length) {
    list.innerHTML = '<li class="muted">لا توجد ملاحظات تحقيق بعد</li>';
    return;
  }
  list.innerHTML = notes.map((n) => `<li>
      <span class="note-meta">${escapeHtml(n.full_name || '—')} · ${formatDateTime(n.created_at)}</span>
      ${escapeHtml(n.note)}
    </li>`).join('');
}

// حفظ الحالة والإسناد
manageForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('manageSave');
  const status = document.getElementById('mStatus').value;

  if (status === 'resolved') {
    const ok = await confirmDialog('هل تريد تغيير حالة الحادثة إلى «تم الحل»؟', 'تأكيد', false);
    if (!ok) return;
  }

  setBusy(btn, true);
  try {
    await api(`/api/incidents/${viewingId}`, {
      method: 'PUT',
      body: {
        status,
        assigned_to: document.getElementById('mAssignee').value || null
      }
    });
    toast('تم تحديث الحادثة');
    loadIncidents();
    openView(viewingId);
  } catch (err) {
    toast(err.message, 'error');
  } finally {
    setBusy(btn, false);
  }
});

// إضافة ملاحظة تحقيق
noteForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const note = document.getElementById('noteText').value.trim();
  if (note.length < 3) return toast('يرجى كتابة نص الملاحظة', 'error');

  const btn = document.getElementById('noteSave');
  setBusy(btn, true, 'جارٍ الإضافة...');
  try {
    await api(`/api/incidents/${viewingId}`, { method: 'POST', body: { note } });
    toast('تمت إضافة الملاحظة');
    noteForm.reset();
    const data = await api(`/api/incidents/${viewingId}`);
    renderNotes(data.notes);
  } catch (err) {
    toast(err.message, 'error');
  } finally {
    setBusy(btn, false);
  }
});

// ---------- بدء الصفحة ----------
initPage().then((user) => {
  if (!user) return;
  currentUser = user;
  if (hasPerm(user, 'incidents.create')) {
    document.getElementById('reportBtn').classList.remove('hidden');
    // فتح نموذج الإبلاغ مباشرة عند القدوم من اختصار لوحة التحكم
    if (wantsNew()) {
      reportForm.reset();
      openModal('reportModal');
    }
  }
  loadIncidents();
});
