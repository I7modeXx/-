// =====================================================
// صفحة التقارير
// =====================================================

const filterForm = document.getElementById('filterForm');
const fFrom = document.getElementById('fFrom');
const fTo = document.getElementById('fTo');
const fCompliance = document.getElementById('fCompliance');
const fIncident = document.getElementById('fIncident');

fillSelect(fCompliance, optionsFrom(LABELS.compliance), 'كل الحالات');
fillSelect(fIncident, optionsFrom(LABELS.incident), 'كل الحالات');

// بناء رابط التقرير مع عوامل التصفية
function reportQuery() {
  const params = new URLSearchParams();
  if (fFrom.value) params.set('from', fFrom.value);
  if (fTo.value) params.set('to', fTo.value);
  if (fCompliance.value) params.set('cstatus', fCompliance.value);
  if (fIncident.value) params.set('istatus', fIncident.value);
  return params;
}

// وصف عوامل التصفية للتقرير المطبوع
function filterText() {
  const parts = [`تاريخ الإصدار: ${new Date().toLocaleString(LOCALE)}`];
  if (fFrom.value || fTo.value) {
    parts.push(`الفترة: ${fFrom.value || 'البداية'} إلى ${fTo.value || 'اليوم'}`);
  }
  if (fCompliance.value) parts.push(`حالة الامتثال: ${LABELS.compliance[fCompliance.value]}`);
  if (fIncident.value) parts.push(`حالة الحادثة: ${LABELS.incident[fIncident.value]}`);
  return parts.join(' | ');
}

// ---------- تحميل التقرير ----------
async function loadReport() {
  if (fFrom.value && fTo.value && fFrom.value > fTo.value) {
    toast('تاريخ البداية يجب أن يسبق تاريخ النهاية', 'error');
    return;
  }
  try {
    const data = await api('/api/reports/summary?' + reportQuery().toString());
    renderSummary(data.summary);
    renderEmployees(data.employees);
    renderPolicies(data.policies);
    renderIncidents(data.incidents);
    document.getElementById('printMeta').textContent = filterText();
  } catch (err) {
    toast(err.message, 'error');
  }
}

function renderSummary(s) {
  document.getElementById('sTotal').textContent = s.total;
  document.getElementById('sPercent').textContent = percent(s.compliant, s.total) + '%';
  document.getElementById('sCompliant').textContent = `${s.compliant} سجل ملتزم`;
  document.getElementById('sNon').textContent = s.non_compliant;
  document.getElementById('sReview').textContent = `${s.review} / ${s.pending_ack}`;
}

// صف فارغ عند عدم وجود بيانات
function emptyRow(cols) {
  return `<tr><td colspan="${cols}" class="empty">لا توجد بيانات ضمن عوامل التصفية المحددة</td></tr>`;
}

function renderEmployees(rows) {
  const body = document.getElementById('employeeRows');
  if (!rows.length) {
    body.innerHTML = emptyRow(8);
    return;
  }
  body.innerHTML = rows.map((r) => `<tr>
      <td class="cell-title">${escapeHtml(r.full_name)}</td>
      <td>${escapeHtml(r.department)}</td>
      <td>${r.total}</td>
      <td>${r.compliant}</td>
      <td>${r.non_compliant ? `<span class="text-danger">${r.non_compliant}</span>` : 0}</td>
      <td>${r.review}</td>
      <td>${r.pending_ack}</td>
      <td>${progressBar(percent(r.compliant, r.total))}</td>
    </tr>`).join('');
}

function renderPolicies(rows) {
  const body = document.getElementById('policyRows');
  const count = (s) => rows.filter((r) => r.status === s).length;
  document.getElementById('policySummary').textContent =
    `${rows.length} سياسة: ${count('active')} فعالة، ${count('review')} قيد المراجعة، ` +
    `${count('draft')} مسودة، ${count('archived')} مؤرشفة`;

  if (!rows.length) {
    body.innerHTML = emptyRow(6);
    return;
  }
  body.innerHTML = rows.map((r) => `<tr>
      <td class="cell-title">${escapeHtml(r.title)}</td>
      <td>${escapeHtml(r.category)}</td>
      <td>${badge('policy', r.status)}</td>
      <td>v${r.version}</td>
      <td>${formatDate(r.review_date)}</td>
      <td>${r.assigned ? progressBar(percent(r.compliant, r.assigned))
        : '<span class="muted">غير مسندة</span>'}</td>
    </tr>`).join('');
}

function renderIncidents(rows) {
  const body = document.getElementById('incidentRows');
  const resolved = rows.filter((r) => r.status === 'resolved').length;
  document.getElementById('incidentSummary').textContent =
    `${rows.length} حادثة، تم حل ${resolved} منها`;

  // أعداد الحوادث حسب الخطورة
  document.getElementById('severityStrip').innerHTML =
    ['critical', 'high', 'medium', 'low'].map((level) => `<div>
        ${LABELS.severity[level]}
        <b>${rows.filter((r) => r.severity === level).length}</b>
      </div>`).join('');

  if (!rows.length) {
    body.innerHTML = emptyRow(7);
    return;
  }
  body.innerHTML = rows.map((r) => `<tr>
      <td class="cell-title">${escapeHtml(r.title)}</td>
      <td>${badge('severity', r.severity)}</td>
      <td>${badge('incident', r.status)}</td>
      <td>${escapeHtml(r.reporter_name || '—')}</td>
      <td>${escapeHtml(r.assignee_name || 'غير مسندة')}</td>
      <td>${formatDate(r.created_at)}</td>
      <td>${r.resolved_at ? formatDate(r.resolved_at) : '—'}</td>
    </tr>`).join('');
}

// ---------- تصدير CSV من الخادم ----------
async function exportCsv(section, button) {
  const params = reportQuery();
  params.set('format', 'csv');
  params.set('section', section);

  setBusy(button, true, 'جارٍ التصدير...');
  try {
    const response = await fetch('/api/reports/summary?' + params.toString(), {
      credentials: 'same-origin'
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.error || 'تعذر تصدير التقرير');
    }
    const blob = await response.blob();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `تقرير-${section}-${todayIso()}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(link.href);
    toast('تم تصدير التقرير');
  } catch (err) {
    toast(err.message, 'error');
  } finally {
    setBusy(button, false);
  }
}

// ---------- الأحداث ----------
filterForm.addEventListener('submit', (e) => {
  e.preventDefault();
  loadReport();
});

document.getElementById('resetBtn').addEventListener('click', () => {
  filterForm.reset();
  loadReport();
});

document.getElementById('printBtn').addEventListener('click', () => {
  window.print();
});

document.querySelectorAll('[data-export]').forEach((btn) => {
  btn.addEventListener('click', () => exportCsv(btn.dataset.export, btn));
});

// ---------- بدء الصفحة ----------
initPage().then((user) => {
  if (!user) return;
  if (hasPerm(user, 'reports.export')) {
    document.querySelectorAll('.export-btn').forEach((btn) => btn.classList.remove('hidden'));
  }
  loadReport();
});
