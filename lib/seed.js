// =====================================================
// البيانات التجريبية للنظام
// تُضاف مرة واحدة فقط أثناء الإعداد الأولي
// =====================================================

// الحسابات التجريبية (كلمات المرور تُولَّد عشوائياً أثناء الإعداد)
export const DEMO_USERS = [
  {
    username: 'sara.q',
    full_name: 'سارة القحطاني',
    email: 'sara.q@demo.local',
    role: 'officer',
    department: 'الأمن السيبراني',
    job_title: 'محللة أمن معلومات',
    active: 1,
    perms: [
      'dashboard.view', 'policies.view', 'policies.create',
      'policies.edit', 'compliance.view', 'compliance.update',
      'employees.view', 'incidents.view', 'incidents.create',
      'incidents.manage', 'reports.view', 'reports.export', 'audit.view'
    ]
  },
  {
    username: 'khalid.o',
    full_name: 'خالد العتيبي',
    email: 'khalid.o@demo.local',
    role: 'employee',
    department: 'تقنية المعلومات',
    job_title: 'مهندس شبكات',
    active: 1,
    perms: [
      'dashboard.view', 'policies.view', 'compliance.view',
      'incidents.view', 'incidents.create'
    ]
  },
  {
    username: 'noura.s',
    full_name: 'نورة الشهري',
    email: 'noura.s@demo.local',
    role: 'employee',
    department: 'الموارد البشرية',
    job_title: 'أخصائية موارد بشرية',
    active: 1,
    perms: ['policies.view', 'incidents.create']
  },
  {
    username: 'mohammed.g',
    full_name: 'محمد الغامدي',
    email: 'mohammed.g@demo.local',
    role: 'employee',
    department: 'المالية',
    job_title: 'محاسب أول',
    active: 1,
    perms: ['policies.view', 'incidents.create']
  },
  {
    username: 'reem.d',
    full_name: 'ريم الدوسري',
    email: 'reem.d@demo.local',
    role: 'employee',
    department: 'العمليات',
    job_title: 'منسقة عمليات',
    active: 1,
    perms: [
      'dashboard.view', 'policies.view',
      'incidents.create', 'reports.view'
    ]
  },
  {
    username: 'fahad.z',
    full_name: 'فهد الزهراني',
    email: 'fahad.z@demo.local',
    role: 'employee',
    department: 'تقنية المعلومات',
    job_title: 'مسؤول الدعم الفني',
    active: 1,
    perms: [
      'policies.view', 'incidents.view',
      'incidents.create'
    ]
  },
  {
    username: 'yousef.m',
    full_name: 'يوسف المالكي',
    email: 'yousef.m@demo.local',
    role: 'employee',
    department: 'المالية',
    job_title: 'محلل مالي',
    active: 0,
    perms: ['policies.view']
  }
];

// السياسات التجريبية
// days: عمر السياسة بالأيام، review: موعد المراجعة بالنسبة لليوم
const POLICIES = [
  {
    title: 'سياسة كلمات المرور',
    category: 'إدارة الهوية والوصول',
    department: 'الأمن السيبراني',
    status: 'active',
    version: 3,
    days: 240,
    review: '+45 days',
    description:
      'تحدد هذه السياسة متطلبات إنشاء كلمات المرور واستخدامها، ' +
      'بحيث لا يقل طولها عن 12 حرفاً وتتضمن أحرفاً وأرقاماً ورموزاً، ' +
      'مع منع إعادة استخدام آخر خمس كلمات مرور وتغييرها كل 90 يوماً.'
  },
  {
    title: 'سياسة المصادقة متعددة العوامل',
    category: 'إدارة الهوية والوصول',
    department: 'تقنية المعلومات',
    status: 'active',
    version: 2,
    days: 180,
    review: '+90 days',
    description:
      'تلزم جميع الموظفين بتفعيل المصادقة متعددة العوامل عند الدخول ' +
      'إلى البريد الإلكتروني والأنظمة الداخلية والوصول عن بُعد، ' +
      'باستخدام تطبيق مصادقة معتمد من إدارة تقنية المعلومات.'
  },
  {
    title: 'سياسة حماية البيانات',
    category: 'حماية البيانات',
    department: 'الأمن السيبراني',
    status: 'active',
    version: 2,
    days: 210,
    review: '+20 days',
    description:
      'تنظم تصنيف البيانات إلى عامة وداخلية وسرية ومقيدة، وتحدد ' +
      'ضوابط التخزين والمشاركة والتشفير لكل تصنيف، وتمنع نقل البيانات ' +
      'السرية عبر وسائط تخزين غير معتمدة.'
  },
  {
    title: 'سياسة النسخ الاحتياطي',
    category: 'استمرارية الأعمال',
    department: 'تقنية المعلومات',
    status: 'active',
    version: 1,
    days: 150,
    review: '+120 days',
    description:
      'تحدد جدول النسخ الاحتياطي اليومي والأسبوعي للأنظمة الحرجة، ' +
      'وتشترط الاحتفاظ بنسخة خارج الموقع، واختبار الاستعادة مرة كل ' +
      'ثلاثة أشهر على الأقل وتوثيق النتائج.'
  },
  {
    title: 'سياسة استخدام الأجهزة',
    category: 'أمن الأجهزة',
    department: 'تقنية المعلومات',
    status: 'review',
    version: 2,
    days: 300,
    review: '-10 days',
    description:
      'تنظم استخدام الأجهزة المحمولة والمكتبية المملوكة للمنظمة، ' +
      'وتشترط قفل الشاشة تلقائياً، وتشفير الأقراص، وعدم ترك الأجهزة ' +
      'دون مراقبة في الأماكن العامة.'
  },
  {
    title: 'سياسة تثبيت البرامج',
    category: 'أمن التطبيقات',
    department: 'تقنية المعلومات',
    status: 'active',
    version: 1,
    days: 120,
    review: '+60 days',
    description:
      'تمنع تثبيت أي برنامج غير مدرج في قائمة البرامج المعتمدة، ' +
      'ويتم طلب البرامج الجديدة عبر نظام الدعم الفني بعد موافقة ' +
      'المدير المباشر وإدارة الأمن السيبراني.'
  },
  {
    title: 'سياسة الاستخدام المقبول للبريد الإلكتروني',
    category: 'الاستخدام المقبول',
    department: 'الموارد البشرية',
    status: 'active',
    version: 1,
    days: 90,
    review: '+150 days',
    description:
      'توضح الاستخدام المسموح للبريد الإلكتروني المؤسسي، وتمنع ' +
      'استخدامه لأغراض شخصية أو لإرسال بيانات سرية دون تشفير، ' +
      'وتلزم بالإبلاغ عن رسائل التصيد المشبوهة.'
  },
  {
    title: 'سياسة الاستجابة للحوادث الأمنية',
    category: 'استمرارية الأعمال',
    department: 'الأمن السيبراني',
    status: 'draft',
    version: 1,
    days: 15,
    review: '+30 days',
    description:
      'تحدد مراحل التعامل مع الحوادث الأمنية من الاكتشاف والاحتواء ' +
      'إلى المعالجة والتعافي، مع توزيع الأدوار وتحديد زمن الاستجابة ' +
      'المطلوب لكل مستوى خطورة.'
  },
  {
    title: 'سياسة العمل عن بُعد',
    category: 'أمن الشبكات',
    department: 'العمليات',
    status: 'archived',
    version: 2,
    days: 400,
    review: '-60 days',
    description:
      'تنظم الاتصال بالشبكة الداخلية من خارج المقر عبر الشبكة ' +
      'الافتراضية الخاصة فقط، وتمنع استخدام الشبكات العامة دون ' +
      'اتصال آمن. استُبدلت بسياسة جديدة قيد الإعداد.'
  }
];

// سجلات الامتثال: [السياسة، المستخدم، الحالة، تم الإقرار؟]
const COMPLIANCE = [
  ['سياسة كلمات المرور', 'sara.q', 'compliant', 1],
  ['سياسة كلمات المرور', 'khalid.o', 'compliant', 1],
  ['سياسة كلمات المرور', 'noura.s', 'compliant', 1],
  ['سياسة كلمات المرور', 'mohammed.g', 'non_compliant', 1],
  ['سياسة كلمات المرور', 'reem.d', 'review', 0],
  ['سياسة كلمات المرور', 'fahad.z', 'compliant', 1],
  ['سياسة المصادقة متعددة العوامل', 'khalid.o', 'compliant', 1],
  ['سياسة المصادقة متعددة العوامل', 'fahad.z', 'review', 1],
  ['سياسة المصادقة متعددة العوامل', 'mohammed.g', 'non_compliant', 0],
  ['سياسة المصادقة متعددة العوامل', 'noura.s', 'review', 0],
  ['سياسة حماية البيانات', 'noura.s', 'compliant', 1],
  ['سياسة حماية البيانات', 'mohammed.g', 'review', 0],
  ['سياسة حماية البيانات', 'sara.q', 'compliant', 1],
  ['سياسة النسخ الاحتياطي', 'khalid.o', 'compliant', 1],
  ['سياسة النسخ الاحتياطي', 'fahad.z', 'non_compliant', 1],
  ['سياسة تثبيت البرامج', 'khalid.o', 'review', 0],
  ['سياسة تثبيت البرامج', 'reem.d', 'compliant', 1],
  ['سياسة الاستخدام المقبول للبريد الإلكتروني', 'noura.s', 'compliant', 1],
  ['سياسة الاستخدام المقبول للبريد الإلكتروني', 'reem.d', 'review', 0]
];

// الحوادث الأمنية التجريبية
const INCIDENTS = [
  {
    title: 'محاولة تصيد احتيالي عبر البريد الإلكتروني',
    description:
      'وصلت رسالة تنتحل صفة البنك وتطلب تحديث بيانات الحساب عبر ' +
      'رابط خارجي، وتم استلامها من قبل عدد من موظفي الموارد البشرية.',
    severity: 'high',
    status: 'resolved',
    reporter: 'noura.s',
    assignee: 'sara.q',
    days: 20,
    resolvedDays: 18
  },
  {
    title: 'نشاط تسجيل دخول مشبوه على خادم الملفات',
    description:
      'رُصدت محاولات دخول متكررة فاشلة من عنوان خارجي على خادم ' +
      'الملفات الرئيسي خلال ساعات الليل، تلتها محاولة ناجحة.',
    severity: 'critical',
    status: 'in_progress',
    reporter: 'khalid.o',
    assignee: 'sara.q',
    days: 3,
    resolvedDays: null
  },
  {
    title: 'فقدان جهاز محمول لموظف',
    description:
      'أبلغ الموظف عن فقدان جهازه المحمول أثناء سفر عمل، والجهاز ' +
      'مشفر لكنه يحتوي على جلسة بريد إلكتروني مفتوحة.',
    severity: 'medium',
    status: 'in_progress',
    reporter: 'mohammed.g',
    assignee: 'fahad.z',
    days: 6,
    resolvedDays: null
  },
  {
    title: 'تثبيت برنامج غير مرخص',
    description:
      'اكتُشف برنامج لضغط الملفات غير معتمد مثبت على ثلاثة أجهزة ' +
      'في قسم العمليات خلال الفحص الدوري.',
    severity: 'low',
    status: 'resolved',
    reporter: 'fahad.z',
    assignee: 'khalid.o',
    days: 35,
    resolvedDays: 33
  },
  {
    title: 'رسائل مزعجة متكررة من مصدر خارجي',
    description:
      'تصل رسائل دعائية متكررة إلى صناديق بريد قسم العمليات رغم ' +
      'تفعيل فلتر الرسائل المزعجة.',
    severity: 'low',
    status: 'new',
    reporter: 'reem.d',
    assignee: null,
    days: 1,
    resolvedDays: null
  },
  {
    title: 'ثغرة في إضافة متصفح مستخدمة داخلياً',
    description:
      'أعلنت الجهة المطورة عن ثغرة في إضافة متصفح يستخدمها فريق ' +
      'تقنية المعلومات، وتتطلب التحديث الفوري أو الإزالة.',
    severity: 'high',
    status: 'new',
    reporter: 'sara.q',
    assignee: 'khalid.o',
    days: 2,
    resolvedDays: null
  }
];

// ملاحظات التحقيق: [عنوان الحادثة، المستخدم، الملاحظة، منذ كم يوم]
const NOTES = [
  [
    'محاولة تصيد احتيالي عبر البريد الإلكتروني', 'sara.q',
    'تم حظر النطاق المرسل وحذف الرسائل من جميع الصناديق.', 19
  ],
  [
    'محاولة تصيد احتيالي عبر البريد الإلكتروني', 'sara.q',
    'تم التأكد من عدم إدخال أي موظف لبياناته، وأُغلقت الحادثة.', 18
  ],
  [
    'نشاط تسجيل دخول مشبوه على خادم الملفات', 'sara.q',
    'تم حظر العنوان الخارجي وإيقاف الحساب المستخدم مؤقتاً.', 2
  ],
  [
    'فقدان جهاز محمول لموظف', 'fahad.z',
    'تم إنهاء جميع جلسات الموظف وتغيير كلمة مروره.', 5
  ]
];

// سجل نشاطات تجريبي: [المستخدم، العملية، التفاصيل، منذ كم يوم]
const AUDIT = [
  ['sara.q', 'إنشاء سياسة', 'سياسة الاستجابة للحوادث الأمنية', 15],
  ['sara.q', 'تعديل سياسة', 'سياسة حماية البيانات (الإصدار 2)', 12],
  ['noura.s', 'الإقرار بسياسة', 'سياسة حماية البيانات', 10],
  ['sara.q', 'تحديث امتثال', 'محمد الغامدي - سياسة كلمات المرور', 8],
  ['mohammed.g', 'إبلاغ عن حادثة', 'فقدان جهاز محمول لموظف', 6],
  ['khalid.o', 'إبلاغ عن حادثة', 'نشاط تسجيل دخول مشبوه على خادم الملفات', 3],
  ['sara.q', 'تغيير حالة حادثة', 'نشاط تسجيل دخول مشبوه: قيد المعالجة', 2],
  ['reem.d', 'إبلاغ عن حادثة', 'رسائل مزعجة متكررة من مصدر خارجي', 1]
];

// استعلامات فرعية للحصول على المعرفات بالاسم
const USER_ID = '(SELECT id FROM users WHERE username = ?)';
const POLICY_ID = '(SELECT id FROM policies WHERE title = ?)';

// بناء جميع جمل الإدراج للبيانات التجريبية
export function seedStatements(db) {
  const list = [];

  // الموظفون التجريبيون (بدون كلمات مرور حتى خطوة توليدها)
  for (const u of DEMO_USERS) {
    list.push(
      db.prepare(
        `INSERT INTO users (full_name, username, email, password_hash,
           role, department, job_title, is_active, created_at)
         VALUES (?, ?, ?, '', ?, ?, ?, ?, datetime('now', '-200 days'))`
      ).bind(
        u.full_name, u.username, u.email, u.role,
        u.department, u.job_title, u.active
      )
    );
    for (const p of u.perms) {
      list.push(
        db.prepare(
          `INSERT INTO user_permissions (user_id, permission)
           VALUES (${USER_ID}, ?)`
        ).bind(u.username, p)
      );
    }
  }

  // السياسات مع سجل الإصدارات
  for (const p of POLICIES) {
    const age = `-${p.days} days`;
    list.push(
      db.prepare(
        `INSERT INTO policies (title, description, category, department,
           status, version, review_date, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, date('now', ?), ${USER_ID},
           datetime('now', ?), datetime('now', ?))`
      ).bind(
        p.title, p.description, p.category, p.department, p.status,
        p.version, p.review, 'sara.q', age, `-${Math.floor(p.days / 3)} days`
      )
    );
    for (let v = 1; v <= p.version; v++) {
      const note = v === 1 ? 'الإصدار الأول' : 'تحديث دوري للمحتوى';
      const when = `-${Math.floor((p.days / p.version) * (p.version - v + 1))} days`;
      list.push(
        db.prepare(
          `INSERT INTO policy_versions (policy_id, version, title,
             description, change_note, changed_by, changed_at)
           VALUES (${POLICY_ID}, ?, ?, ?, ?, ${USER_ID}, datetime('now', ?))`
        ).bind(p.title, v, p.title, p.description, note, 'sara.q', when)
      );
    }
  }

  // إسناد السياسات وسجلات الامتثال
  COMPLIANCE.forEach(([policy, user, status, acked], i) => {
    const age = `-${30 - i} days`;
    list.push(
      db.prepare(
        `INSERT OR IGNORE INTO policy_assignments (policy_id, target_type,
           target_value, assigned_by, assigned_at)
         VALUES (${POLICY_ID}, 'user', CAST(${USER_ID} AS TEXT),
           ${USER_ID}, datetime('now', ?))`
      ).bind(policy, user, 'sara.q', age)
    );
    list.push(
      db.prepare(
        `INSERT INTO compliance_records (policy_id, user_id, status,
           acknowledged_at, reviewed_by, reviewed_at, created_at)
         VALUES (${POLICY_ID}, ${USER_ID}, ?,
           CASE WHEN ? = 1 THEN datetime('now', ?) END,
           CASE WHEN ? <> 'review' THEN ${USER_ID} END,
           CASE WHEN ? <> 'review' THEN datetime('now', ?) END,
           datetime('now', ?))`
      ).bind(
        policy, user, status, acked, `-${25 - i} days`,
        status, 'sara.q', status, `-${20 - i} days`, age
      )
    );
  });

  // الحوادث الأمنية
  for (const inc of INCIDENTS) {
    list.push(
      db.prepare(
        `INSERT INTO incidents (title, description, severity, status,
           reported_by, assigned_to, created_at, resolved_at)
         VALUES (?, ?, ?, ?, ${USER_ID}, ${USER_ID}, datetime('now', ?),
           CASE WHEN ? IS NULL THEN NULL ELSE datetime('now', ?) END)`
      ).bind(
        inc.title, inc.description, inc.severity, inc.status,
        inc.reporter, inc.assignee, `-${inc.days} days`,
        inc.resolvedDays, `-${inc.resolvedDays || 0} days`
      )
    );
  }

  // ملاحظات التحقيق
  for (const [title, user, note, days] of NOTES) {
    list.push(
      db.prepare(
        `INSERT INTO incident_notes (incident_id, user_id, note, created_at)
         VALUES ((SELECT id FROM incidents WHERE title = ?), ${USER_ID},
           ?, datetime('now', ?))`
      ).bind(title, user, note, `-${days} days`)
    );
  }

  // سجل النشاطات
  for (const [user, action, details, days] of AUDIT) {
    list.push(
      db.prepare(
        `INSERT INTO audit_log (user_id, user_name, action, details,
           created_at)
         SELECT id, full_name, ?, ?, datetime('now', ?)
         FROM users WHERE username = ?`
      ).bind(action, details, `-${days} days`, user)
    );
  }

  return list;
}
