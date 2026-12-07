// =====================================================
// لوحة التحكم
// =====================================================

// ألوان حالات السياسات في الرسم الدائري
const STATUS_COLORS = {
  active: '#1f4d3a',
  review: '#b0913f',
  draft: '#8ca596',
  archived: '#9aa3a8'
};

// ألوان مستويات الخطورة
const SEVERITY_COLORS = {
  critical: '#8b2f2b',
  high: '#a3403b',
  medium: '#b0913f',
  low: '#6f838f'
};

// الاختصارات السريعة (perm: الصلاحية المطلوبة لإظهار الاختصار)
const QUICK_ACTIONS = [
  { href: 'compliance.html', icon: 'compliance', perm: null,
    title: 'سياساتي', text: 'اقرأ السياسات المسندة إليك وأقر بها' },
  { href: 'incidents.html?new=1', icon: 'incident', perm: 'incidents.create',
    title: 'الإبلاغ عن حادثة', text: 'سجّل حادثة أمنية خلال دقيقة', urgent: true },
  { href: 'policies.html?new=1', icon: 'policy', perm: 'policies.create',
    title: 'إضافة سياسة', text: 'أنشئ سياسة أمنية جديدة' },
  { href: 'employees.html?new=1', icon: 'users', perm: 'employees.create',
    title: 'إضافة موظف', text: 'أنشئ حساباً جديداً لموظف' },
  { href: 'reports.html', icon: 'reports', perm: 'reports.view',
    title: 'التقارير', text: 'اطبع أو صدّر تقارير الامتثال' }
];

// عرض الاختصارات المسموحة للمستخدم فقط
function renderQuickActions(user) {
  const box = document.getElementById('quickActions');
  box.innerHTML = QUICK_ACTIONS
    .filter((a) => !a.perm || hasPerm(user, a.perm))
    .map((a) => `<a class="quick-card${a.urgent ? ' urgent' : ''}" href="${a.href}">
        <span class="quick-icon">${icon(a.icon, 24)}</span>
        <div><strong>${a.title}</strong><span>${a.text}</span></div>
      </a>`)
    .join('');
}

// تعبئة الأرقام الرئيسية
function renderStats(s) {
  document.getElementById('sEmployees').textContent = s.employees;
  document.getElementById('sPolicies').textContent = s.policies;
  document.getElementById('sActive').textContent = s.active_policies;
  document.getElementById('sReviews').textContent = s.pending_reviews;
  document.getElementById('sPercent').textContent = s.compliance_percent + '%';
  document.getElementById('sPercentBar').style.width = s.compliance_percent + '%';
  document.getElementById('sNonCompliant').textContent = s.non_compliant;
  document.getElementById('sIncidents').textContent = s.open_incidents;
  document.getElementById('sPendingAck').textContent = s.pending_ack;
}

// رسم الامتثال حسب القسم
function renderDepartments(rows) {
  const box = document.getElementById('deptChart');
  if (!rows.length) {
    box.innerHTML = '<p class="empty">لا توجد سجلات امتثال بعد</p>';
    return;
  }
  box.innerHTML = rows.map((r) => {
    const value = percent(r.compliant, r.total);
    const level = value < 50 ? ' low' : value < 80 ? ' mid' : '';
    return `<div class="hbar">
        <div>${escapeHtml(r.department)}
          <span class="hbar-sub">${r.compliant} من ${r.total}</span></div>
        <div class="bar-track"><div class="bar-fill${level}"
          style="width:${value}%"></div></div>
        <div class="hbar-value">${value}%</div>
      </div>`;
  }).join('');
}

// رسم دائري لحالات السياسات باستخدام conic-gradient
function renderPolicyDonut(rows) {
  const total = rows.reduce((sum, r) => sum + r.total, 0);
  document.getElementById('donutTotal').textContent = total;

  let start = 0;
  const parts = [];
  const order = ['active', 'review', 'draft', 'archived'];
  const legend = [];

  for (const status of order) {
    const row = rows.find((r) => r.status === status);
    const count = row ? row.total : 0;
    const share = total ? (count / total) * 100 : 0;
    if (share > 0) {
      parts.push(`${STATUS_COLORS[status]} ${start}% ${start + share}%`);
    }
    start += share;
    legend.push(`<li>
        <span class="swatch" style="background:${STATUS_COLORS[status]}"></span>
        ${LABELS.policy[status]}<b>${count}</b>
      </li>`);
  }

  const donut = document.getElementById('policyDonut');
  if (parts.length) {
    donut.style.background = `conic-gradient(${parts.join(', ')})`;
  }
  document.getElementById('policyLegend').innerHTML = legend.join('');
}

// رسم الحوادث المفتوحة حسب الخطورة
function renderSeverity(rows) {
  const box = document.getElementById('severityChart');
  const order = ['critical', 'high', 'medium', 'low'];
  const max = Math.max(1, ...rows.map((r) => r.total));

  box.innerHTML = order.map((level) => {
    const row = rows.find((r) => r.severity === level);
    const count = row ? row.total : 0;
    const width = Math.round((count / max) * 100);
    return `<div class="hbar">
        <div>${LABELS.severity[level]}</div>
        <div class="bar-track"><div class="bar-fill"
          style="width:${width}%;background:${SEVERITY_COLORS[level]}"></div></div>
        <div class="hbar-value">${count}</div>
      </div>`;
  }).join('');
}

// قائمة الأعمال المكتملة
function renderCompleted(rows) {
  const list = document.getElementById('completedList');
  if (!rows.length) {
    list.innerHTML = '<li class="empty">لا توجد أعمال مكتملة بعد</li>';
    return;
  }
  list.innerHTML = rows.map((r) => {
    const text = r.kind === 'ack'
      ? `أقر <b>${escapeHtml(r.who)}</b> بسياسة «${escapeHtml(r.what)}»`
      : `تم حل الحادثة «${escapeHtml(r.what)}»` +
        (r.who ? ` بواسطة <b>${escapeHtml(r.who)}</b>` : '');
    const iconName = r.kind === 'ack' ? 'compliance' : 'shield';
    return `<li>
        <span class="feed-dot">${icon(iconName, 16)}</span>
        <span class="feed-text">${text}</span>
        <span class="feed-time">${formatDate(r.done_at)}</span>
      </li>`;
  }).join('');
}

// قائمة أحدث النشاطات
function renderRecent(rows) {
  const list = document.getElementById('recentList');
  if (!rows.length) {
    list.innerHTML = '<li class="empty">لا توجد نشاطات مسجلة</li>';
    return;
  }
  list.innerHTML = rows.map((r) => `<li>
      <span class="feed-dot">${icon('activity', 16)}</span>
      <span class="feed-text">
        <b>${escapeHtml(r.user_name || 'النظام')}</b> - ${escapeHtml(r.action)}
        <span class="hbar-sub">${escapeHtml(r.details)}</span>
      </span>
      <span class="feed-time">${formatDateTime(r.created_at)}</span>
    </li>`).join('');
}

// تحميل بيانات اللوحة من الخادم
async function loadDashboard() {
  try {
    const data = await api('/api/dashboard');
    renderStats(data.stats);
    renderDepartments(data.by_department);
    renderPolicyDonut(data.by_status);
    renderSeverity(data.by_severity);
    renderCompleted(data.completed);
    renderRecent(data.recent);
  } catch (err) {
    toast(err.message, 'error');
  }
}

// بدء الصفحة
initPage().then((user) => {
  if (!user) return;
  renderQuickActions(user);
  // إخفاء رابط السجل الكامل لمن لا يملك صلاحيته
  if (!hasPerm(user, 'audit.view')) {
    document.getElementById('auditLink').classList.add('hidden');
  }
  loadDashboard();
});
