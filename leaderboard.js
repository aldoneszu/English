// =========================================================
// LEADERBOARD.JS — نظام المتصدرين (يومي/أسبوعي/شهري/سنوي/كل الأوقات)
// بدون Backend مركزي: كل مستخدم يكتب سطره الخاص في RTDB كلما تغيّرت بياناته (self-write pattern)
// =========================================================

import { db, rtdb } from "./firebase-config.js";
import { doc, updateDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import {
  ref,
  set,
  query,
  orderByChild,
  limitToLast,
  get
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";
import { getISOWeekId } from "./gamification-data.js";

function todayString() { return new Date().toISOString().slice(0, 10); }
function monthId() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; }
function yearId() { return String(new Date().getFullYear()); }

/**
 * يتأكد أن الـ baselines الخاصة بكل فترة محدَّثة، وإلا يعيد ضبطها (يبدأ عدّ الفترة من جديد).
 * يرجّع كائن periodBaselines المحدَّث (سواء اتغيّر أو لأ).
 */
export async function ensurePeriodBaselines(uid, profile) {
  const today = todayString();
  const weekId = getISOWeekId();
  const mId = monthId();
  const yId = yearId();
  const currentXp = profile.xp || 0;

  const existing = profile.periodBaselines || {};
  const updated = {};
  let changed = false;

  if (existing.daily?.date !== today) { updated.daily = { date: today, xp: currentXp }; changed = true; }
  if (existing.weekly?.weekId !== weekId) { updated.weekly = { weekId, xp: currentXp }; changed = true; }
  if (existing.monthly?.monthId !== mId) { updated.monthly = { monthId: mId, xp: currentXp }; changed = true; }
  if (existing.yearly?.year !== yId) { updated.yearly = { year: yId, xp: currentXp }; changed = true; }

  if (changed) {
    await updateDoc(doc(db, "users", uid), { periodBaselines: { ...existing, ...updated } });
  }

  return { ...existing, ...updated };
}

/**
 * يكتب سطر المستخدم الحالي في كل مسارات الـ leaderboard المناسبة (self-write).
 */
export async function syncLeaderboardEntry(uid, profile) {
  const baselines = await ensurePeriodBaselines(uid, profile);
  const currentXp = profile.xp || 0;

  const entryBase = {
    name: profile.displayName || profile.username || "مستخدم",
    countryCode: profile.countryCode || "",
    photoURL: profile.photoURL || ""
  };

  const writes = [
    set(ref(rtdb, `leaderboardCache/allTime/${uid}`), { ...entryBase, xp: currentXp, allTimeXp: currentXp }),
    set(ref(rtdb, `leaderboardCache/daily/${uid}`), { ...entryBase, xp: Math.max(0, currentXp - (baselines.daily?.xp || 0)), allTimeXp: currentXp }),
    set(ref(rtdb, `leaderboardCache/weekly/${uid}`), { ...entryBase, xp: Math.max(0, currentXp - (baselines.weekly?.xp || 0)), allTimeXp: currentXp }),
    set(ref(rtdb, `leaderboardCache/monthly/${uid}`), { ...entryBase, xp: Math.max(0, currentXp - (baselines.monthly?.xp || 0)), allTimeXp: currentXp }),
    set(ref(rtdb, `leaderboardCache/yearly/${uid}`), { ...entryBase, xp: Math.max(0, currentXp - (baselines.yearly?.xp || 0)), allTimeXp: currentXp })
  ];

  await Promise.all(writes).catch((err) => console.error("Leaderboard sync failed:", err));
}

/**
 * يجلب أعلى N مستخدم في فترة معيّنة، مرتّبين تنازليًا حسب XP الفترة.
 */
export async function fetchLeaderboard(period = "allTime", limitCount = 100) {
  const leaderboardRef = query(ref(rtdb, `leaderboardCache/${period}`), orderByChild("xp"), limitToLast(limitCount));
  const snap = await get(leaderboardRef);
  if (!snap.exists()) return [];

  const list = [];
  snap.forEach((child) => {
    list.push({ uid: child.key, ...child.val() });
  });

  return list.sort((a, b) => b.xp - a.xp); // RTDB يرجّعها تصاعديًا، نعكسها
}

/**
 * يحسب ترتيب مستخدم معيّن داخل قائمة مجلوبة بالفعل. لو مش موجود، يرجّع null.
 */
export function findUserRank(list, uid) {
  const index = list.findIndex((entry) => entry.uid === uid);
  return index === -1 ? null : index + 1;
}
