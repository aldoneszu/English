// =========================================================
// LESSON.JS — تشغيل الدرس: عرض الكلمات، النطق، المراجعة الذكية
// =========================================================

import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  doc,
  getDoc,
  getDocs,
  collection,
  query,
  where,
  documentId,
  setDoc,
  updateDoc,
  increment,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { showToast } from "./utils.js";
import { renderWordCard } from "./word-card.js";

const params = new URLSearchParams(window.location.search);
const levelId = params.get("levelId") || "PreA1";
const unitId = params.get("unitId") || "unit1";
const lessonId = params.get("lessonId") || "lesson1";

let currentUser = null;
let lessonData = null;
let deck = [];        // قائمة الكلمات المتبقية للعرض في هذه الجلسة (تُعاد فيها الكلمات "الصعبة")
let originalWordCount = 0;
let currentWord = null;
let masteredCount = 0;

const stageEl = document.getElementById("word-stage");
const introEl = document.getElementById("lesson-intro");
const completeEl = document.getElementById("lesson-complete");
const progressFill = document.getElementById("progress-fill");
const wordCounterEl = document.getElementById("word-counter");
const startBtn = document.getElementById("start-lesson-btn");

onAuthStateChanged(auth, (user) => {
  if (!user) {
    window.location.href = "index.html";
    return;
  }
  currentUser = user;
  loadLesson();
});

async function loadLesson() {
  try {
    const lessonRef = doc(db, "levels", levelId, "units", unitId, "lessons", lessonId);
    const lessonSnap = await getDoc(lessonRef);

    if (!lessonSnap.exists()) {
      showToast("هذا الدرس غير متاح بعد.", "error");
      return;
    }
    lessonData = lessonSnap.data();

    document.getElementById("lesson-title").textContent = lessonData.titleAr;
    document.getElementById("lesson-explanation").textContent = lessonData.explanationAr;

    const examplesBox = document.getElementById("lesson-examples");
    examplesBox.innerHTML = (lessonData.examples || [])
      .map((ex) => `<div class="example-line"><div class="en">${ex.en}</div><div class="ar">${ex.ar}</div></div>`)
      .join("");

    // جلب الكلمات المرتبطة بالدرس دفعة واحدة (حتى 30 كلمة — حد Firestore لـ 'in')
    const wordIds = lessonData.wordIds || [];
    const words = [];
    for (let i = 0; i < wordIds.length; i += 30) {
      const chunk = wordIds.slice(i, i + 30);
      const q = query(collection(db, "words"), where(documentId(), "in", chunk));
      const snaps = await getDocs(q);
      snaps.forEach((s) => words.push({ id: s.id, ...s.data() }));
    }

    // الحفاظ على الترتيب الأصلي المحدد في الدرس
    deck = wordIds.map((id) => words.find((w) => w.id === id)).filter(Boolean);
    originalWordCount = deck.length;

    startBtn.addEventListener("click", startLesson);
  } catch (err) {
    console.error(err);
    showToast("حدث خطأ أثناء تحميل الدرس.", "error");
  }
}

function startLesson() {
  introEl.style.display = "none";
  stageEl.style.display = "flex";
  showNextWord();
}

function showNextWord() {
  if (deck.length === 0) {
    finishLesson();
    return;
  }
  currentWord = deck.shift();
  renderWordCard_forLesson(currentWord);
  updateProgressBar();
}

function updateProgressBar() {
  const doneCount = masteredCount;
  const pct = Math.min(100, Math.round((doneCount / originalWordCount) * 100));
  progressFill.style.width = `${pct}%`;
  wordCounterEl.textContent = `${doneCount} / ${originalWordCount}`;
}

function renderWordCard_forLesson(word) {
  const counterWrap = document.createElement("div");
  counterWrap.className = "word-counter";
  counterWrap.id = "word-counter-inline";
  stageEl.innerHTML = "";
  stageEl.appendChild(counterWrap);

  const cardWrap = document.createElement("div");
  cardWrap.style.width = "100%";
  stageEl.appendChild(cardWrap);

  renderWordCard(cardWrap, word, {
    onKnow: (w) => handleAnswer(w, true),
    onDontKnow: (w) => handleAnswer(w, false)
  });
}

async function handleAnswer(word, knewIt) {
  // منطق Spaced Repetition المبسّط: الكلمة اللي مش متقنة بترجع لآخر الطابور نفس الجلسة
  if (knewIt) {
    masteredCount++;
  } else {
    deck.push(word); // تُعاد لاحقًا في نفس الجلسة
  }

  // تحديث تقدم الكلمة في Firestore (users/{uid}/wordProgress/{wordId})
  try {
    const progressRef = doc(db, "users", currentUser.uid, "wordProgress", word.id);
    await setDoc(
      progressRef,
      {
        status: knewIt ? "mastered" : "learning",
        timesCorrect: increment(knewIt ? 1 : 0),
        timesWrong: increment(knewIt ? 0 : 1),
        lastReviewed: serverTimestamp(),
        nextReviewDate: knewIt
          ? futureDateString(4) // مراجعة بعد ٤ أيام حتى لو أتقنها (تثبيت المعلومة)
          : futureDateString(1) // مراجعة غدًا لو لسه صعبة
      },
      { merge: true }
    );
  } catch (err) {
    console.error("wordProgress update failed:", err);
  }

  showNextWord();
}

function futureDateString(daysAhead) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

/* ---------------------------------------------------------
   إنهاء الدرس: مكافأة XP وتحديث الإحصائيات
--------------------------------------------------------- */
async function finishLesson() {
  stageEl.style.display = "none";
  completeEl.style.display = "flex";
  document.getElementById("xp-earned-text").textContent = `+${lessonData.xpReward} XP`;

  try {
    const userRef = doc(db, "users", currentUser.uid);
    await updateDoc(userRef, {
      xp: increment(lessonData.xpReward),
      coins: increment(Math.round(lessonData.xpReward / 2)),
      lessonsCompleted: increment(1),
      wordsLearned: increment(originalWordCount),
      lastActiveDate: new Date().toISOString().slice(0, 10)
    });

    const lessonProgressRef = doc(db, "users", currentUser.uid, "lessonProgress", lessonId);
    await setDoc(lessonProgressRef, {
      status: "completed",
      score: 100,
      completedAt: serverTimestamp()
    });

    showToast("أحسنت! تم حفظ تقدمك.", "success");
  } catch (err) {
    console.error(err);
    showToast("تم إنهاء الدرس لكن حدث خطأ أثناء حفظ النقاط.", "error");
  }
}
