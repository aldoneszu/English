# مخطط قاعدة البيانات الكامل

نستخدم **Firestore** للبيانات الهيكلية (منهج، دروس، كلمات) لأنها تدعم queries معقدة وتوسع أفضل لآلاف المستندات،
و **Realtime Database** للبيانات اللحظية (presence, chat, notifications, leaderboard cache) لأنها أسرع وأرخص للـ realtime sync.

---

### `users/{uid}` — حقول إضافية (Leaderboard — أُضيفت في مرحلة 5)
```
{
  periodBaselines: {
    daily:   { date: "2026-07-02", xp: number },
    weekly:  { weekId: "2026-W27", xp: number },
    monthly: { monthId: "2026-07", xp: number },
    yearly:  { year: "2026", xp: number }
  }
}
```
ملاحظة: XP الفترة = `profile.xp` الحالي ناقص `xp` المسجّل في الـ baseline. لو الـ baseline قديم (تاريخ/أسبوع/شهر/سنة مختلفة عن الحالية)، يُعاد ضبطه بقيمة XP الحالية فيصبح XP الفترة = صفر ويبدأ العدّ من جديد.

### `users/{uid}` — حقول إضافية (Gamification — أُضيفت في مرحلة 4)
```
{
  ...الحقول الأساسية السابقة...
  dailyMissions: {
    date: string,              // "2026-07-02"
    baseline: { lessonsCompleted, wordsLearned, testsCompleted },
    missions: [{ id, progress, completed, claimed }]
  },
  weeklyMissions: {
    weekId: string,             // "2026-W27"
    baseline: { lessonsCompleted, wordsLearned, testsCompleted },
    missions: [{ id, progress, completed, claimed }]
  },
  lastWheelSpinDate: string     // "2026-07-02" — يمنع أكثر من دورة يوميًا
}
```

### `users/{uid}/wordProgress/{wordId}`  (لنظام Spaced Repetition)
```
{
  status: "new" | "learning" | "mastered",
  timesCorrect: number,
  timesWrong: number,
  lastReviewed: timestamp,
  nextReviewDate: string   // "2026-07-05" — يُعاد عرضها في هذا التاريخ إذا لم تُتقن بعد
}
```

### `users/{uid}/dialogueProgress/{dialogueId}`  (المحادثات — أُضيفت في مرحلة 7)
```
{ status: "notStarted" | "completed", shadowingAttempts: number, completedAt: timestamp }
```

### `users/{uid}/lessonProgress/{lessonId}`
```
{ status: "notStarted" | "inProgress" | "completed", score: number, completedAt: timestamp }
```

---

## Firestore Collections

### `users/{uid}`
```
{
  username: string (unique, lowercase index),
  displayName: string,
  email: string,
  photoURL: string,
  countryCode: string,        // "EG", "SA" ...
  level: string,               // "PreA1" | "A1" | ... | "C2"
  cefr_progress: { A1: 0-100, A2: 0-100, ... },
  xp: number,
  coins: number,
  stars: number,
  streakCount: number,
  lastActiveDate: string,      // "2026-07-01"
  lessonsCompleted: number,
  wordsLearned: number,
  conversationsCompleted: number,
  testsCompleted: number,
  globalRank: number,          // cached, recalculated by cloud function / admin job
  localRank: number,
  badges: string[],            // badge ids
  role: "user" | "moderator" | "admin",
  status: "active" | "banned",
  createdAt: timestamp
}
```

### `levels/{levelId}`  e.g. "PreA1", "A1"...
```
{
  order: number,
  titleAr: string,
  titleEn: string,
  description: string,
  unitsCount: number,
  unlockRequirement: { previousLevelPercent: number }
}
```

### `levels/{levelId}/units/{unitId}`
```
{
  order: number,
  titleAr, titleEn,
  skills: ["vocabulary","grammar","listening","speaking","reading",
           "writing","pronunciation","conversation","expressions",
           "idioms","phrasalVerbs","slang"]
}
```

### `levels/{levelId}/units/{unitId}/lessons/{lessonId}`
```
{
  order: number,
  type: "vocabulary"|"grammar"|"listening"|"speaking"|"reading"|"writing"
        |"pronunciation"|"conversation"|"expressions"|"idioms"
        |"phrasalVerbs"|"slang"|"shadowing"|"dictation"|"translation"
        |"revision"|"weeklyReview"|"monthlyReview"|"finalExam",
  titleAr, titleEn,
  explanationAr: string,       // شرح مبسط بالعربي
  examples: [{ en, ar }],
  mediaRefs: { images: [], audio: [] },
  xpReward: number,
  wordIds: string[],           // ref -> words collection
  exerciseIds: string[],
  quizId: string
}
```

### `words/{wordId}`
```
{
  english: string,
  partOfSpeech: string,        // noun/verb/adjective...
  meaningAr: string,
  pronunciationAr: string,     // "بيوتِفُل"
  ipa: string,                 // /ˈbjuːtɪfəl/
  audioURL: string,
  exampleEn: string,
  exampleAr: string,
  usageNotes: { when: string, avoidWhen: string },
  synonyms: string[],
  antonyms: string[],
  imageURL: string,
  level: string,                // CEFR tag
  tags: string[]                // "americanEnglish","business","travel"...
}
```

### `exercises/{exerciseId}`
```
{ lessonId, type: "mcq"|"fillBlank"|"matching"|"listening"|"speaking"|"translation",
  promptEn, promptAr, options: [], correctAnswer, audioURL }
```

### `quizzes/{quizId}`
```
{ lessonId | unitId | levelId, type: "lesson"|"unit"|"level"|"speed"|"listening"
  |"pronunciation"|"writing"|"translation"|"conversation"|"finalExam"|"IELTS"|"TOEFL",
  questionIds: [], passingScore: number, timeLimitSec: number }
```

### `dialogues/{dialogueId}`  (المحادثات الواقعية)
```
{ scenario: "airport"|"restaurant"|"university"|"school"|"work"|"street"
           |"hotel"|"hospital"|"police"|"travel"|"interview"|"friendship"
           |"love"|"dailyLife",
  level: string, lines: [{ speaker, en, ar, audioURL }] }
```

### `achievements/{achievementId}` , `badges/{badgeId}`
```
{ titleAr, iconURL, condition: { type: "streak"|"xp"|"lessonsCompleted"|..., value } }
```

### `challenges/{challengeId}`
```
{ fromUid, toUid, type: "vocabulary"|"grammar"|"listening"|"speed"|"translation",
  status: "pending"|"active"|"completed", scoreFrom, scoreTo, createdAt }
```

### `reports/{reportId}`
```
{ reportedBy, targetUid|targetMessageId, reason, status: "open"|"resolved" }
```

---

## Realtime Database Tree

```
/presence/{uid}: { state: "online"|"offline", lastChanged }
/typing/{chatId}/{uid}: boolean
/globalChat/{messageId}: { uid, name, text, ts }
/privateChats/{chatId}/{messageId}: { uid, text, ts, seen }
/friends/{uid}/{friendUid}: true
/notifications/{uid}/{notificationId}: { type, payload, read, ts }
/leaderboardCache/{period}/{uid}: { name, countryCode, photoURL, xp, allTimeXp }
   // period: "daily" | "weekly" | "monthly" | "yearly" | "allTime"
   // xp هنا = XP الفترة فقط (وليس الإجمالي) لكل period عدا allTime
   // يُكتب هذا المسار من طرف كل مستخدم لنفسه (self-write pattern) كلما تغيّرت بياناته،
   // لأنه لا يوجد Backend/Cloud Functions في هذه المرحلة لحساب الترتيب مركزيًا
/adminBroadcast/{id}: { text, ts, target: "all"|uid }
```

## Firebase Security Rules (مبدئي — يُستكمل بالتفصيل في مرحلة الأمان النهائية)
- `users/{uid}`: قراءة عامة للبيانات العامة (username, xp, rank)، كتابة فقط لصاحب الحساب أو admin.
- `levels/**`, `words/**`, `exercises/**`, `quizzes/**`: قراءة للجميع، كتابة فقط لـ admin/moderator.
- RTDB `globalChat`, `privateChats`: كتابة فقط للمستخدم المسجل ولنفس محادثته، ومنع تعديل رسائل الآخرين.
- منع أي كتابة مباشرة على `xp/coins/stars` من العميل إلا عبر تحقق من شرط منطقي في الـ rule (منع الغش) — يُستكمل بـ Cloud Functions لاحقًا لحساب النقاط بأمان.
