// =====================================================
// صفحة تسجيل الدخول
// =====================================================

const loginForm = document.getElementById('loginForm');
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');
const loginBtn = document.getElementById('loginBtn');
const loginError = document.getElementById('loginError');

// إظهار وإخفاء كلمة المرور
document.getElementById('togglePass').addEventListener('click', (e) => {
  const hidden = passwordInput.type === 'password';
  passwordInput.type = hidden ? 'text' : 'password';
  e.target.textContent = hidden ? 'إخفاء' : 'إظهار';
});

// عرض رسالة تحقق أسفل الحقل
function setFieldMessage(input, msgId, message) {
  document.getElementById(msgId).textContent = message;
  input.closest('.field').classList.toggle('invalid', Boolean(message));
}

// التحقق من الحقول قبل الإرسال
function validateLogin() {
  let ok = true;
  const name = usernameInput.value.trim();
  const pass = passwordInput.value;

  if (!name) {
    setFieldMessage(usernameInput, 'usernameMsg', 'يرجى إدخال اسم المستخدم');
    ok = false;
  } else {
    setFieldMessage(usernameInput, 'usernameMsg', '');
  }

  if (!pass) {
    setFieldMessage(passwordInput, 'passwordMsg', 'يرجى إدخال كلمة المرور');
    ok = false;
  } else {
    setFieldMessage(passwordInput, 'passwordMsg', '');
  }
  return ok;
}

// إرسال بيانات الدخول
loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  loginError.classList.add('hidden');
  if (!validateLogin()) return;

  setBusy(loginBtn, true, 'جارٍ التحقق...');
  try {
    const result = await api('/api/auth/login', {
      method: 'POST',
      body: {
        username: usernameInput.value.trim(),
        password: passwordInput.value
      },
      noRedirect: true
    });

    if (result.must_change_password) {
      window.location.href = 'change-password.html';
      return;
    }
    await goHome();
  } catch (err) {
    loginError.textContent = err.message;
    loginError.classList.remove('hidden');
    passwordInput.value = '';
    passwordInput.focus();
    setBusy(loginBtn, false);
  }
});

// الانتقال للصفحة الرئيسية المناسبة لصلاحيات المستخدم
async function goHome() {
  const me = await api('/api/auth/me', { noRedirect: true });
  window.location.href = homePage(me.user);
}

// عند فتح الصفحة: إذا كان المستخدم مسجلاً ننقله مباشرة
// وإذا لم يُهيأ النظام نعرض رابط الإعداد الأولي
async function checkState() {
  try {
    const me = await api('/api/auth/me', { noRedirect: true });
    if (me.user.must_change_password) {
      window.location.href = 'change-password.html';
    } else {
      window.location.href = homePage(me.user);
    }
    return;
  } catch (e) {
    // غير مسجل: نبقى في صفحة الدخول
  }

  try {
    const setup = await api('/api/setup', { noRedirect: true });
    if (setup.needed) {
      document.getElementById('setupNote').classList.remove('hidden');
    }
  } catch (e) {
    // تجاهل الخطأ
  }
}

checkState();
usernameInput.focus();
