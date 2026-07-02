// =========================================================
// ACHIEVEMENTS.JS
// =========================================================

import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { doc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { BADGES } from "./gamification-data.js";
import { initPresence } from "./presence.js";

onAuthStateChanged(auth, (user) => {
  if (!user) {
    window.location.href = "index.html";
    return;
  }
  initPresence(user.uid);
  onSnapshot(doc(db, "users", user.uid), (snap) => {
    if (snap.exists()) renderBadges(snap.data());
  });
});

function renderBadges(profile) {
  const grid = document.getElementById("achievements-grid");
  const summary = document.getElementById("achievements-summary");

  const unlockedCount = BADGES.filter((b) => b.condition(profile)).length;
  summary.textContent = `${unlockedCount} / ${BADGES.length} مفتوحة`;

  grid.innerHTML = BADGES.map((badge) => {
    const unlocked = badge.condition(profile);
    return `
      <div class="glass-panel badge-card ${unlocked ? "unlocked" : ""}">
        <div class="badge-icon">${badge.icon}</div>
        <div class="badge-title">${badge.titleAr}</div>
        <div class="badge-desc">${badge.descAr}</div>
        <div class="badge-status">${unlocked ? "✓ مفتوحة" : "🔒 مقفولة"}</div>
      </div>`;
  }).join("");
}
