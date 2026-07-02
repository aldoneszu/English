// =========================================================
// MISSIONS.JS — المهام اليومية/الأسبوعية + عجلة الحظ
// =========================================================

import { db } from "./firebase-config.js";
import { doc, getDoc, updateDoc, increment } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import {
  DAILY_MISSIONS_TEMPLATE,
  WEEKLY_MISSIONS_TEMPLATE,
  WHEEL_REWARDS,
  getISOWeekId,
  pickWeightedReward
} from "./gamification-data.js";
import { showToast } from "./utils.js";

function todayString() {
  return new Date().toISOString().slice(0, 10);
}

function snapshotBaseline(profile) {
  return {
    lessonsCompleted: profile.lessonsCompleted || 0,
    wordsLearned: profile.wordsLearned || 0,
    testsCompleted: profile.testsCompleted || 0,
    streakCount: profile.streakCount || 0
  };
}

/**
 * يتأكد أن المهام اليومية/الأسبوعية محدَّثة لليوم/الأسبوع الحالي.
 * لو قديمة أو غير موجودة، يعيد تعبئتها بـ baseline جديد من الإحصائيات الحالية.
 */
export async function ensureMissionsFresh(uid, profile) {
  const userRef = doc(db, "users", uid);
  const today = todayString();
  const weekId = getISOWeekId();
  const updates = {};

  if (!profile.dailyMissions || profile.dailyMissions.date !== today) {
    updates.dailyMissions = {
      date: today,
      baseline: snapshotBaseline(profile),
      missions: DAILY_MISSIONS_TEMPLATE.map((m) => ({ id: m.id, progress: 0, completed: false, claimed: false }))
    };
  }

  if (!profile.weeklyMissions || profile.weeklyMissions.weekId !== weekId) {
    updates.weeklyMissions = {
      weekId,
      baseline: snapshotBaseline(profile),
      missions: WEEKLY_MISSIONS_TEMPLATE.map((m) => ({ id: m.id, progress: 0, completed: false, claimed: false }))
    };
  }

  if (Object.keys(updates).length > 0) {
    await updateDoc(userRef, updates);
    return true; // تم التحديث — سيصل التغيير عبر onSnapshot تلقائيًا
  }
  return false;
}

function computeMissionProgress(template, missionsState, profile) {
  const baseline = missionsState.baseline || {};
  return missionsState.missions.map((state) => {
    const def = template.find((t) => t.id === state.id);
    if (!def) return state;
    const currentValue = def.isStreakGoal
      ? (profile.streakCount || 0)
      : (profile[def.statKey] || 0) - (baseline[def.statKey] || 0);
    const progress = Math.max(0, Math.min(def.target, currentValue));
    return { ...state, progress, completed: progress >= def.target || state.completed };
  });
}

export function renderMissions(containerId, template, missionsState, profile, onClaim) {
  const container = document.getElementById(containerId);
  if (!container || !missionsState) return;

  const computed = computeMissionProgress(template, missionsState, profile);

  container.innerHTML = computed.map((state) => {
    const def = template.find((t) => t.id === state.id);
    if (!def) return "";
    const pct = Math.round((state.progress / def.target) * 100);
    const claimable = state.completed && !state.claimed;
    return `
      <div class="mission-row ${state.claimed ? "claimed" : ""}">
        <div class="mission-icon">${def.icon}</div>
        <div class="mission-info">
          <div class="mission-title">${def.titleAr}</div>
          <div class="mission-bar"><span style="width:${pct}%;"></span></div>
          <div class="mission-progress-text">${state.progress}/${def.target}</div>
        </div>
        <button class="mission-claim-btn ${claimable ? "ready" : ""}" data-mission-id="${def.id}" ${!claimable ? "disabled" : ""}>
          ${state.claimed ? "✓" : claimable ? "استلم" : `+${def.xpReward}XP`}
        </button>
      </div>`;
  }).join("");

  container.querySelectorAll(".mission-claim-btn.ready").forEach((btn) => {
    btn.addEventListener("click", () => onClaim(btn.dataset.missionId, computed));
  });
}

export async function claimMission(uid, missionId, template, missionsField, missionsState) {
  const def = template.find((t) => t.id === missionId);
  if (!def) return;

  const updatedMissions = missionsState.missions.map((m) =>
    m.id === missionId ? { ...m, claimed: true } : m
  );

  const userRef = doc(db, "users", uid);
  await updateDoc(userRef, {
    [`${missionsField}.missions`]: updatedMissions,
    xp: increment(def.xpReward),
    coins: increment(def.coinsReward)
  });

  showToast(`+${def.xpReward} XP و +${def.coinsReward} عملة!`, "success");
}

/* ---------------------------------------------------------
   عجلة الحظ
--------------------------------------------------------- */
export async function canSpinToday(uid) {
  const snap = await getDoc(doc(db, "users", uid));
  const data = snap.data();
  return data?.lastWheelSpinDate !== todayString();
}

export async function spinWheel(uid) {
  const reward = pickWeightedReward();
  const userRef = doc(db, "users", uid);
  const updatePayload = { lastWheelSpinDate: todayString() };
  if (reward.type === "coins") updatePayload.coins = increment(reward.value);
  if (reward.type === "xp") updatePayload.xp = increment(reward.value);

  await updateDoc(userRef, updatePayload);
  return reward;
}

export { WHEEL_REWARDS };
