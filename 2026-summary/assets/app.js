(() => {
  "use strict";

  const data = window.YEAR_REVIEW_DATA || {};
  const entries = Array.isArray(data.entries) ? data.entries : [];
  const byUrl = new Map(entries.map((entry) => [entry.url, entry]));

  const $ = (id) => document.getElementById(id);
  const refs = {
    sidebar: $("sidebar"),
    overlay: $("overlay"),
    menuButton: $("menuButton"),
    randomButton: $("randomButton"),
    randomLabel: $("randomLabel"),
    randomHint: $("randomHint"),
    remainingCount: $("remainingCount"),
    countBadge: $("countBadge"),
    visitedSummary: $("visitedSummary"),
    historyList: $("historyList"),
    historyEmpty: $("historyEmpty"),
    historyCount: $("historyCount"),
    footerTotal: $("footerTotal"),
    updatedAt: $("updatedAt"),
    currentBlog: $("currentBlog"),
    currentTitle: $("currentTitle"),
    openOriginal: $("openOriginal"),
    nextButton: $("nextButton"),
    nextLabel: $("nextLabel"),
    loadingPanel: $("loadingPanel"),
    loadingLabel: $("loadingLabel"),
    articleFrame: $("articleFrame"),
    blockedPanel: $("blockedPanel"),
    blockedExcerpt: $("blockedExcerpt"),
    blockedOpen: $("blockedOpen"),
    blockedHost: $("blockedHost"),
    emptyPanel: $("emptyPanel"),
    toast: $("toast"),
  };

  const state = {
    visited: new Set(),
    history: [],
    current: null,
  };

  let frameToken = 0;
  let loadingTimer = null;
  let fadeTimer = null;
  let toastTimer = null;
  let sidebarOpen = false;

  const hasEntries = entries.length > 0;

  function hostOf(url) {
    try {
      return new URL(url).hostname;
    } catch {
      return "";
    }
  }

  function formatUpdatedAt(value) {
    const match = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
    return match ? `${match[1]}.${match[2]}.${match[3]}` : "";
  }

  function setLoading(visible, label) {
    window.clearTimeout(loadingTimer);
    window.clearTimeout(fadeTimer);
    refs.loadingPanel.classList.remove("is-fading");
    if (label) refs.loadingLabel.textContent = label;
    refs.loadingPanel.hidden = !visible;
    if (!visible) {
      refs.loadingPanel.classList.remove("is-fading");
    }
  }

  function hideLoading() {
    refs.loadingPanel.classList.add("is-fading");
    window.clearTimeout(fadeTimer);
    fadeTimer = window.setTimeout(() => {
      refs.loadingPanel.hidden = true;
      refs.loadingPanel.classList.remove("is-fading");
    }, 220);
  }

  function showToast(message) {
    refs.toast.textContent = message;
    refs.toast.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      refs.toast.classList.remove("is-visible");
    }, 2800);
  }

  function updateCounters() {
    const remaining = entries.length - state.visited.size;
    const exhausted = hasEntries && remaining === 0;

    refs.remainingCount.textContent = String(remaining);
    refs.countBadge.setAttribute("aria-label", exhausted ? "已全部读完" : `剩余 ${remaining} 篇`);
    refs.randomLabel.textContent = exhausted ? "重开一轮" : "随机翻一篇";
    refs.randomHint.textContent = exhausted ? "再走一遍全部文章" : "还没读过的文章";
    refs.nextLabel.textContent = exhausted ? "重开一轮" : "下一站";
    refs.randomButton.classList.toggle("is-exhausted", exhausted);
    refs.nextButton.setAttribute("aria-label", exhausted ? "重开一轮" : "随机前往下一站");
    refs.visitedSummary.textContent = `已读 ${state.visited.size} / 共 ${entries.length} 篇`;
    refs.historyCount.textContent = String(state.visited.size);
    refs.historyEmpty.hidden = state.history.length > 0;
  }

  function renderHistory() {
    const fragment = document.createDocumentFragment();

    state.history.forEach((entry) => {
      const item = document.createElement("li");
      item.className = "site-item";
      item.dataset.url = entry.url;

      const button = document.createElement("button");
      button.type = "button";
      button.className = "site-entry";
      button.dataset.url = entry.url;
      const isActive = Boolean(state.current && state.current.url === entry.url);
      item.classList.toggle("is-active", isActive);
      if (isActive) button.setAttribute("aria-current", "true");

      const title = document.createElement("span");
      title.className = "site-title";
      title.textContent = entry.title || "未命名文章";

      const blog = document.createElement("span");
      blog.className = "site-blog";
      blog.textContent = entry.blog || hostOf(entry.url);

      button.append(title, blog);
      button.addEventListener("click", () => {
        selectEntry(entry, { record: false, reveal: false });
        closeSidebar();
      });
      item.append(button);
      fragment.append(item);
    });

    refs.historyList.replaceChildren(fragment);
    updateCounters();
  }

  function clearReader() {
    refs.currentBlog.textContent = "正在挑选";
    refs.currentTitle.textContent = "遇见一位陌生博主…";
    refs.openOriginal.href = "#";
    refs.openOriginal.setAttribute("aria-disabled", "true");
    refs.articleFrame.hidden = true;
  }

  function setReaderLinks(entry) {
    refs.openOriginal.href = entry.url;
    refs.openOriginal.removeAttribute("aria-disabled");
    refs.blockedOpen.href = entry.url;
    refs.articleFrame.title = `${entry.title || "2026 年终总结"} · ${entry.blog || "独立博客"}`;
  }

  function showBlocked(entry) {
    window.clearTimeout(loadingTimer);
    refs.emptyPanel.hidden = true;
    refs.blockedPanel.hidden = false;
    refs.loadingPanel.hidden = true;
    refs.articleFrame.hidden = true;
    refs.articleFrame.src = "about:blank";
    refs.blockedOpen.href = entry.url;
    refs.blockedHost.textContent = hostOf(entry.url);

    if (entry.description) {
      refs.blockedExcerpt.textContent = entry.description;
      refs.blockedExcerpt.hidden = false;
    } else {
      refs.blockedExcerpt.textContent = "";
      refs.blockedExcerpt.hidden = true;
    }
  }

  function showEmptyState() {
    refs.loadingPanel.hidden = true;
    refs.articleFrame.hidden = true;
    refs.blockedPanel.hidden = true;
    refs.emptyPanel.hidden = false;
    refs.randomButton.disabled = true;
    refs.nextButton.disabled = true;
    clearReader();
  }

  function revealEntry(entry) {
    const token = ++frameToken;
    refs.currentBlog.textContent = entry.blog || hostOf(entry.url);
    refs.currentTitle.textContent = entry.title || "2026 年终总结";
    setReaderLinks(entry);

    if (!entry.embeddable) {
      showBlocked(entry);
      return;
    }

    refs.emptyPanel.hidden = true;
    refs.blockedPanel.hidden = true;
    refs.articleFrame.hidden = false;
    refs.loadingLabel.textContent = `正在打开 ${entry.blog || "原文"}…`;
    refs.articleFrame.src = entry.url;
    setLoading(true);

    // A slow or script-blocked page should not trap the reader behind a spinner.
    loadingTimer = window.setTimeout(() => {
      if (token === frameToken && !refs.loadingPanel.hidden) hideLoading();
    }, 4000);
  }

  function selectEntry(entry, options = {}) {
    const { record = false, reveal = true } = options;
    state.current = entry;

    if (record && !state.visited.has(entry.url)) {
      state.visited.add(entry.url);
      state.history.unshift(entry);
    }

    renderHistory();
    if (reveal) revealEntry(entry);

    const active = refs.historyList.querySelector(".site-item.is-active");
    if (active && !record) {
      active.scrollIntoView({ block: "nearest", behavior: "smooth" });
    } else if (record) {
      refs.historyList.scrollTop = 0;
    }
  }

  function resetRound() {
    state.visited.clear();
    state.history = [];
    state.current = null;
    refs.historyList.replaceChildren();
  }

  function pickRandom({ announceExhausted = false } = {}) {
    if (!hasEntries) return;

    if (state.visited.size >= entries.length) {
      if (!announceExhausted) {
        resetRound();
      } else {
        resetRound();
        showToast(`新一轮开始，共 ${entries.length} 篇文章`);
      }
    }

    const pool = entries.filter((entry) => !state.visited.has(entry.url));
    if (!pool.length) {
      resetRound();
      const nextPool = entries;
      selectEntry(nextPool[Math.floor(Math.random() * nextPool.length)], { record: true });
      return;
    }

    const entry = pool[Math.floor(Math.random() * pool.length)];
    selectEntry(entry, { record: true });
  }

  function openSidebar() {
    sidebarOpen = true;
    refs.sidebar.classList.add("is-open");
    refs.overlay.classList.add("is-open");
    refs.menuButton.setAttribute("aria-expanded", "true");
    refs.menuButton.setAttribute("aria-label", "关闭侧栏");
  }

  function closeSidebar() {
    if (!sidebarOpen) return;
    sidebarOpen = false;
    refs.sidebar.classList.remove("is-open");
    refs.overlay.classList.remove("is-open");
    refs.menuButton.setAttribute("aria-expanded", "false");
    refs.menuButton.setAttribute("aria-label", "打开侧栏");
  }

  function bindEvents() {
    refs.randomButton.addEventListener("click", () => {
      pickRandom({ announceExhausted: true });
      closeSidebar();
    });

    refs.nextButton.addEventListener("click", () => {
      pickRandom({ announceExhausted: true });
    });

    refs.menuButton.addEventListener("click", () => {
      if (sidebarOpen) closeSidebar();
      else openSidebar();
    });

    refs.overlay.addEventListener("click", closeSidebar);

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeSidebar();
        return;
      }
      if (
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.repeat ||
        /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "")
      ) {
        return;
      }
      if (event.key.toLowerCase() === "r") {
        event.preventDefault();
        pickRandom({ announceExhausted: true });
      }
    });

    refs.articleFrame.addEventListener("load", () => {
      if (refs.articleFrame.src === "about:blank" || refs.loadingPanel.hidden) return;
      hideLoading();
    });
  }

  function init() {
    refs.footerTotal.textContent = String(entries.length);
    refs.updatedAt.textContent = formatUpdatedAt(data.updatedAt) || "2026.12.30";
    if (formatUpdatedAt(data.updatedAt)) {
      refs.updatedAt.setAttribute("datetime", data.updatedAt);
    }

    if (!hasEntries) {
      updateCounters();
      showEmptyState();
      bindEvents();
      return;
    }

    bindEvents();
    updateCounters();
    pickRandom({ announceExhausted: false });
  }

  init();
})();
