// =========================================================
// DASHBOARD.JS — تحميل بيانات المستخدم وعرضها + حراسة الصفحة
// =========================================================

import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { doc, onSnapshot, collection, query, where, getCountFromServer } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { initPresence } from "./presence.js";
import { evaluateStreak } from "./streak.js";
import { ensureMissionsFresh, renderMissions, claimMission, canSpinToday, spinWheel } from "./missions.js";
import { syncLeaderboardEntry, fetchLeaderboard, findUserRank } from "./leaderboard.js";
import { DAILY_MISSIONS_TEMPLATE, WEEKLY_MISSIONS_TEMPLATE, BADGES } from "./gamification-data.js";
import { CEFR_LEVELS, initials, formatNumber, countryFlagEmoji, showToast } from "./utils.js";

let unsubscribeProfile = null;
let currentUid = null;
let widgetsLoaded = false;

/* ---------------------------------------------------------
   حارس الصفحة: أي صفحة عليها data-page="app" تتطلب تسجيل دخول
--------------------------------------------------------- */
onAuthStateChanged(auth, (user) => {
  const isAppPage = document.body.dataset.page === "app";
  if (!isAppPage) return;

  if (!user) {
    window.location.href = "index.html";
    return;
  }

  initPresence(user.uid);
  currentUid = user.uid;
  evaluateStreak(user.uid);
  listenToProfile(user.uid);
  setupWheelButton(user.uid);
});

function listenToProfile(uid) {
  if (unsubscribeProfile) unsubscribeProfile();

  const userRef = doc(db, "users", uid);
  unsubscribeProfile = onSnapshot(
    userRef,
    (snap) => {
      if (!snap.exists()) return;
      renderProfile(snap.data());
    },
    (err) => {
      console.error("Profile listener error:", err);
      showToast("حدث خطأ أثناء تحميل بياناتك.", "error");
    }
  );
}

function renderProfile(profile) {
  // --- الترحيب والاسم ---
  setText("[data-user-name]", profile.displayName);
  setText("[data-user-username]", `@${profile.username}`);
  setText("[data-user-country]", countryFlagEmoji(profile.countryCode));
  setText("[data-greeting-name]", profile.displayName?.split(" ")[0] || "");

  // --- الصورة الرمزية ---
  document.querySelectorAll("[data-avatar]").forEach((el) => {
    if (profile.photoURL) {
      el.innerHTML = `<img src="${profile.photoURL}" alt="${profile.displayName}" />`;
    } else {
      el.textContent = initials(profile.displayName);
      el.classList.add("avatar-fallback");
    }
  });

  // --- الإحصائيات ---
  setText("[data-stat-xp]", formatNumber(profile.xp));
  setText("[data-stat-coins]", formatNumber(profile.coins));
  setText("[data-stat-stars]", formatNumber(profile.stars));
  setText("[data-stat-streak]", formatNumber(profile.streakCount));
  setText("[data-stat-rank]", profile.globalRank ? `#${formatNumber(profile.globalRank)}` : "—");
  setText("[data-stat-lessons]", formatNumber(profile.lessonsCompleted));
  setText("[data-stat-words]", formatNumber(profile.wordsLearned));
  setText("[data-stat-conversations]", formatNumber(profile.conversationsCompleted));
  setText("[data-stat-tests]", formatNumber(profile.testsCompleted));
  setText("[data-streak-count]", formatNumber(profile.streakCount));

  // --- مسار المستويات ---
  renderLevelPath(profile.level, profile.cefr_progress || {});

  // --- شارة الأدمن إن وُجدت ---
  const adminLink = document.querySelector("[data-admin-link]");
  if (adminLink) adminLink.style.display = profile.role === "admin" ? "flex" : "none";

  // --- حظر الحساب ---
  if (profile.status === "banned") {
    showToast("تم تعليق حسابك من قِبل الإدارة. تواصل مع الدعم للمزيد.", "error", 6000);
  }

  // --- المهام اليومية/الأسبوعية ---
  if (currentUid) {
    ensureMissionsFresh(currentUid, profile); // لو أُعيدت التعبئة، onSnapshot هيستقبل النسخة الجديدة تلقائيًا

    if (profile.dailyMissions) {
      renderMissions("daily-missions-list", DAILY_MISSIONS_TEMPLATE, profile.dailyMissions, profile, (missionId, computed) => {
        claimMission(currentUid, missionId, DAILY_MISSIONS_TEMPLATE, "dailyMissions", { ...profile.dailyMissions, missions: computed });
      });
    }
    if (profile.weeklyMissions) {
      renderMissions("weekly-missions-list", WEEKLY_MISSIONS_TEMPLATE, profile.weeklyMissions, profile, (missionId, computed) => {
        claimMission(currentUid, missionId, WEEKLY_MISSIONS_TEMPLATE, "weeklyMissions", { ...profile.weeklyMissions, missions: computed });
      });
    }
  }

  // --- عدد الإنجازات المفتوحة (يُعرض كملخص في الداشبورد) ---
  const unlockedCount = BADGES.filter((b) => b.condition(profile)).length;
  setText("[data-badges-unlocked]", `${unlockedCount}/${BADGES.length}`);

  // --- المتصدرون: كتابة سطر المستخدم + تحميل الودجت مرة واحدة لكل جلسة ---
  if (currentUid) {
    syncLeaderboardEntry(currentUid, profile);
    if (!widgetsLoaded) {
      widgetsLoaded = true;
      loadWeeklyTopWidget();
      loadGlobalRankWidget(currentUid);
      loadReviewDueCount(currentUid);
    }
  }
}

async function loadWeeklyTopWidget() {
  const container = document.getElementById("weekly-top3");
  if (!container) return;
  try {
    const list = await fetchLeaderboard("weekly", 3);
    if (list.length === 0) {
      container.innerHTML = `<p style="color:var(--sand-500); font-size:var(--text-small);">لسه محدش سجّل نشاط الأسبوع ده.</p>`;
      return;
    }
    container.innerHTML = list.map((entry, i) => `
      <div class="leaderboard-mini-row">
        <span class="rank ${i < 3 ? "gold" : ""}">${i + 1}</span>
        <span class="name">${entry.name}</span>
        <span class="xp">${entry.xp} XP</span>
      </div>`).join("");
  } catch (err) {
    console.error("Weekly leaderboard load failed:", err);
  }
}

async function loadReviewDueCount(uid) {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const dueQuery = query(
      collection(db, "users", uid, "wordProgress"),
      where("nextReviewDate", "<=", today)
    );
    const countSnap = await getCountFromServer(dueQuery);
    const count = countSnap.data().count;

    const chip = document.querySelector("[data-review-due-chip]");
    if (chip && count > 0) {
      chip.textContent = count;
      chip.style.display = "inline-block";
    }
  } catch (err) {
    console.error("Review due count failed:", err);
  }
}

async function loadGlobalRankWidget(uid) {
  try {
    const list = await fetchLeaderboard("allTime", 200);
    const rank = findUserRank(list, uid);
    setText("[data-stat-rank]", rank ? `#${formatNumber(rank)}` : "200+");
  } catch (err) {
    console.error("Rank load failed:", err);
  }

function setupWheelButton(uid) {
  const wheelBtn = document.getElementById("spin-wheel-btn");
  if (!wheelBtn) return;

  canSpinToday(uid).then((canSpin) => {
    if (!canSpin) {
      wheelBtn.textContent = "ارجع بكرة 🔒";
      wheelBtn.disabled = true;
    }
  });

  wheelBtn.addEventListener("click", async () => {
    wheelBtn.disabled = true;
    wheelBtn.textContent = "جاري الدوران... 🎡";
    try {
      const reward = await spinWheel(uid);
      setTimeout(() => {
        showToast(`مبروك! ربحت ${reward.label} 🎉`, "success", 4000);
        wheelBtn.textContent = "ارجع بكرة 🔒";
      }, 900);
    } catch (err) {
      console.error(err);
      showToast("حدث خطأ أثناء تشغيل العجلة.", "error");
      wheelBtn.disabled = false;
      wheelBtn.textContent = "لف العجلة 🎡";
    }
  });
}

function renderLevelPath(currentLevel, progressMap) {
  const container = document.querySelector("[data-level-path]");
  if (!container) return;

  const currentIndex = CEFR_LEVELS.findIndex((l) => l.id === currentLevel);

  container.innerHTML = CEFR_LEVELS.map((level, i) => {
    let stateClass = "";
    let dotContent = level.label;
    if (i < currentIndex) {
      stateClass = "done";
      dotContent = "✓";
    } else if (i === currentIndex) {
      stateClass = "current";
    }
    const pct = progressMap[level.id] || 0;
    return `
      <div class="level-node ${stateClass}" data-level-id="${level.id}" title="${level.label} — ${pct}%">
        <div class="dot">${dotContent}</div>
        <div class="label">${level.label}</div>
      </div>`;
  }).join("");

  const pctHead = document.querySelector("[data-overall-progress]");
  if (pctHead) {
    const overall = Math.round(
      CEFR_LEVELS.reduce((sum, l) => sum + (progressMap[l.id] || 0), 0) / CEFR_LEVELS.length
    );
    pctHead.textContent = `${overall}%`;
  }
}

function setText(selector, value) {
  document.querySelectorAll(selector).forEach((el) => {
    el.textContent = value ?? "";
  });
}

/* ---------------------------------------------------------
   تسجيل الخروج
--------------------------------------------------------- */
document.querySelectorAll("[data-logout]").forEach((btn) => {
  btn.addEventListener("click", async () => {
    try {
      await signOut(auth);
      window.location.href = "index.html";
    } catch (err) {
      showToast("حدث خطأ أثناء تسجيل الخروج.", "error");
    }
  });
});
