// =========================================================
// WORD-CARD.JS — مكوّن بطاقة الكلمة المشترك
// يُستخدم في lesson.js وreview.js لضمان نفس الشكل والسلوك في كل مكان
// =========================================================

export function wordCardHTML(word) {
  return `
    <div class="glass-panel word-card">
      <span class="pos-tag">${word.partOfSpeech || ""}</span>
      <div class="english-word">${word.english}</div>
      <div class="ipa">${word.ipa || ""}</div>
      <button class="pronounce-btn" id="pronounce-btn" title="استمع للنطق">🔊</button>
      <div class="pronunciation-ar">${word.pronunciationAr}</div>
      <div class="meaning-ar">${word.meaningAr}</div>

      <div class="example-box">
        <div class="en">${word.exampleEn}</div>
        <div class="ar">${word.exampleAr}</div>
      </div>

      ${word.usageNotes ? `
      <div class="usage-notes">
        <div class="box when"><b>✓ استخدمها:</b> ${word.usageNotes.when || "—"}</div>
        <div class="box avoid"><b>✗ تجنبها:</b> ${word.usageNotes.avoidWhen || "—"}</div>
      </div>` : ""}

      ${(word.synonyms?.length || word.antonyms?.length) ? `
      <div class="syn-ant">
        ${word.synonyms?.length ? `<span><b>مرادفات:</b> ${word.synonyms.join(", ")}</span>` : ""}
        ${word.antonyms?.length ? `<span><b>عكسها:</b> ${word.antonyms.join(", ")}</span>` : ""}
      </div>` : ""}

      <div class="review-actions">
        <button class="btn-dont-know" id="dont-know-btn">لسه محتاج مراجعة 🔁</button>
        <button class="btn-know" id="know-btn">أنا فاهمها ✅</button>
      </div>
    </div>
  `;
}

export function pronounce(text) {
  if (!("speechSynthesis" in window)) return;
  const btn = document.getElementById("pronounce-btn");
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  utterance.rate = 0.9;
  btn?.classList.add("playing");
  utterance.onend = () => btn?.classList.remove("playing");
  window.speechSynthesis.speak(utterance);
}

/**
 * يعرض بطاقة كلمة داخل عنصر معيّن، ويربط أزرار النطق/المعرفة بدوال الرجوع (callbacks).
 */
export function renderWordCard(containerEl, word, { onKnow, onDontKnow }) {
  containerEl.innerHTML = wordCardHTML(word);

  document.getElementById("pronounce-btn").addEventListener("click", () => pronounce(word.english));
  document.getElementById("know-btn").addEventListener("click", () => onKnow(word));
  document.getElementById("dont-know-btn").addEventListener("click", () => onDontKnow(word));

  pronounce(word.english); // نطق تلقائي عند الظهور
}
