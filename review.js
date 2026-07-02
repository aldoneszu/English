// =========================================================
// REVIEW.JS — المراجعة اليومية الذكية (Spaced Repetition)
// يسحب كل الكلمات المستحقة للمراجعة اليوم من كل الدروس، بغض النظر عن الوحدة
// =========================================================

import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  collection,
  query,
  where,
  getDocs,
  documentId,
  doc,
  setDoc,
  updateDoc,
  increment,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { renderWordCard } from "./word-card.js";
import { showToast } from "./utils.js";

let currentUser = null;
let deck = [];
let originalCount = 0;
let masteredCount = 0;
const XP_PER_REVIEWED_WORD = 2;

const loadingEl = document.getElementById("review-loading");
const emptyEl = document.getElementById("review-empty");
const stageEl = document.getElementById("review-stage");
const completeEl = document.getElementById("review-complete");
const progressFill = document.getElementById("progress-fill");

onAuthStateChanged(auth, (user) => {
  if (!user) {
    window.location.href = "index.html";
    return;
  }
  currentUser = user;
  loadDueWords();
});

async function loadDueWords() {
  const today = new Date().toISOString().slice(0, 10);

  try {
    const progressQuery = query(
      collection(db, "users", currentUser.uid, "wordProgress"),
      where("nextReviewDate", "<=", today)
    );
    const progressSnap = await getDocs(progressQuery);

    const dueWordIds = [];
    progressSnap.forEach((d) => dueWordIds.push(d.id));

    loadingEl.style.display = "none";

    if (dueWordIds.length === 0) {
      emptyEl.style.display = "flex";
      return;
    }

    // جلب بيانات الكلمات الفعلية (على دفعات لحد 30 لكل query)
    const words = [];
    for (let i = 0; i < dueWordIds.length; i += 30) {
      const chunk = dueWordIds.slice(i, i + 30);
      const q = query(collection(db, "words"), where(documentId(), "in", chunk));
      const snaps = await getDocs(q);
      snaps.forEach((s) => words.push({ id: s.id, ...s.data() }));
    }

    deck = words;
    originalCount = deck.length;

    stageEl.style.display = "flex";
    document.getElementById("review-count-badge").textContent = `${originalCount} كلمة تستحق المراجعة اليوم`;
    showNext();
  } catch (err) {
    console.error(err);
    loadingEl.style.display = "none";
    showToast("حدث خطأ أثناء تحميل المراجعة. تأكد من إنشاء فهرس Firestore إذا طُلب ذلك في الـ Console.", "error", 6000);
  }
}

function showNext() {
  if (deck.length === 0) {
    finishReview();
    return;
  }
  updateProgress();
  const word = deck.shift();
  const cardWrap = document.getElementById("review-card-wrap");
  renderWordCard(cardWrap, word, {
    onKnow: (w) => handleAnswer(w, true),
    onDontKnow: (w) => handleAnswer(w, false)
  });
}

function updateProgress() {
  const pct = Math.round((masteredCount / originalCount) * 100);
  progressFill.style.width = `${pct}%`;
}

async function handleAnswer(word, knewIt) {
  if (knewIt) {
    masteredCount++;
  } else {
    deck.push(word);
  }

  try {
    const progressRef = doc(db, "users", currentUser.uid, "wordProgress", word.id);
    await setDoc(
      progressRef,
      {
        status: knewIt ? "mastered" : "learning",
        timesCorrect: increment(knewIt ? 1 : 0),
        timesWrong: increment(knewIt ? 0 : 1),
        lastReviewed: serverTimestamp(),
        nextReviewDate: futureDateString(knewIt ? 6 : 1) // مراجعة ناجحة → فترة أطول قبل التالية
      },
      { merge: true }
    );
  } catch (err) {
    console.error("wordProgress update failed:", err);
  }

  showNext();
}

function futureDateString(daysAhead) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

async function finishReview() {
  stageEl.style.display = "none";
  completeEl.style.display = "flex";
  const xpEarned = originalCount * XP_PER_REVIEWED_WORD;
  document.getElementById("review-xp-text").textContent = `+${xpEarned} XP`;

  try {
    await updateDoc(doc(db, "users", currentUser.uid), {
      xp: increment(xpEarned),
      lastActiveDate: new Date().toISOString().slice(0, 10)
    });
    showToast("أحسنت! المراجعة اليومية خلصت.", "success");
  } catch (err) {
    console.error(err);
  }
}
