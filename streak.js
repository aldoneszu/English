// =========================================================
// STREAK.JS — حساب الأيام المتتالية الحقيقي
// يُستدعى مرة واحدة عند بداية كل جلسة (فتح الداشبورد)
// =========================================================

import { db } from "./firebase-config.js";
import { doc, getDoc, updateDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

function todayString() {
  return new Date().toISOString().slice(0, 10);
}

function yesterdayString() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

/**
 * يفحص lastActiveDate المخزّن ويحدّث streakCount حسب المنطق الحقيقي:
 * - نفس اليوم: لا تغيير (المستخدم فتح المنصة أكثر من مرة في نفس اليوم)
 * - الأمس: streak += 1 (استمرارية)
 * - أي فجوة أكبر: streak = 1 (انكسر التتابع، يبدأ من جديد)
 * - أول مرة: streak = 1
 */
export async function evaluateStreak(uid) {
  try {
    const userRef = doc(db, "users", uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) return;

    const data = snap.data();
    const today = todayString();
    const yesterday = yesterdayString();
    const lastActive = data.lastActiveDate;

    if (lastActive === today) {
      return; // بالفعل نشط اليوم، لا تغيير
    }

    let newStreak;
    if (lastActive === yesterday) {
      newStreak = (data.streakCount || 0) + 1;
    } else {
      newStreak = 1; // أول نشاط أو انقطاع
    }

    await updateDoc(userRef, {
      streakCount: newStreak,
      lastActiveDate: today
    });
  } catch (err) {
    console.error("Streak evaluation failed:", err);
  }
}
