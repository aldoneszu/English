// =========================================================
// QUIZ.JS — تشغيل اختبار الوحدة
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

const params = new URLSearchParams(window.location.search);
const quizId = params.get("quizId") || "quiz_unit1";

let currentUser = null;
let quizData = null;
let questions = [];
let currentIndex = 0;
let correctCount = 0;
let timerInterval = null;
let timeLeft = 0;
let answered = false;

const stageEl = document.getElementById("quiz-stage");
const resultsEl = document.getElementById("quiz-results");
const timerEl = document.getElementById("quiz-timer");
const progressFill = document.getElementById("progress-fill");

onAuthStateChanged(auth, (user) => {
  if (!user) {
    window.location.href = "index.html";
    return;
  }
  currentUser = user;
  loadQuiz();
});

async function loadQuiz() {
  try {
    const quizSnap = await getDoc(doc(db, "quizzes", quizId));
    if (!quizSnap.exists()) {
      showToast("هذا الاختبار غير متاح.", "error");
      return;
    }
    quizData = quizSnap.data();

    const ids = quizData.questionIds || [];
    const chunk = ids.slice(0, 30);
    const q = query(collection(db, "exercises"), where(documentId(), "in", chunk));
    const snaps = await getDocs(q);
    const fetched = [];
    snaps.forEach((s) => fetched.push({ id: s.id, ...s.data() }));
    questions = ids.map((id) => fetched.find((f) => f.id === id)).filter(Boolean);

    timeLeft = quizData.timeLimitSec || 180;
    startTimer();
    renderQuestion();
  } catch (err) {
    console.error(err);
    showToast("حدث خطأ أثناء تحميل الاختبار.", "error");
  }
}

function startTimer() {
  updateTimerDisplay();
  timerInterval = setInterval(() => {
    timeLeft--;
    updateTimerDisplay();
    if (timeLeft <= 20) timerEl.classList.add("warning");
    if (timeLeft <= 0) {
      clearInterval(timerInterval);
      finishQuiz();
    }
  }, 1000);
}

function updateTimerDisplay() {
  const m = Math.floor(timeLeft / 60).toString().padStart(2, "0");
  const s = (timeLeft % 60).toString().padStart(2, "0");
  timerEl.textContent = `${m}:${s}`;
}

function renderQuestion() {
  answered = false;
  const question = questions[currentIndex];
  if (!question) {
    finishQuiz();
    return;
  }

  progressFill.style.width = `${Math.round((currentIndex / questions.length) * 100)}%`;

  stageEl.innerHTML = `
    <div class="glass-panel quiz-question-card">
      <div class="q-en">${question.promptEn || ""}</div>
      <div class="q-ar">${question.promptAr}</div>
      <div class="quiz-options">
        ${question.options.map((opt) => `<button class="quiz-option" data-option="${opt}">${opt}</button>`).join("")}
      </div>
    </div>
  `;

  document.querySelectorAll(".quiz-option").forEach((btn) => {
    btn.addEventListener("click", () => selectAnswer(btn, question));
  });
}

function selectAnswer(btn, question) {
  if (answered) return;
  answered = true;

  const chosen = btn.dataset.option;
  const isCorrect = chosen === question.correctAnswer;
  if (isCorrect) correctCount++;

  document.querySelectorAll(".quiz-option").forEach((el) => {
    el.disabled = true;
    if (el.dataset.option === question.correctAnswer) el.classList.add("correct");
    else if (el === btn) el.classList.add("wrong");
  });

  setTimeout(() => {
    currentIndex++;
    renderQuestion();
  }, 1000);
}

async function finishQuiz() {
  clearInterval(timerInterval);
  stageEl.style.display = "none";
  progressFill.style.width = "100%";

  const total = questions.length || 1;
  const scorePct = Math.round((correctCount / total) * 100);
  const passed = scorePct >= (quizData.passingScore || 60);

  resultsEl.style.display = "flex";
  resultsEl.innerHTML = `
    <div class="score-ring ${passed ? "pass" : "fail"}">${scorePct}%</div>
    <h2>${passed ? "مبروك! نجحت في الاختبار 🎉" : "قريب جدًا! جرّب تاني"}</h2>
    <p style="color: var(--sand-300);">أجبت بشكل صحيح على ${correctCount} من ${total} أسئلة.</p>
    <a href="dashboard.html" class="btn btn-primary">العودة للوحة الرئيسية</a>
  `;

  try {
    await updateDoc(doc(db, "users", currentUser.uid), {
      testsCompleted: increment(1),
      xp: increment(passed ? 15 : 5),
      lastActiveDate: new Date().toISOString().slice(0, 10)
    });

    await setDoc(doc(db, "users", currentUser.uid, "quizResults", quizId), {
      score: scorePct,
      passed,
      takenAt: serverTimestamp()
    });
  } catch (err) {
    console.error(err);
  }
}
