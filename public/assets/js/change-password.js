// =====================================================
// صفحة تغيير كلمة المرور
// =====================================================

const passwordForm = document.getElementById('passwordForm');
const currentInput = document.getElementById('current');
const newInput = document.getElementById('newPass');
const confirmInput = document.getElementById('confirmPass');
const saveBtn = document.getElementById('saveBtn');

let currentUser = null;

// فحص متطلبات كلمة المرور وتحديث القائمة
function checkRules() {
  const value = newInput.value;
  const result = {
    length: value.length >= 8,
    letter: /[A-Za-z]/.test(value),
    digit: /[0-9]/.test(value),
    match: value.length > 0 && value === confirmInput.value
  };
  document.querySelectorAll('#rules li').forEach((li) => {
    li.classList.toggle('ok', result[li.dataset.rule]);
  });
  return Object.values(result).every(Boolean);
}

newInput.addEventListener('input', checkRules);
confirmInput.addEventListener('input', checkRules);

// إظهار وإخفاء كلمات المرور
document.getElementById('showPass').addEventListener('change', (e) => {
  const type = e.target.checked ? 'text' : 'password';
  [currentInput, newInput, confirmInput].forEach((input) => {
    input.type = type;
  });
});

// حفظ كلمة المرور الجديدة
passwordForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  if (!currentInput.value) {
    return showFormError(passwordForm, 'يرجى إدخال كلمة المرور الحالية');
  }
  if (!checkRules()) {
    return showFormError(passwordForm, 'كلمة المرور الجديدة لا تستوفي جميع المتطلبات');
  }
  if (newInput.value === currentInput.value) {
    return showFormError(passwordForm, 'كلمة المرور الجديدة يجب أن تختلف عن الحالية');
  }

  passwordForm.querySelector('.form-error').classList.add('hidden');
  setBusy(saveBtn, true);
  try {
    await api('/api/auth/change-password', {
      method: 'POST',
      body: {
        current_password: currentInput.value,
        new_password: newInput.value
      }
    });
    toast('تم تغيير كلمة المرور بنجاح');
    passwordForm.reset();
    checkRules();

    // بعد الدخول الأول ننقل المستخدم لصفحته الرئيسية
    if (currentUser.must_change_password) {
      setTimeout(() => {
        window.location.href = homePage(currentUser);
      }, 1200);
    }
  } catch (err) {
    showFormError(passwordForm, err.message);
  } finally {
    setBusy(saveBtn, false);
  }
});

// بدء الصفحة
initPage().then((user) => {
  if (!user) return;
  currentUser = user;
  if (user.must_change_password) {
    document.getElementById('firstLogin').classList.remove('hidden');
  }
  currentInput.focus();
});
