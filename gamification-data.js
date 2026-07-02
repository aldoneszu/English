// =========================================================
// GAMIFICATION-DATA.JS — تعريفات الإنجازات والمهام (ثابتة، تُقرأ محليًا)
// =========================================================

// كل شارة لها شرط تحقّق (دالة تستقبل بيانات البروفايل وترجع true/false)
export const BADGES = [
  { id: "first_lesson", titleAr: "أول خطوة", descAr: "أكمل أول درس لك", icon: "🎯", condition: (p) => p.lessonsCompleted >= 1 },
  { id: "words_25", titleAr: "جامع الكلمات", descAr: "تعلّم 25 كلمة", icon: "📚", condition: (p) => p.wordsLearned >= 25 },
  { id: "words_100", titleAr: "خزينة الكلمات", descAr: "تعلّم 100 كلمة", icon: "🗂️", condition: (p) => p.wordsLearned >= 100 },
  { id: "streak_3", titleAr: "بداية قوية", descAr: "3 أيام متتالية", icon: "🔥", condition: (p) => p.streakCount >= 3 },
  { id: "streak_7", titleAr: "أسبوع كامل", descAr: "7 أيام متتالية", icon: "🔥", condition: (p) => p.streakCount >= 7 },
  { id: "streak_30", titleAr: "شهر التزام", descAr: "30 يومًا متتاليًا", icon: "🏅", condition: (p) => p.streakCount >= 30 },
  { id: "xp_100", titleAr: "أول 100", descAr: "اجمع 100 XP", icon: "⚡", condition: (p) => p.xp >= 100 },
  { id: "xp_500", titleAr: "محارب الخبرة", descAr: "اجمع 500 XP", icon: "⚡", condition: (p) => p.xp >= 500 },
  { id: "xp_2000", titleAr: "أسطورة XP", descAr: "اجمع 2000 XP", icon: "🌟", condition: (p) => p.xp >= 2000 },
  { id: "tests_5", titleAr: "خبير الاختبارات", descAr: "أنهِ 5 اختبارات", icon: "📝", condition: (p) => p.testsCompleted >= 5 },
  { id: "lessons_10", titleAr: "طالب مجتهد", descAr: "أكمل 10 دروس", icon: "📘", condition: (p) => p.lessonsCompleted >= 10 }
];

// المهام اليومية (تُعاد تعبئتها كل يوم جديد)
export const DAILY_MISSIONS_TEMPLATE = [
  { id: "daily_lesson", titleAr: "أكمل درسًا واحدًا اليوم", statKey: "lessonsCompleted", target: 1, xpReward: 10, coinsReward: 5, icon: "📘" },
  { id: "daily_words", titleAr: "تعلّم 5 كلمات جديدة", statKey: "wordsLearned", target: 5, xpReward: 10, coinsReward: 5, icon: "🔤" },
  { id: "daily_quiz", titleAr: "أنهِ اختبارًا واحدًا", statKey: "testsCompleted", target: 1, xpReward: 15, coinsReward: 8, icon: "📝" }
];

// المهام الأسبوعية (تُعاد تعبئتها كل أسبوع جديد)
export const WEEKLY_MISSIONS_TEMPLATE = [
  { id: "weekly_lessons", titleAr: "أكمل 5 دروس هذا الأسبوع", statKey: "lessonsCompleted", target: 5, xpReward: 60, coinsReward: 30, icon: "📚" },
  { id: "weekly_words", titleAr: "تعلّم 30 كلمة جديدة", statKey: "wordsLearned", target: 30, xpReward: 60, coinsReward: 30, icon: "🔤" },
  { id: "weekly_streak", titleAr: "حافظ على نشاطك 5 أيام", statKey: "streakCount", target: 5, xpReward: 50, coinsReward: 25, icon: "🔥", isStreakGoal: true }
];

// جوائز عجلة الحظ (تُختار عشوائيًا مع أوزان مختلفة)
export const WHEEL_REWARDS = [
  { label: "10 عملة", type: "coins", value: 10, weight: 30 },
  { label: "25 عملة", type: "coins", value: 25, weight: 20 },
  { label: "5 XP", type: "xp", value: 5, weight: 25 },
  { label: "15 XP", type: "xp", value: 15, weight: 15 },
  { label: "50 عملة!", type: "coins", value: 50, weight: 7 },
  { label: "30 XP الكبرى!", type: "xp", value: 30, weight: 3 }
];

export function getISOWeekId(date = new Date()) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export function pickWeightedReward() {
  const totalWeight = WHEEL_REWARDS.reduce((sum, r) => sum + r.weight, 0);
  let rand = Math.random() * totalWeight;
  for (const reward of WHEEL_REWARDS) {
    if (rand < reward.weight) return reward;
    rand -= reward.weight;
  }
  return WHEEL_REWARDS[0];
}
