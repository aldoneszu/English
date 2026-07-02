// =========================================================
// SEED-TOOL.JS — أداة تعبئة قاعدة البيانات بمحتوى Pre A1 / Unit 1
// تُستخدم مرة واحدة فقط (أو كل ما أضفنا محتوى جديد)
// =========================================================

import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { doc, writeBatch } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import {
  LEVEL_PRE_A1,
  UNIT_1,
  WORDS_UNIT_1,
  LESSON_1,
  EXERCISES_LESSON_1,
  QUIZ_UNIT_1
} from "./seed-data.js";
import { DIALOGUE_AIRPORT } from "./seed-dialogues.js";
import { showToast, setButtonLoading } from "./utils.js";

const seedBtn = document.getElementById("seed-btn");
const logBox = document.getElementById("seed-log");
const statusEl = document.getElementById("seed-auth-status");

let currentUser = null;

onAuthStateChanged(auth, (user) => {
  currentUser = user;
  if (user) {
    statusEl.textContent = `مسجّل الدخول باسم: ${user.email}`;
    statusEl.style.color = "var(--teal-400)";
    seedBtn.disabled = false;
  } else {
    statusEl.textContent = "يجب تسجيل الدخول أولًا من index.html قبل استخدام هذه الأداة.";
    statusEl.style.color = "var(--coral-400)";
    seedBtn.disabled = true;
  }
});

function log(msg) {
  const line = document.createElement("div");
  line.textContent = msg;
  logBox.appendChild(line);
  logBox.scrollTop = logBox.scrollHeight;
}

seedBtn?.addEventListener("click", async () => {
  if (!currentUser) return;
  setButtonLoading(seedBtn, true, "جاري الرفع...");
  logBox.innerHTML = "";

  try {
    const batch = writeBatch(db);

    // المستوى
    log("⏳ إضافة المستوى Pre A1...");
    batch.set(doc(db, "levels", LEVEL_PRE_A1.id), LEVEL_PRE_A1);

    // الوحدة
    log("⏳ إضافة Unit 1...");
    batch.set(doc(db, "levels", LEVEL_PRE_A1.id, "units", UNIT_1.id), UNIT_1);

    // الدرس
    log("⏳ إضافة الدرس الأول...");
    batch.set(
      doc(db, "levels", LEVEL_PRE_A1.id, "units", UNIT_1.id, "lessons", LESSON_1.id),
      LESSON_1
    );

    // الكلمات
    log(`⏳ إضافة ${WORDS_UNIT_1.length} كلمة...`);
    WORDS_UNIT_1.forEach((word) => {
      batch.set(doc(db, "words", word.id), word);
    });

    // التمارين
    log(`⏳ إضافة ${EXERCISES_LESSON_1.length} تمرين...`);
    EXERCISES_LESSON_1.forEach((ex) => {
      batch.set(doc(db, "exercises", ex.id), ex);
    });

    // اختبار الوحدة
    log("⏳ إضافة اختبار الوحدة...");
    batch.set(doc(db, "quizzes", QUIZ_UNIT_1.id), QUIZ_UNIT_1);

    // محادثة المطار
    log("⏳ إضافة محادثة المطار...");
    batch.set(doc(db, "dialogues", DIALOGUE_AIRPORT.id), DIALOGUE_AIRPORT);

    await batch.commit();

    log("✅ تم رفع كل المحتوى بنجاح!");
    showToast("تم تعبئة قاعدة البيانات بنجاح!", "success");
  } catch (err) {
    console.error(err);
    log(`❌ خطأ: ${err.message}`);
    showToast("حدث خطأ أثناء رفع البيانات. راجع الـ Console.", "error");
  } finally {
    setButtonLoading(seedBtn, false);
  }
});
