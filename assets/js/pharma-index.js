/* ==========================================================================
   Pharmacology Study Library — Portal Aggregator (pharma-index.js)
   Aggregates localStorage mastery & quiz stats against static PHARMA_META
   ========================================================================== */
(function () {
  "use strict";

  const MASTERY_KEY = "pharma_v1_mastery";
  const QUIZ_KEY = "pharma_v1_quiz";

  function initPortal() {
    const core = window.PharmaCore;
    const meta = window.PHARMA_META || { chapters: {}, blocks: {} };
    const masteryStore = core ? core.safeGetJSON(MASTERY_KEY, {}) : {};
    const quizStore = core ? core.safeGetJSON(QUIZ_KEY, {}) : {};
    const attempts = quizStore && quizStore.attempts && typeof quizStore.attempts === "object" && !Array.isArray(quizStore.attempts) ? quizStore.attempts : {};
    const wrongList = Array.isArray(quizStore && quizStore.wrong) ? quizStore.wrong : [];
    const favList = Array.isArray(quizStore && quizStore.favorites) ? quizStore.favorites : [];

    const chaptersMeta = meta.chapters || {};
    const blocksMeta = meta.blocks || {};

    let globalMasteryDone = 0;
    let globalMasteryTotal = 0;
    let globalQuizTotal = 0;

    Object.keys(chaptersMeta).forEach(function (chId) {
      const chInfo = chaptersMeta[chId] || {};
      const domCard = document.querySelector("[data-chapter-card='" + chId + "']");
      const domTotal = domCard ? Number(domCard.getAttribute("data-mastery-total") || 0) : 0;
      const total = Number(chInfo.mastery_total || domTotal || 0);
      const qTotal = Number(chInfo.question_count || (domCard ? domCard.getAttribute("data-question-count") : 0) || 0);

      const saved = masteryStore[chId] && typeof masteryStore[chId] === "object" && !Array.isArray(masteryStore[chId]) ? masteryStore[chId] : null;
      const done = saved && Array.isArray(saved.checked) ? Math.min(saved.checked.length, total || saved.checked.length) : 0;

      globalMasteryDone += done;
      globalMasteryTotal += total;
      globalQuizTotal += qTotal;

      // Per-chapter quiz stats
      let chQuizDone = 0;
      let chQuizOk = 0;
      Object.keys(attempts).forEach(function (qid) {
        const att = attempts[qid];
        if (att && att.chapter === chId && Array.isArray(att.selected) && att.selected.length > 0) {
          chQuizDone += 1;
          if (att.correct) chQuizOk += 1;
        }
      });

      if (domCard) {
        const pct = total ? Math.round((done / total) * 100) : 0;
        const mText = domCard.querySelector("[data-ch-mastery-text]");
        const mBar = domCard.querySelector("[data-ch-mastery-bar]");
        const qText = domCard.querySelector("[data-ch-quiz-text]");
        if (mText) mText.textContent = "要点掌握 " + done + " / " + total + " (" + pct + "%)";
        if (mBar) mBar.style.width = pct + "%";
        if (qText) {
          const acc = chQuizDone ? Math.round((chQuizOk / chQuizDone) * 100) + "%" : "—";
          qText.textContent = "刷题 " + chQuizDone + " / " + qTotal + " · 正确率 " + acc;
        }
      }
    });

    // Global quiz stats
    let globalDone = 0;
    let globalCorrect = 0;
    Object.keys(attempts).forEach(function (qid) {
      const att = attempts[qid];
      if (att && Array.isArray(att.selected) && att.selected.length > 0) {
        globalDone += 1;
        if (att.correct) globalCorrect += 1;
      }
    });

    const mPct = globalMasteryTotal ? Math.round((globalMasteryDone / globalMasteryTotal) * 100) : 0;
    const accPct = globalDone ? Math.round((globalCorrect / globalDone) * 100) + "%" : "—";

    document.querySelectorAll("[data-global-mastery-text]").forEach(function (el) {
      el.textContent = globalMasteryDone + " / " + globalMasteryTotal + " (" + mPct + "%)";
    });
    document.querySelectorAll("[data-global-mastery-bar]").forEach(function (el) {
      el.style.width = mPct + "%";
    });
    document.querySelectorAll("[data-global-quiz-text]").forEach(function (el) {
      el.textContent = globalDone + " / " + globalQuizTotal;
    });
    document.querySelectorAll("[data-global-accuracy-text]").forEach(function (el) {
      el.textContent = accPct;
    });
    document.querySelectorAll("[data-global-wrong-text]").forEach(function (el) {
      el.textContent = String(wrongList.length);
    });
    document.querySelectorAll("[data-global-fav-text]").forEach(function (el) {
      el.textContent = String(favList.length);
    });

    // Per-bank progress
    Object.keys(blocksMeta).forEach(function (bankId) {
      const bInfo = blocksMeta[bankId] || {};
      const bCard = document.querySelector("[data-bank-card='" + bankId + "']");
      const bTotal = Number(bInfo.question_count || (bCard ? bCard.getAttribute("data-question-count") : 0) || 0);
      let bDone = 0;
      let bOk = 0;
      Object.keys(attempts).forEach(function (qid) {
        const att = attempts[qid];
        if (att && (att.bank === bankId || qid.indexOf(bankId + "-") === 0) && Array.isArray(att.selected) && att.selected.length > 0) {
          bDone += 1;
          if (att.correct) bOk += 1;
        }
      });
      if (bCard) {
        const bPct = bTotal ? Math.round((bDone / bTotal) * 100) : 0;
        const bAcc = bDone ? Math.round((bOk / bDone) * 100) + "%" : "—";
        const bText = bCard.querySelector("[data-bank-progress-text]");
        const bBar = bCard.querySelector("[data-bank-progress-bar]");
        if (bText) bText.textContent = "已做 " + bDone + " / " + bTotal + " · 正确率 " + bAcc;
        if (bBar) bBar.style.width = bPct + "%";
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initPortal);
  } else {
    initPortal();
  }
})();
