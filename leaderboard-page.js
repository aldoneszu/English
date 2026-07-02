// =========================================================
// LEADERBOARD-PAGE.JS — تحكم صفحة المتصدرين الكاملة
// =========================================================

import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { fetchLeaderboard, findUserRank } from "./leaderboard.js";
import { initials, countryFlagEmoji } from "./utils.js";
import { initPresence } from "./presence.js";

let currentUser = null;
let currentProfile = null;
let activePeriod = "weekly";
let activeScope = "global"; // global | country

const periodLabels = { daily: "اليوم", weekly: "الأسبوع", monthly: "الشهر", yearly: "السنة", allTime: "كل الأوقات" };

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.href = "index.html";
    return;
  }
  currentUser = user;
  initPresence(user.uid);

  const snap = await getDoc(doc(db, "users", user.uid));
  currentProfile = snap.exists() ? snap.data() : {};

  setupTabs();
  setupScopeToggle();
  loadAndRender();
});

function setupTabs() {
  document.querySelectorAll("[data-period]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-period]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activePeriod = btn.dataset.period;
      loadAndRender();
    });
  });
}

function setupScopeToggle() {
  document.querySelectorAll("[data-scope]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-scope]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeScope = btn.dataset.scope;
      loadAndRender();
    });
  });
}

async function loadAndRender() {
  const listEl = document.getElementById("lb-list");
  const podiumEl = document.getElementById("lb-podium");
  const bannerEl = document.getElementById("lb-my-rank-banner");
  listEl.innerHTML = `<p style="text-align:center; color:var(--sand-500);">جاري التحميل...</p>`;
  podiumEl.innerHTML = "";

  try {
    let list = await fetchLeaderboard(activePeriod, 200);

    if (activeScope === "country" && currentProfile.countryCode) {
      list = list.filter((entry) => entry.countryCode === currentProfile.countryCode);
    }

    if (list.length === 0) {
      podiumEl.innerHTML = "";
      listEl.innerHTML = `<p style="text-align:center; color:var(--sand-500); padding: var(--space-6) 0;">لا يوجد نشاط مسجّل في هذه الفترة بعد. كن أول من يظهر هنا! 🚀</p>`;
      bannerEl.style.display = "none";
      return;
    }

    renderPodium(list.slice(0, 3));
    renderList(list.slice(3, 50));

    const myRank = findUserRank(list, currentUser.uid);
    bannerEl.style.display = "flex";
    bannerEl.innerHTML = myRank
      ? `<span>ترتيبك في ${periodLabels[activePeriod]}${activeScope === "country" ? " (بلدك)" : ""}</span><span class="row-xp">#${myRank}</span>`
      : `<span>لسه معندكش نشاط كافٍ في هذه الفترة</span><span class="row-xp">—</span>`;
  } catch (err) {
    console.error(err);
    listEl.innerHTML = `<p style="text-align:center; color:var(--coral-400);">حدث خطأ أثناء تحميل الترتيب.</p>`;
  }
}

function renderPodium(top3) {
  const podiumEl = document.getElementById("lb-podium");
  const order = ["second", "first", "third"];
  const medals = { first: "🥇", second: "🥈", third: "🥉" };

  podiumEl.innerHTML = top3.map((entry, i) => {
    const slot = ["first", "second", "third"][i];
    return `
      <div class="podium-slot ${slot}">
        <div class="p-medal">${medals[slot]}</div>
        <div class="p-avatar">${initials(entry.name)}</div>
        <div class="p-name">${entry.name}</div>
        <div class="p-xp">${entry.xp} XP</div>
      </div>`;
  }).join("");
}

function renderList(rest) {
  const listEl = document.getElementById("lb-list");
  if (rest.length === 0) {
    listEl.innerHTML = "";
    return;
  }
  listEl.innerHTML = rest.map((entry, i) => `
    <div class="glass-panel lb-row ${entry.uid === currentUser.uid ? "is-me" : ""}">
      <span class="rank-num">${i + 4}</span>
      <div class="avatar-fallback">${initials(entry.name)}</div>
      <span class="row-name">${entry.name}</span>
      <span class="row-country">${countryFlagEmoji(entry.countryCode)}</span>
      <span class="row-xp">${entry.xp} XP</span>
    </div>`).join("");
}
