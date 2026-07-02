// =========================================================
// AUTH.JS — تسجيل / دخول / نسيان كلمة المرور / إنشاء البروفايل
// =========================================================

import { auth, db } from "./firebase-config.js";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  doc,
  getDoc,
  setDoc,
  runTransaction,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import {
  showToast,
  setButtonLoading,
  translateAuthError,
  passwordStrength,
  isValidUsername,
  isValidEmail
} from "./utils.js";

/* ---------------------------------------------------------
   تبديل التبويبات (دخول / تسجيل)
--------------------------------------------------------- */
const tabButtons = document.querySelectorAll(".auth-tabs button");
const forms = document.querySelectorAll(".auth-form");

tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    tabButtons.forEach((b) => b.classList.remove("active"));
    forms.forEach((f) => f.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(btn.dataset.target).classList.add("active");
  });
});

/* ---------------------------------------------------------
   مؤشر قوة كلمة المرور (نموذج التسجيل)
--------------------------------------------------------- */
const registerPasswordInput = document.getElementById("register-password");
const strengthBars = document.querySelectorAll("#password-strength span");

if (registerPasswordInput) {
  registerPasswordInput.addEventListener("input", () => {
    const score = passwordStrength(registerPasswordInput.value);
    const colors = ["var(--coral-500)", "var(--coral-500)", "var(--gold-500)", "var(--teal-400)"];
    strengthBars.forEach((bar, i) => {
      bar.style.background = i < score ? colors[Math.min(score - 1, 3)] : "var(--panel-600)";
    });
  });
}

/* ---------------------------------------------------------
   التحقق من توفر اسم المستخدم أثناء الكتابة (debounced)
--------------------------------------------------------- */
const usernameInput = document.getElementById("register-username");
const usernameError = document.getElementById("username-error");
let usernameCheckTimer = null;

if (usernameInput) {
  usernameInput.addEventListener("input", () => {
    clearTimeout(usernameCheckTimer);
    const value = usernameInput.value.trim().toLowerCase();
    usernameError.textContent = "";

    if (!value) return;
    if (!isValidUsername(value)) {
      usernameError.textContent = "٣-٢٠ حرفًا إنجليزيًا أو أرقام أو (_) فقط.";
      return;
    }
    usernameCheckTimer = setTimeout(async () => {
      try {
        const snap = await getDoc(doc(db, "usernames", value));
        usernameError.textContent = snap.exists() ? "اسم المستخدم هذا محجوز بالفعل." : "";
        usernameError.style.color = snap.exists() ? "var(--coral-400)" : "var(--teal-400)";
        if (!snap.exists()) usernameError.textContent = "✓ متاح";
      } catch (e) {
        // تجاهل أخطاء الشبكة المؤقتة أثناء الكتابة
      }
    }, 500);
  });
}

/* ---------------------------------------------------------
   إنشاء حساب جديد
--------------------------------------------------------- */
const registerForm = document.getElementById("register-form");

if (registerForm) {
  registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const submitBtn = registerForm.querySelector('button[type="submit"]');

    const displayName = document.getElementById("register-name").value.trim();
    const username = document.getElementById("register-username").value.trim().toLowerCase();
    const email = document.getElementById("register-email").value.trim();
    const password = document.getElementById("register-password").value;
    const confirmPassword = document.getElementById("register-confirm").value;

    if (!displayName || displayName.length < 2) {
      return showToast("من فضلك أدخل اسمًا صحيحًا.", "error");
    }
    if (!isValidUsername(username)) {
      return showToast("اسم المستخدم غير صالح.", "error");
    }
    if (!isValidEmail(email)) {
      return showToast("البريد الإلكتروني غير صحيح.", "error");
    }
    if (password.length < 6) {
      return showToast("كلمة المرور يجب أن تكون ٦ أحرف على الأقل.", "error");
    }
    if (password !== confirmPassword) {
      return showToast("كلمتا المرور غير متطابقتين.", "error");
    }

    setButtonLoading(submitBtn, true, "جاري إنشاء الحساب...");

    try {
      // حجز اسم المستخدم أولاً بشكل ذرّي لمنع التعارض بين مستخدمين في نفس اللحظة
      const usernameRef = doc(db, "usernames", username);
      await runTransaction(db, async (transaction) => {
        const usernameSnap = await transaction.get(usernameRef);
        if (usernameSnap.exists()) {
          throw { code: "username-taken" };
        }
        transaction.set(usernameRef, { reserved: true });
      });

      const credential = await createUserWithEmailAndPassword(auth, email, password);
      const uid = credential.user.uid;

      await updateProfile(credential.user, { displayName });

      // ربط اسم المستخدم بالـ uid الفعلي بعد إنشاء الحساب بنجاح
      await setDoc(usernameRef, { uid }, { merge: true });

      // إنشاء مستند البروفايل الكامل حسب مخطط قاعدة البيانات
      await setDoc(doc(db, "users", uid), {
        username,
        displayName,
        email,
        photoURL: "",
        countryCode: "",
        level: "PreA1",
        cefr_progress: { PreA1: 0, A1: 0, A2: 0, B1: 0, B2: 0, C1: 0, C2: 0 },
        xp: 0,
        coins: 0,
        stars: 0,
        streakCount: 0,
        lastActiveDate: new Date().toISOString().slice(0, 10),
        lessonsCompleted: 0,
        wordsLearned: 0,
        conversationsCompleted: 0,
        testsCompleted: 0,
        globalRank: 0,
        localRank: 0,
        badges: [],
        role: "user",
        status: "active",
        createdAt: serverTimestamp()
      });

      showToast("تم إنشاء حسابك بنجاح! جاري تحويلك...", "success");
      setTimeout(() => { window.location.href = "dashboard.html"; }, 1200);
    } catch (err) {
      if (err.code === "username-taken") {
        showToast("اسم المستخدم أصبح محجوزًا للتو، جرّب اسمًا آخر.", "error");
      } else {
        showToast(translateAuthError(err.code), "error");
      }
      setButtonLoading(submitBtn, false);
    }
  });
}

/* ---------------------------------------------------------
   تسجيل الدخول
--------------------------------------------------------- */
const loginForm = document.getElementById("login-form");

if (loginForm) {
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const submitBtn = loginForm.querySelector('button[type="submit"]');
    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;

    if (!isValidEmail(email)) return showToast("البريد الإلكتروني غير صحيح.", "error");
    if (!password) return showToast("من فضلك أدخل كلمة المرور.", "error");

    setButtonLoading(submitBtn, true, "جاري الدخول...");
    try {
      await signInWithEmailAndPassword(auth, email, password);
      showToast("تم تسجيل الدخول بنجاح!", "success");
      setTimeout(() => { window.location.href = "dashboard.html"; }, 900);
    } catch (err) {
      showToast(translateAuthError(err.code), "error");
      setButtonLoading(submitBtn, false);
    }
  });
}

/* ---------------------------------------------------------
   نسيان كلمة المرور
--------------------------------------------------------- */
const forgotLink = document.getElementById("forgot-password-link");
const forgotModal = document.getElementById("forgot-modal");
const forgotForm = document.getElementById("forgot-form");
const forgotCancel = document.getElementById("forgot-cancel");

if (forgotLink && forgotModal) {
  forgotLink.addEventListener("click", (e) => {
    e.preventDefault();
    forgotModal.classList.add("show");
  });
  forgotCancel.addEventListener("click", () => forgotModal.classList.remove("show"));
}

if (forgotForm) {
  forgotForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const submitBtn = forgotForm.querySelector('button[type="submit"]');
    const email = document.getElementById("forgot-email").value.trim();
    if (!isValidEmail(email)) return showToast("البريد الإلكتروني غير صحيح.", "error");

    setButtonLoading(submitBtn, true, "جاري الإرسال...");
    try {
      await sendPasswordResetEmail(auth, email);
      showToast("تم إرسال رابط إعادة التعيين إلى بريدك الإلكتروني.", "success");
      forgotModal.classList.remove("show");
      forgotForm.reset();
    } catch (err) {
      showToast(translateAuthError(err.code), "error");
    } finally {
      setButtonLoading(submitBtn, false);
    }
  });
}

/* ---------------------------------------------------------
   إعادة توجيه المستخدم المسجّل دخوله بالفعل بعيدًا عن صفحة الدخول
--------------------------------------------------------- */
onAuthStateChanged(auth, (user) => {
  const onAuthPage = document.body.dataset.page === "auth";
  if (user && onAuthPage) {
    window.location.href = "dashboard.html";
  }
});

export { signOut, auth };
