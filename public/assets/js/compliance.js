// =====================================================
// صفحة الامتثال
// - الجزء الأول: سياسات المستخدم والإقرار بها (لكل المستخدمين)
// - الجزء الثاني: متابعة امتثال المنظمة (compliance.view)
// =====================================================

let currentUser = null;
let records = [];      // جميع سجلات الامتثال (للمشرفين)
let editingRecord = null;

const myList = document.getElementById('myList');
const recordRows = document.getElementById('recordRows');
const searchInput = document.getElementById('searchInput');
const statusFilter = document.getElementById('statusFilter');
const policyFilter = document.getElementById('policyFilter');
const ackFilter = document.getElementById('ackFilter');
const updateForm = document.getElementById('updateForm');

chipFilter(statusFilter, [['', 'كل الحالات'], ...optionsFrom(LABELS.compliance)], renderRecords);
chipFilter(ackFilter, [
  ['', 'كل الإقرارات'],
  ['yes', 'تم الإقرار'],
  ['no', 'بانتظار الإقرار']
], renderRecords);
fillSelect(document.getElementById('uStatus'), optionsFrom(LABELS.compliance));

// ---------- سياساتي ----------
async function loadMine() {
  try {
    const data = await api('/api/compliance?scope=mine');
    renderMine(data.records);
  } catch (err) {
    myList.innerHTML = `<p class="empty">${escapeHtml(err.message)}</p>`;
  }
}

function renderMine(list) {
  const pending = list.filter((r) => !r.acknowledged_at).length;
  const badgeEl = document.getElementById('myPendingBadge');
  badgeEl.textContent = `${pending} بانتظار الإقرار`;
  badgeEl.classList.toggle('hidden', pending === 0);

  if (!list.length) {
    myList.innerHTML = '<p class="empty">لا توجد سياسات مسندة إليك حالياً</p>';
    return;
  }

  myList.innerHTML = list.map((r) => {
    const done = Boolean(r.acknowledged_at);
    const action = done
      ? `<span class="ack-done">${icon('check', 16)} تم الإقرار في ${formatDate(r.acknowledged_at)}</span>`
      : `<button type="button" class="btn btn-primary btn-sm" data-ack="${r.id}">
           أقر بأنني قرأت السياسة</button>`;
    const note = r.notes && r.status === 'non_compliant'
      ? `<p class="my-note">ملاحظة المراجعة: ${escapeHtml(r.notes)}</p>` : '';

    return `<div class="my-item${done ? '' : ' pending'}">
        <div class="my-item-head">
          <span class="row-icon${done ? ' green' : ' amber'}">${icon(done ? 'check' : 'policy', 20)}</span>
          <div>
            <h3>${escapeHtml(r.title)}</h3>
            <div class="my-item-meta">${escapeHtml(r.category)} · الإصدار v${r.version}
              · أُسندت في ${formatDate(r.created_at)}</div>
          </div>
          ${badge('compliance', r.status)}
          <div class="my-item-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-read="${r.id}">
              قراءة السياسة</button>
            ${action}
          </div>
        </div>
        ${note}
        <div class="my-text hidden" id="text-${r.id}">${escapeHtml(r.description)}</div>
      </div>`;
  }).join('');
}

// قراءة السياسة والإقرار بها
myList.addEventListener('click', async (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;

  if (btn.dataset.read) {
    const box = document.getElementById('text-' + btn.dataset.read);
    const open = box.classList.toggle('hidden') === false;
    btn.textContent = open ? 'إخفاء النص' : 'قراءة السياسة';
  }

  if (btn.dataset.ack) {
    const ok = await confirmDialog(
      'أقر بأنني اطلعت على هذه السياسة وفهمت ما ورد فيها وألتزم بتطبيقها.',
      'تأكيد الإقرار',
      false
    );
    if (!ok) return;
    try {
      await api('/api/compliance', {
        method: 'POST',
        body: { record_id: Number(btn.dataset.ack) }
      });
      toast('تم تسجيل إقرارك بنجاح');
      loadMine();
      if (hasPerm(currentUser, 'compliance.view')) loadRecords();
    } catch (err) {
      toast(err.message, 'error');
    }
  }
});

// ---------- امتثال المنظمة ----------
async function loadRecords() {
  try {
    const data = await api('/api/compliance');
    records = data.records;
    fillPolicyFilter();
    renderStats();
    renderPolicyBars();
    renderRecords();
  } catch (err) {
    toast(err.message, 'error');
  }
}

// تعبئة قائمة السياسات في التصفية مع الحفاظ على الاختيار
function fillPolicyFilter() {
  const selected = policyFilter.value;
  const titles = [...new Set(records.map((r) => r.policy_title))].sort();
  fillSelect(policyFilter, optionsList(titles), 'كل السياسات');
  policyFilter.value = selected;
}

// حساب إحصائيات الموظفين
function renderStats() {
  const byUser = {};
  for (const r of records) {
    if (!byUser[r.user_id]) byUser[r.user_id] = [];
    byUser[r.user_id].push(r.status);
  }
  const users = Object.values(byUser);
  const allOk = users.filter((s) => s.every((x) => x === 'compliant')).length;
  const withBad = users.filter((s) => s.includes('non_compliant')).length;
  const okCount = records.filter((r) => r.status === 'compliant').length;
  const pct = percent(okCount, records.length);

  document.getElementById('sCompliant').textContent = allOk;
  document.getElementById('sNonCompliant').textContent = withBad;
  document.getElementById('sPending').textContent =
    records.filter((r) => !r.acknowledged_at).length;
  document.getElementById('sPercent').textContent = pct + '%';
  document.getElementById('sPercentNote').textContent =
    `${okCount} سجل ملتزم من أصل ${records.length}`;
}

// رسم شريط مقسم لكل سياسة
function renderPolicyBars() {
  const box = document.getElementById('policyBars');
  const groups = {};
  for (const r of records) {
    if (!groups[r.policy_title]) {
      groups[r.policy_title] = { compliant: 0, review: 0, non_compliant: 0 };
    }
    groups[r.policy_title][r.status]++;
  }

  const names = Object.keys(groups).sort();
  if (!names.length) {
    box.innerHTML = '<p class="empty">لا توجد سجلات امتثال</p>';
    return;
  }

  const legend = `<div class="legend-row">
      <span><i class="s-ok"></i>ملتزم</span>
      <span><i class="s-review"></i>قيد المراجعة</span>
      <span><i class="s-bad"></i>غير ملتزم</span>
    </div>`;

  box.innerHTML = legend + names.map((name) => {
    const g = groups[name];
    const total = g.compliant + g.review + g.non_compliant;
    const w = (n) => (n / total) * 100;
    return `<div class="policy-bar">
        <div>${escapeHtml(name)}</div>
        <div class="stack">
          <span class="s-ok" style="width:${w(g.compliant)}%"></span>
          <span class="s-review" style="width:${w(g.review)}%"></span>
          <span class="s-bad" style="width:${w(g.non_compliant)}%"></span>
        </div>
        <div class="policy-bar-nums">${percent(g.compliant, total)}% ملتزم
          (${g.compliant}/${total})</div>
      </div>`;
  }).join('');
}

// جدول السجلات بعد التصفية
function renderRecords() {
  const term = searchInput.value.trim();
  const status = statusFilter.value;
  const policy = policyFilter.value;
  const ack = ackFilter.value;
  const canUpdate = hasPerm(currentUser, 'compliance.update');

  const list = records.filter((r) => {
    if (status && r.status !== status) return false;
    if (policy && r.policy_title !== policy) return false;
    if (ack === 'yes' && !r.acknowledged_at) return false;
    if (ack === 'no' && r.acknowledged_at) return false;
    if (term && !(r.full_name + ' ' + r.department).includes(term)) return false;
    return true;
  });

  if (!list.length) {
    recordRows.innerHTML = '<tr><td colspan="7" class="empty">لا توجد سجلات مطابقة</td></tr>';
    return;
  }

  recordRows.innerHTML = list.map((r) => `<tr>
      <td>
        <div class="cell-title">${escapeHtml(r.full_name)}</div>
        <div class="cell-sub">${escapeHtml(r.department)}</div>
      </td>
      <td>${escapeHtml(r.policy_title)}</td>
      <td>${badge('compliance', r.status)}</td>
      <td>${r.acknowledged_at ? formatDate(r.acknowledged_at)
        : '<span class="badge badge-gray">بانتظار الإقرار</span>'}</td>
      <td>${r.reviewed_at ? formatDate(r.reviewed_at) : '—'}
        <div class="cell-sub">${escapeHtml(r.reviewed_by_name || '')}</div></td>
      <td class="notes-cell">${escapeHtml(r.notes || '—')}</td>
      <td>${canUpdate
        ? `<button class="btn btn-secondary btn-sm" data-update="${r.id}">تحديث</button>`
        : '<span class="muted">عرض فقط</span>'}</td>
    </tr>`).join('');
}

searchInput.addEventListener('input', renderRecords);
policyFilter.addEventListener('change', renderRecords);

// ---------- تحديث سجل امتثال ----------
recordRows.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-update]');
  if (!btn) return;
  editingRecord = records.find((r) => r.id === Number(btn.dataset.update));
  if (!editingRecord) return;

  document.getElementById('uEmployee').textContent = editingRecord.full_name;
  document.getElementById('uPolicy').textContent = editingRecord.policy_title;
  document.getElementById('uAck').textContent = editingRecord.acknowledged_at
    ? formatDate(editingRecord.acknowledged_at) : 'لم يقر بعد';
  document.getElementById('uStatus').value = editingRecord.status;
  document.getElementById('uNotes').value = editingRecord.notes || '';
  openModal('updateModal');
});

updateForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('updateSave');
  setBusy(btn, true);
  try {
    await api(`/api/compliance/${editingRecord.id}`, {
      method: 'PUT',
      body: {
        status: document.getElementById('uStatus').value,
        notes: document.getElementById('uNotes').value.trim()
      }
    });
    toast('تم تحديث حالة الامتثال');
    closeModal('updateModal');
    loadRecords();
  } catch (err) {
    showFormError(updateForm, err.message);
  } finally {
    setBusy(btn, false);
  }
});

// ---------- بدء الصفحة ----------
initPage().then((user) => {
  if (!user) return;
  currentUser = user;
  loadMine();

  if (hasPerm(user, 'compliance.view')) {
    document.getElementById('orgSection').classList.remove('hidden');
    loadRecords();
  }
});
