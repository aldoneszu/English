// =========================================================
// UTILS — دوال مشتركة تُستخدم في كل صفحات المنصة
// =========================================================

export function showToast(message, type = "default", duration = 3200) {
  let toastEl = document.getElementById("global-toast");
  if (!toastEl) {
    toastEl = document.createElement("div");
    toastEl.id = "global-toast";
    toastEl.className = "toast";
    document.body.appendChild(toastEl);
  }
  toastEl.textContent = message;
  toastEl.className = `toast show ${type === "error" ? "error" : type === "success" ? "success" : ""}`;
  clearTimeout(toastEl._timer);
  toastEl._timer = setTimeout(() => {
    toastEl.classList.remove("show");
  }, duration);
}

export function setButtonLoading(btn, isLoading, loadingText = "") {
  if (isLoading) {
    btn.dataset.originalText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner"></span>${loadingText ? ` ${loadingText}` : ""}`;
  } else {
    btn.disabled = false;
    if (btn.dataset.originalText) btn.innerHTML = btn.dataset.originalText;
  }
}

// تحويل رسائل أخطاء Firebase Auth الإنجليزية إلى رسائل عربية مفهومة
export function translateAuthError(code) {
  const map = {
    "auth/email-already-in-use": "البريد الإلكتروني مستخدم بالفعل. جرّب تسجيل الدخول بدلاً من إنشاء حساب.",
    "auth/invalid-email": "صيغة البريد الإلكتروني غير صحيحة.",
    "auth/weak-password": "كلمة المرور ضعيفة جدًا، استخدم 6 أحرف على الأقل.",
    "auth/user-not-found": "لا يوجد حساب بهذا البريد الإلكتروني.",
    "auth/wrong-password": "كلمة المرور غير صحيحة.",
    "auth/invalid-credential": "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
    "auth/too-many-requests": "محاولات كثيرة جدًا. حاول مرة أخرى بعد قليل.",
    "auth/network-request-failed": "تحقق من اتصالك بالإنترنت وحاول مرة أخرى.",
    "auth/user-disabled": "تم حظر هذا الحساب من قِبل الإدارة."
  };
  return map[code] || "حدث خطأ غير متوقع. حاول مرة أخرى.";
}

// التحقق من قوة كلمة المرور (0 إلى 4)
export function passwordStrength(pw) {
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 10) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/[0-9]/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score++;
  return score; // 0-4
}

// التحقق من صيغة اسم المستخدم: أحرف إنجليزية/أرقام/شرطة سفلية، 3-20 حرف
export function isValidUsername(username) {
  return /^[a-zA-Z0-9_]{3,20}$/.test(username);
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// قائمة المستويات الثابتة بالترتيب — تُستخدم في كل مكان يُعرض فيه مسار المستويات
export const CEFR_LEVELS = [
  { id: "PreA1", label: "Pre A1" },
  { id: "A1", label: "A1" },
  { id: "A2", label: "A2" },
  { id: "B1", label: "B1" },
  { id: "B2", label: "B2" },
  { id: "C1", label: "C1" },
  { id: "C2", label: "C2" }
];

export function initials(name) {
  if (!name) return "؟";
  const parts = name.trim().split(" ");
  return parts.length > 1 ? (parts[0][0] + parts[1][0]).toUpperCase() : parts[0].slice(0, 2).toUpperCase();
}

export function formatNumber(n) {
  return new Intl.NumberFormat("en-US").format(n || 0);
}

// تحويل كود الدولة إلى علم (اختياري لعرض العلم في البروفايل لاحقًا)
export function countryFlagEmoji(countryCode) {
  if (!countryCode || countryCode.length !== 2) return "🌍";
  return countryCode
    .toUpperCase()
    .replace(/./g, (char) => String.fromCodePoint(127397 + char.charCodeAt(0)));
}
