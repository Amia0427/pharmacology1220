/* ==========================================================================
   Pharmacology Study Library — Chapter Interactive Module (pharma-chapter.js)
   Handles: CSS-only Cloze Toggle, Flashcards Expand/Collapse, Mastery Persistence
   ========================================================================== */
(function () {
  "use strict";

  const MASTERY_KEY = "pharma_v1_mastery";

  function initCloze() {
    const html = document.documentElement;
    const toggleBtn = document.querySelector("[data-cloze-toggle-all]");
    const blanks = Array.prototype.slice.call(document.querySelectorAll(".cloze-blank"));

    function updateGlobalButton() {
      if (!toggleBtn) return;
      const active = html.classList.contains("cloze-active");
      toggleBtn.setAttribute("aria-pressed", active ? "true" : "false");
      toggleBtn.textContent = active ? "👁️ 全部显示答案" : "🙈 一键挖空背诵";
    }

    if (toggleBtn) {
      updateGlobalButton();
      toggleBtn.addEventListener("click", function () {
        const nextActive = !html.classList.contains("cloze-active");
        if (nextActive) {
          html.classList.add("cloze-active");
          blanks.forEach(function (b) {
            b.classList.remove("is-revealed");
            b.classList.remove("is-masked");
          });
        } else {
          html.classList.remove("cloze-active");
          blanks.forEach(function (b) {
            b.classList.remove("is-masked");
            b.classList.remove("is-revealed");
          });
        }
        updateGlobalButton();
      });
    }

    function toggleSingle(blank) {
      if (html.classList.contains("cloze-active")) {
        blank.classList.toggle("is-revealed");
      } else {
        blank.classList.remove("is-revealed");
        blank.classList.toggle("is-masked");
      }
    }

    blanks.forEach(function (blank) {
      if (!blank.hasAttribute("tabindex")) {
        blank.setAttribute("tabindex", "0");
      }
      blank.setAttribute("role", "button");
      blank.addEventListener("click", function () {
        toggleSingle(blank);
      });
      blank.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          toggleSingle(blank);
        }
      });
    });
  }

  function initDetailsControls() {
    const expandBtn = document.querySelector("[data-expand-all]");
    const collapseBtn = document.querySelector("[data-collapse-all]");
    if (expandBtn) {
      expandBtn.addEventListener("click", function () {
        document.querySelectorAll("main details").forEach(function (d) {
          d.open = true;
        });
      });
    }
    if (collapseBtn) {
      collapseBtn.addEventListener("click", function () {
        document.querySelectorAll("main details").forEach(function (d) {
          d.open = false;
        });
      });
    }
  }

  function initMastery() {
    const chapterId = document.documentElement.dataset.chapterId;
    const boxes = Array.prototype.slice.call(document.querySelectorAll("input[type='checkbox'][data-mastery-id]"));
    if (!chapterId || !boxes.length) return;

    const core = window.PharmaCore;
    const store = core ? core.safeGetJSON(MASTERY_KEY, {}) : {};
    const validIds = new Set(boxes.map(function (b) { return b.getAttribute("data-mastery-id"); }));

    const entry = store[chapterId] && typeof store[chapterId] === "object"
      ? store[chapterId]
      : { total: boxes.length, checked: [] };
    const checkedSet = new Set(
      (Array.isArray(entry.checked) ? entry.checked : []).filter(function (id) {
        return validIds.has(id);
      })
    );

    function syncUIAndStore() {
      const checkedArr = [];
      boxes.forEach(function (box) {
        const id = box.getAttribute("data-mastery-id");
        if (box.checked) checkedArr.push(id);
      });

      const pct = boxes.length ? Math.round((checkedArr.length / boxes.length) * 100) : 0;
      document.querySelectorAll("[data-mastery-counter]").forEach(function (el) {
        el.textContent = "已掌握 " + checkedArr.length + " / " + boxes.length + " (" + pct + "%)";
      });
      document.querySelectorAll("[data-mastery-bar]").forEach(function (el) {
        el.style.width = pct + "%";
      });

      const latest = core ? core.safeGetJSON(MASTERY_KEY, {}) : store;
      latest[chapterId] = {
        total: boxes.length,
        checked: checkedArr,
      };
      if (core) core.safeSetJSON(MASTERY_KEY, latest);
    }

    boxes.forEach(function (box) {
      const id = box.getAttribute("data-mastery-id");
      box.checked = checkedSet.has(id);
      box.addEventListener("change", syncUIAndStore);
    });

    syncUIAndStore();
  }

  function boot() {
    initCloze();
    initDetailsControls();
    initMastery();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
