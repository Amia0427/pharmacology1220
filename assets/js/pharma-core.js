/* ==========================================================================
   Pharmacology Study Library — Core Runtime (pharma-core.js)
   Handles: Theme, Sidebar/Drawer, KaTeX 0.16.22, Offline Search,
            revealHashTarget(), Lightbox, Print <details> expansion.
   ========================================================================== */
(function () {
  "use strict";

  const THEME_KEY = "pharma_v1_theme";

  function safeGet(key, fallback) {
    try {
      const val = window.localStorage.getItem(key);
      return val === null ? fallback : val;
    } catch (_err) {
      return fallback;
    }
  }

  function safeSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (_err) {
      // Graceful degradation in restricted environments
    }
  }

  function safeGetJSON(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : fallback;
    } catch (_err) {
      return fallback;
    }
  }

  function safeSetJSON(key, obj) {
    try {
      window.localStorage.setItem(key, JSON.stringify(obj));
    } catch (_err) {
      // Ignore storage quota/security errors
    }
  }

  function correctPreviousGrades() {
    const key = "pharma_v1_quiz";
    const state = safeGetJSON(key, null);
    if (!state || !state.attempts) return;

    const answers = {
      "bank01-ch01-q04": "AB",
      "bank02-ch12-q02": "ABC",
      "bank05-ch33-q17": "ABC",
    };
    const wrong = new Set(Array.isArray(state.wrong) ? state.wrong : []);
    let changed = false;
    Object.keys(answers).forEach(function (id) {
      const attempt = state.attempts[id];
      if (!attempt || !Array.isArray(attempt.selected) || !attempt.selected.length) return;
      const correct = attempt.selected.slice().sort().join("") === answers[id];
      if (correct === attempt.correct) return;
      attempt.correct = correct;
      if (correct) wrong.delete(id);
      else wrong.add(id);
      changed = true;
    });
    if (changed) {
      state.wrong = Array.from(wrong);
      safeSetJSON(key, state);
    }
  }

  // 1. Theme Toggle
  function applyTheme(theme) {
    const resolved = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", resolved);
    const btn = document.querySelector("[data-theme-toggle]");
    if (btn) {
      btn.setAttribute("aria-pressed", resolved === "dark" ? "true" : "false");
      btn.textContent = resolved === "dark" ? "☀️ 浅色模式" : "🌙 深色模式";
    }
  }

  function initTheme() {
    const saved = safeGet(THEME_KEY, "light");
    applyTheme(saved);
    const btn = document.querySelector("[data-theme-toggle]");
    if (btn) {
      btn.addEventListener("click", function () {
        const current = document.documentElement.getAttribute("data-theme");
        const next = current === "dark" ? "light" : "dark";
        applyTheme(next);
        safeSet(THEME_KEY, next);
      });
    }
  }

  // 2. Sidebar Collapse & Mobile Drawer
  function initNavigation() {
    const html = document.documentElement;
    const collapseBtn = document.querySelector("[data-sidebar-collapse]");
    const reopenBtn = document.querySelector("[data-sidebar-reopen]");
    const mobileMenuBtn = document.querySelector("[data-mobile-menu-btn]");
    const backdrop = document.querySelector("[data-drawer-backdrop]");

    if (collapseBtn) {
      collapseBtn.addEventListener("click", function () {
        if (window.innerWidth <= 900) {
          html.classList.remove("drawer-open");
        } else {
          html.classList.add("sidebar-collapsed");
        }
      });
    }

    if (reopenBtn) {
      reopenBtn.addEventListener("click", function () {
        html.classList.remove("sidebar-collapsed");
      });
    }

    if (mobileMenuBtn) {
      mobileMenuBtn.addEventListener("click", function () {
        html.classList.toggle("drawer-open");
      });
    }

    if (backdrop) {
      backdrop.addEventListener("click", function () {
        html.classList.remove("drawer-open");
      });
    }

    document.querySelectorAll(".sidebar .toc-link").forEach(function (link) {
      link.addEventListener("click", function () {
        if (window.innerWidth <= 900) {
          html.classList.remove("drawer-open");
        }
      });
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && html.classList.contains("drawer-open")) {
        html.classList.remove("drawer-open");
      }
    });
  }

  // 3. KaTeX Rendering (strict except unicodeTextInMathMode)
  function renderMath() {
    const nodes = document.querySelectorAll("[data-tex]");
    let errors = 0;
    const katexApi = window.katex;

    nodes.forEach(function (el) {
      const tex = el.getAttribute("data-tex") || "";
      const isDisplay = el.classList.contains("math-display");
      if (!katexApi || typeof katexApi.render !== "function") {
        el.setAttribute("data-math-state", "error");
        el.textContent = tex;
        errors += 1;
        return;
      }
      try {
        katexApi.render(tex, el, {
          displayMode: isDisplay,
          throwOnError: true,
          trust: false,
          output: "htmlAndMathml",
          strict: function (errorCode) {
            return errorCode === "unicodeTextInMathMode" ? "ignore" : "warn";
          },
        });
        el.setAttribute("data-math-state", "rendered");
      } catch (err) {
        el.setAttribute("data-math-state", "error");
        el.textContent = tex + " [公式渲染失败: " + (err && err.message ? err.message : "Error") + "]";
        errors += 1;
      }
    });

    document.documentElement.dataset.mathErrors = String(errors);
    document.documentElement.dataset.mathReady = "true";
  }

  // 4. Reveal Hash Target (expands <details>, reveals .cloze-blank, clears hidden bank filters)
  function revealHashTarget(hashOrId) {
    if (!hashOrId) return;
    const rawId = hashOrId.charAt(0) === "#" ? hashOrId.slice(1) : hashOrId;
    if (!rawId) return;
    let decoded = rawId;
    try {
      decoded = decodeURIComponent(rawId);
    } catch (_e) {
      decoded = rawId;
    }
    const target = document.getElementById(decoded);
    if (!target) return;

    // Notify page modules (e.g. bank filter engine) so hidden targets become visible
    document.dispatchEvent(new CustomEvent("pharma:before-reveal", { detail: { target: target } }));

    // Open all ancestor <details>
    let cur = target;
    while (cur && cur !== document.body) {
      if (cur.tagName && cur.tagName.toLowerCase() === "details") {
        cur.open = true;
      }
      cur = cur.parentElement;
    }

    // If target itself is a <details> or contains cloze blanks
    if (target.tagName && target.tagName.toLowerCase() === "details") {
      target.open = true;
    }
    if (target.classList && target.classList.contains("cloze-blank")) {
      target.classList.add("is-revealed");
    }
    const parentCloze = target.closest(".cloze-blank");
    if (parentCloze) {
      parentCloze.classList.add("is-revealed");
    }
    target.querySelectorAll(".cloze-blank").forEach(function (cb) {
      cb.classList.add("is-revealed");
    });

    target.scrollIntoView({ behavior: "auto", block: "start" });
  }

  // 5. Offline Search (strictly inside [data-search-results], never mutates <main>)
  function appendHighlightedText(container, text, tokens) {
    if (!text) return;
    if (!tokens.length) {
      container.appendChild(document.createTextNode(text));
      return;
    }
    const escaped = tokens.map(function (t) {
      return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    });
    const regex = new RegExp("(" + escaped.join("|") + ")", "gi");
    let lastIndex = 0;
    let match;
    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        container.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
      }
      const mark = document.createElement("mark");
      mark.textContent = match[0];
      container.appendChild(mark);
      lastIndex = regex.lastIndex;
      if (match[0].length === 0) regex.lastIndex += 1;
    }
    if (lastIndex < text.length) {
      container.appendChild(document.createTextNode(text.slice(lastIndex)));
    }
  }

  function makeSnippet(text, tokens) {
    if (!text) return "";
    const lower = text.toLowerCase();
    let hit = -1;
    for (let i = 0; i < tokens.length; i += 1) {
      const idx = lower.indexOf(tokens[i].toLowerCase());
      if (idx !== -1 && (hit === -1 || idx < hit)) {
        hit = idx;
      }
    }
    if (hit === -1) return text.slice(0, 140) + (text.length > 140 ? "…" : "");
    const start = Math.max(0, hit - 45);
    const end = Math.min(text.length, hit + 115);
    return (start > 0 ? "…" : "") + text.slice(start, end) + (end < text.length ? "…" : "");
  }

  function initSearch() {
    const input = document.querySelector("[data-search-input]");
    const scopeSelect = document.querySelector("[data-search-scope]");
    const clearBtn = document.querySelector("[data-search-clear]");
    const resultsPanel = document.querySelector("[data-search-results]");
    if (!input || !resultsPanel) return;

    const currentPage = window.location.pathname.split("/").pop() || "index.html";

    function closePanel() {
      resultsPanel.hidden = true;
      resultsPanel.textContent = "";
    }

    function runSearch() {
      const query = (input.value || "").trim();
      if (clearBtn) clearBtn.hidden = query.length === 0;
      if (!query) {
        closePanel();
        return;
      }

      const tokens = query
        .split(/\s+/)
        .map(function (t) { return t.trim(); })
        .filter(Boolean);
      const scope = scopeSelect ? scopeSelect.value : "all";
      const rows = Array.isArray(window.STUDY_FLOW_INDEX) ? window.STUDY_FLOW_INDEX : [];

      const matches = [];
      for (let i = 0; i < rows.length; i += 1) {
        const row = rows[i];
        if (scope === "page" && row.page !== currentPage) continue;
        const haystack = ((row.chapter || "") + " " + (row.title || "") + " " + (row.text || "") + " " + (row.keywords || "")).toLowerCase();
        let allHit = true;
        for (let k = 0; k < tokens.length; k += 1) {
          if (haystack.indexOf(tokens[k].toLowerCase()) === -1) {
            allHit = false;
            break;
          }
        }
        if (allHit) {
          matches.push(row);
          if (matches.length >= 40) break;
        }
      }

      resultsPanel.textContent = "";
      resultsPanel.hidden = false;

      const header = document.createElement("div");
      header.className = "search-results-header";
      const summarySpan = document.createElement("span");
      summarySpan.textContent = matches.length
        ? "共匹配 " + matches.length + (matches.length >= 40 ? "+" : "") + " 条（" + (scope === "page" ? "本页" : "全学习库") + "）"
        : "未找到与“" + query + "”相关的内容";
      const closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className = "btn btn-sm";
      closeBtn.textContent = "关闭";
      closeBtn.addEventListener("click", closePanel);
      header.appendChild(summarySpan);
      header.appendChild(closeBtn);
      resultsPanel.appendChild(header);

      matches.forEach(function (row) {
        const card = document.createElement("a");
        card.className = "search-result-card";
        card.href = row.url;

        const meta = document.createElement("div");
        meta.className = "search-result-meta";
        meta.textContent = row.chapter || row.page;

        const titleEl = document.createElement("div");
        titleEl.className = "search-result-title";
        appendHighlightedText(titleEl, row.title || "", tokens);

        const snippetEl = document.createElement("div");
        snippetEl.className = "search-result-snippet";
        appendHighlightedText(snippetEl, makeSnippet(row.text || "", tokens), tokens);

        card.appendChild(meta);
        card.appendChild(titleEl);
        card.appendChild(snippetEl);

        card.addEventListener("click", function (ev) {
          const urlParts = (row.url || "").split("#");
          if (urlParts[0] === currentPage && urlParts[1]) {
            ev.preventDefault();
            closePanel();
            history.replaceState(null, "", "#" + urlParts[1]);
            revealHashTarget("#" + urlParts[1]);
          }
        });

        resultsPanel.appendChild(card);
      });
    }

    input.addEventListener("input", runSearch);
    if (scopeSelect) scopeSelect.addEventListener("change", runSearch);
    if (clearBtn) {
      clearBtn.hidden = true;
      clearBtn.addEventListener("click", function () {
        input.value = "";
        closePanel();
        clearBtn.hidden = true;
        input.focus();
      });
    }

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !resultsPanel.hidden) {
        closePanel();
      }
    });
  }

  // 6. Accessible Lightbox Modal for sources/ images
  function initLightbox() {
    const modal = document.getElementById("pharma-lightbox");
    if (!modal) return;

    const bodyEl = modal.querySelector("[data-lightbox-body]");
    const imgEl = modal.querySelector("[data-lightbox-img]");
    const capEl = modal.querySelector("[data-lightbox-caption]");
    const srcEl = modal.querySelector("[data-lightbox-source]");
    const zoomBtn = modal.querySelector("[data-lightbox-zoom]");
    const closeBtn = modal.querySelector("[data-lightbox-close]");
    let lastTrigger = null;

    function openLightbox(trigger) {
      lastTrigger = trigger;
      const src = trigger.getAttribute("data-lightbox-src") || "";
      const caption = trigger.getAttribute("data-lightbox-caption") || "";
      const source = trigger.getAttribute("data-lightbox-source") || "";
      imgEl.src = src;
      imgEl.alt = caption;
      if (capEl) capEl.textContent = caption;
      if (srcEl) srcEl.textContent = source ? "来源：" + source : "";
      if (bodyEl) bodyEl.classList.remove("is-zoomed");
      if (zoomBtn) zoomBtn.textContent = "🔍 放大原图";
      modal.hidden = false;
      if (closeBtn) closeBtn.focus();
    }

    function closeLightbox() {
      modal.hidden = true;
      imgEl.removeAttribute("src");
      if (lastTrigger && typeof lastTrigger.focus === "function") {
        lastTrigger.focus();
      }
      lastTrigger = null;
    }

    document.querySelectorAll("[data-lightbox-src]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        openLightbox(btn);
      });
    });

    if (zoomBtn && bodyEl) {
      zoomBtn.addEventListener("click", function () {
        const zoomed = bodyEl.classList.toggle("is-zoomed");
        zoomBtn.textContent = zoomed ? "↺ 适应屏幕" : "🔍 放大原图";
      });
    }

    if (imgEl && bodyEl && zoomBtn) {
      imgEl.addEventListener("click", function () {
        const zoomed = bodyEl.classList.toggle("is-zoomed");
        zoomBtn.textContent = zoomed ? "↺ 适应屏幕" : "🔍 放大原图";
      });
    }

    if (closeBtn) {
      closeBtn.addEventListener("click", closeLightbox);
    }

    modal.addEventListener("click", function (e) {
      if (e.target === modal) closeLightbox();
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !modal.hidden) {
        closeLightbox();
      }
    });
  }

  // 7. Print Support: auto-open all <details> before print
  function initPrintHooks() {
    let closedBeforePrint = [];
    window.addEventListener("beforeprint", function () {
      closedBeforePrint = [];
      document.querySelectorAll("details").forEach(function (d) {
        if (!d.open) {
          closedBeforePrint.push(d);
          d.open = true;
        }
      });
    });
    window.addEventListener("afterprint", function () {
      closedBeforePrint.forEach(function (d) {
        d.open = false;
      });
      closedBeforePrint = [];
    });
  }

  window.PharmaCore = {
    safeGet: safeGet,
    safeSet: safeSet,
    safeGetJSON: safeGetJSON,
    safeSetJSON: safeSetJSON,
    revealHashTarget: revealHashTarget,
  };

  function boot() {
    correctPreviousGrades();
    initTheme();
    initNavigation();
    renderMath();
    initSearch();
    initLightbox();
    initPrintHooks();

    window.addEventListener("hashchange", function () {
      revealHashTarget(window.location.hash);
    });
    if (window.location.hash) {
      revealHashTarget(window.location.hash);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
