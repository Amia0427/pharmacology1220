/* ==========================================================================
   Pharmacology Study Library — Question Bank Engine (pharma-bank.js)
   Handles: A1/A2 Radio, X Multi-select, CASE vignettes, Instant Grading,
            Wrongbook & Favorites Persistence, Retry-Wrong Mode, Filters.
   ========================================================================== */
(function () {
  "use strict";

  const QUIZ_KEY = "pharma_v1_quiz";
  const OPTION_KEYS = "ABCDE";

  function loadQuizState(core) {
    const raw = core ? core.safeGetJSON(QUIZ_KEY, null) : null;
    const state = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    if (!state.attempts || typeof state.attempts !== "object" || Array.isArray(state.attempts)) state.attempts = {};
    if (!Array.isArray(state.wrong)) state.wrong = [];
    if (!Array.isArray(state.favorites)) state.favorites = [];
    return state;
  }

  function saveQuizState(core, state) {
    if (core) core.safeSetJSON(QUIZ_KEY, state);
  }

  function parseAnswerList(attr) {
    return (attr || "")
      .split(",")
      .map(function (s) { return s.trim().toUpperCase(); })
      .filter(Boolean)
      .sort();
  }

  function arraysEqual(a, b) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) {
      if (a[i] !== b[i]) return false;
    }
    return true;
  }

  function initBank() {
    const bankId = document.documentElement.dataset.bankId;
    const cards = Array.prototype.slice.call(document.querySelectorAll("article.question-card[data-question-id]"));
    if (!bankId || !cards.length) return;

    const core = window.PharmaCore;
    let state = loadQuizState(core);
    const cardIds = new Set(cards.map(function (c) { return c.getAttribute("data-question-id"); }));

    const filterChapter = document.querySelector("[data-filter-chapter]");
    const filterType = document.querySelector("[data-filter-type]");
    const filterProv = document.querySelector("[data-filter-provenance]");
    const filterWrong = document.querySelector("[data-filter-wrong]");
    const filterFav = document.querySelector("[data-filter-fav]");
    const retryWrongToggle = document.querySelector("[data-retry-wrong-mode]");
    const clearBankBtn = document.querySelector("[data-bank-clear]");
    const emptyNotice = document.querySelector("[data-filter-empty]");

    function updateDashboard() {
      let done = 0;
      let correctCount = 0;
      let wrongCount = 0;
      let favCount = 0;
      const wrongSet = new Set(state.wrong);
      const favSet = new Set(state.favorites);

      cards.forEach(function (card) {
        const qid = card.getAttribute("data-question-id");
        const att = state.attempts[qid];
        if (att && Array.isArray(att.selected) && att.selected.length > 0) {
          done += 1;
          if (att.correct) correctCount += 1;
        }
        if (wrongSet.has(qid)) wrongCount += 1;
        if (favSet.has(qid)) favCount += 1;
      });

      const acc = done ? Math.round((correctCount / done) * 100) : 0;
      const pct = cards.length ? Math.round((done / cards.length) * 100) : 0;

      document.querySelectorAll("[data-bank-answered]").forEach(function (el) {
        el.textContent = done + " / " + cards.length;
      });
      document.querySelectorAll("[data-bank-accuracy]").forEach(function (el) {
        el.textContent = done ? acc + "%" : "—";
      });
      document.querySelectorAll("[data-bank-wrong-count]").forEach(function (el) {
        el.textContent = String(wrongCount);
      });
      document.querySelectorAll("[data-bank-fav-count]").forEach(function (el) {
        el.textContent = String(favCount);
      });
      document.querySelectorAll("[data-bank-progress-bar]").forEach(function (el) {
        el.style.width = pct + "%";
      });
    }

    function applyVisualGrade(card, selectedList, isCorrect, openDrawer) {
      const expected = parseAnswerList(card.getAttribute("data-answer"));
      const expectedSet = new Set(expected);
      const order = card.dataset.optionOrder || OPTION_KEYS;
      const selectedSet = new Set(selectedList.map(function (key) {
        return OPTION_KEYS[order.indexOf(key)];
      }));

      card.setAttribute("data-graded", "true");
      card.setAttribute("data-correct", isCorrect ? "true" : "false");

      card.querySelectorAll(".q-option").forEach(function (optLabel) {
        const input = optLabel.querySelector("input");
        const val = input ? input.value.toUpperCase() : "";
        if (input) {
          input.checked = selectedSet.has(val);
          input.disabled = true;
        }
        optLabel.classList.remove("is-correct", "is-wrong", "is-missed");
        if (expectedSet.has(val) && selectedSet.has(val)) {
          optLabel.classList.add("is-correct");
        } else if (!expectedSet.has(val) && selectedSet.has(val)) {
          optLabel.classList.add("is-wrong");
        } else if (expectedSet.has(val) && !selectedSet.has(val)) {
          optLabel.classList.add("is-missed");
        }
      });

      const verdict = card.querySelector("[data-q-verdict]");
      if (verdict) {
        verdict.textContent = isCorrect
          ? "✓ 回答正确（答案：" + expected.join("") + "）"
          : "✕ 回答错误（正确答案：" + expected.join("") + "）";
        verdict.className = "q-verdict " + (isCorrect ? "is-ok" : "is-err");
      }

      const submitBtn = card.querySelector("[data-q-submit]");
      if (submitBtn) submitBtn.hidden = true;

      const resetBtn = card.querySelector("[data-q-reset]");
      if (resetBtn) resetBtn.hidden = false;

      if (openDrawer) {
        const drawer = card.querySelector(".q-explain-drawer");
        if (drawer) drawer.open = true;
      }
    }

    function clearCardUI(card) {
      card.removeAttribute("data-graded");
      card.removeAttribute("data-correct");
      card.querySelectorAll(".q-option").forEach(function (optLabel) {
        const input = optLabel.querySelector("input");
        if (input) {
          input.checked = false;
          input.disabled = false;
        }
        optLabel.classList.remove("is-correct", "is-wrong", "is-missed");
      });
      const verdict = card.querySelector("[data-q-verdict]");
      if (verdict) {
        verdict.textContent = "";
        verdict.className = "q-verdict";
      }
      const submitBtn = card.querySelector("[data-q-submit]");
      if (submitBtn) submitBtn.hidden = false;
      const resetBtn = card.querySelector("[data-q-reset]");
      if (resetBtn) resetBtn.hidden = true;
      const drawer = card.querySelector(".q-explain-drawer");
      if (drawer) drawer.open = false;
    }

    function recordGrade(card, selectedList) {
      state = loadQuizState(core);
      const qid = card.getAttribute("data-question-id");
      const ch = card.getAttribute("data-chapter");
      const expected = parseAnswerList(card.getAttribute("data-answer"));
      const normalizedSelected = selectedList.map(function (s) { return s.toUpperCase(); }).sort();
      const isCorrect = arraysEqual(normalizedSelected, expected);
      const order = card.dataset.optionOrder || OPTION_KEYS;

      // Keep the original option keys in storage when the display order changes.
      state.attempts[qid] = {
        selected: normalizedSelected.map(function (key) {
          return order[OPTION_KEYS.indexOf(key)];
        }).sort(),
        correct: isCorrect,
        chapter: ch,
        bank: bankId,
      };

      const wrongIdx = state.wrong.indexOf(qid);
      if (isCorrect) {
        if (wrongIdx !== -1) state.wrong.splice(wrongIdx, 1);
      } else {
        if (wrongIdx === -1) state.wrong.push(qid);
      }

      saveQuizState(core, state);
      applyVisualGrade(card, state.attempts[qid].selected, isCorrect, true);
      updateDashboard();
      if (filterWrong.checked || retryWrongToggle.checked) applyFilters();
    }

    function syncFavButtons() {
      const favSet = new Set(state.favorites);
      cards.forEach(function (card) {
        const qid = card.getAttribute("data-question-id");
        const btn = card.querySelector("[data-fav-btn]");
        if (btn) {
          const active = favSet.has(qid);
          btn.setAttribute("aria-pressed", active ? "true" : "false");
          btn.textContent = active ? "★ 已收藏" : "☆ 收藏";
        }
      });
    }

    function applyFilters() {
      const chVal = filterChapter ? filterChapter.value : "all";
      const typeVal = filterType ? filterType.value : "all";
      const provVal = filterProv ? filterProv.value : "all";
      const wrongOnly = (filterWrong && filterWrong.checked) || (retryWrongToggle && retryWrongToggle.checked);
      const favOnly = filterFav && filterFav.checked;

      const wrongSet = new Set(state.wrong);
      const favSet = new Set(state.favorites);
      let visibleTotal = 0;

      cards.forEach(function (card) {
        const qid = card.getAttribute("data-question-id");
        const ch = card.getAttribute("data-chapter") || "";
        const qtype = card.getAttribute("data-type") || "";
        const prov = card.getAttribute("data-provenance") || "";

        let show = true;
        if (chVal !== "all" && ch !== chVal) show = false;
        if (typeVal === "A1A2" && qtype !== "A1" && qtype !== "A2") show = false;
        else if (typeVal !== "all" && typeVal !== "A1A2" && qtype !== typeVal) show = false;
        if (provVal !== "all" && prov !== provVal) show = false;
        if (wrongOnly && !wrongSet.has(qid)) show = false;
        if (favOnly && !favSet.has(qid)) show = false;

        card.hidden = !show;
        if (show) visibleTotal += 1;
      });

      // Keep shared .case-vignette visible whenever >= 1 child question is visible
      document.querySelectorAll(".case-vignette[data-case-group]").forEach(function (vig) {
        const gid = vig.getAttribute("data-case-group");
        const hasVisibleChild = cards.some(function (card) {
          return !card.hidden && card.getAttribute("data-case-group") === gid;
        });
        vig.hidden = !hasVisibleChild;
      });

      // Hide chapter sections that have 0 visible cards under current filters
      document.querySelectorAll(".bank-chapter-section").forEach(function (sec) {
        const hasVisible = Array.prototype.some.call(
          sec.querySelectorAll("article.question-card"),
          function (c) { return !c.hidden; }
        );
        sec.hidden = !hasVisible;
      });

      if (emptyNotice) {
        emptyNotice.hidden = visibleTotal > 0;
      }
    }

    // Wire up each question card
    cards.forEach(function (card) {
      const qid = card.getAttribute("data-question-id");
      const isMulti = card.getAttribute("data-multi") === "true";

      if (isMulti) {
        const submitBtn = card.querySelector("[data-q-submit]");
        if (submitBtn) {
          submitBtn.addEventListener("click", function () {
            const checked = Array.prototype.slice
              .call(card.querySelectorAll("input[type='checkbox']:checked"))
              .map(function (inp) { return inp.value; });
            if (!checked.length) {
              const verdict = card.querySelector("[data-q-verdict]");
              if (verdict) {
                verdict.textContent = "请至少选择一个选项后再提交";
                verdict.className = "q-verdict is-err";
              }
              return;
            }
            recordGrade(card, checked);
          });
        }
      } else {
        card.querySelectorAll("input[type='radio']").forEach(function (radio) {
          radio.addEventListener("change", function () {
            if (radio.checked) {
              recordGrade(card, [radio.value]);
            }
          });
        });
      }

      const resetBtn = card.querySelector("[data-q-reset]");
      if (resetBtn) {
        resetBtn.addEventListener("click", function () {
          state = loadQuizState(core);
          delete state.attempts[qid];
          saveQuizState(core, state);
          clearCardUI(card);
          updateDashboard();
        });
      }

      const favBtn = card.querySelector("[data-fav-btn]");
      if (favBtn) {
        favBtn.addEventListener("click", function () {
          state = loadQuizState(core);
          const idx = state.favorites.indexOf(qid);
          if (idx === -1) state.favorites.push(qid);
          else state.favorites.splice(idx, 1);
          saveQuizState(core, state);
          syncFavButtons();
          updateDashboard();
          applyFilters();
        });
      }

      // Restore prior attempt from localStorage
      const savedAttempt = state.attempts[qid];
      if (savedAttempt && Array.isArray(savedAttempt.selected) && savedAttempt.selected.length > 0) {
        applyVisualGrade(card, savedAttempt.selected, Boolean(savedAttempt.correct), false);
      }
    });

    // Wire up filters
    [filterChapter, filterType, filterProv, filterWrong, filterFav].forEach(function (el) {
      if (el) el.addEventListener("change", applyFilters);
    });

    if (retryWrongToggle) {
      retryWrongToggle.addEventListener("change", function () {
        if (retryWrongToggle.checked) {
          const wrongSet = new Set(state.wrong);
          cards.forEach(function (card) {
            const qid = card.getAttribute("data-question-id");
            if (wrongSet.has(qid)) {
              clearCardUI(card);
            }
          });
        } else {
          // Re-restore stored attempts if user exits retry mode
          cards.forEach(function (card) {
            const qid = card.getAttribute("data-question-id");
            const att = state.attempts[qid];
            if (att && Array.isArray(att.selected) && att.selected.length > 0) {
              applyVisualGrade(card, att.selected, Boolean(att.correct), false);
            }
          });
        }
        applyFilters();
      });
    }

    // Bank-scoped clear: prunes ONLY this bankId's entries (reload latest store first for multi-tab safety)
    if (clearBankBtn) {
      clearBankBtn.addEventListener("click", function () {
        state = loadQuizState(core);
        Object.keys(state.attempts).forEach(function (qid) {
          if (cardIds.has(qid) || (state.attempts[qid] && state.attempts[qid].bank === bankId) || qid.indexOf(bankId + "-") === 0) {
            delete state.attempts[qid];
          }
        });
        state.wrong = state.wrong.filter(function (qid) {
          return !cardIds.has(qid) && qid.indexOf(bankId + "-") !== 0;
        });
        state.favorites = state.favorites.filter(function (qid) {
          return !cardIds.has(qid) && qid.indexOf(bankId + "-") !== 0;
        });
        saveQuizState(core, state);
        cards.forEach(clearCardUI);
        if (retryWrongToggle) retryWrongToggle.checked = false;
        syncFavButtons();
        updateDashboard();
        applyFilters();
      });
    }

    // Ensure revealHashTarget() can surface any hidden filtered question card
    document.addEventListener("pharma:before-reveal", function (e) {
      const target = e.detail && e.detail.target;
      if (!target) return;
      const card = target.closest ? target.closest("article.question-card") : null;
      const sec = target.closest ? target.closest(".bank-chapter-section") : null;
      if ((card && card.hidden) || (sec && sec.hidden) || target.hidden) {
        if (filterChapter) filterChapter.value = "all";
        if (filterType) filterType.value = "all";
        if (filterProv) filterProv.value = "all";
        if (filterWrong) filterWrong.checked = false;
        if (filterFav) filterFav.checked = false;
        if (retryWrongToggle) retryWrongToggle.checked = false;
        applyFilters();
      }
    });

    syncFavButtons();
    updateDashboard();
    applyFilters();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initBank);
  } else {
    initBank();
  }
})();
