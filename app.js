(function () {
  "use strict";

  const CARDS = (window.DECK_PART1 || []).concat(window.DECK || []);
  const STORE_KEY = "xianzi-flashcards-v1";

  const $ = (id) => document.getElementById(id);
  const el = {
    filters: $("filters"),
    statMastered: $("statMastered"),
    statTotal: $("statTotal"),
    progressFill: $("progressFill"),
    counter: $("counter"),
    card: $("card"),
    cardInner: $("cardInner"),
    frontCat: $("frontCat"), frontNo: $("frontNo"), frontTitle: $("frontTitle"), frontPrompt: $("frontPrompt"),
    frontPattern: $("frontPattern"), frontList: $("frontList"), frontListLabel: $("frontListLabel"), frontCn: $("frontCn"),
    frontMain: document.querySelector(".front-main"),
    backCat: $("backCat"), backNo: $("backNo"), backTitle: $("backTitle"),
    backPattern: $("backPattern"),
    backPairs: $("backPairs"), backTip: $("backTip"),
    empty: $("emptyState"),
    btnShuffle: $("btnShuffle"), btnWeak: $("btnWeak"),
    btnPrev: $("btnPrev"), btnNext: $("btnNext"), btnFlip: $("btnFlip"),
    btnReset: $("btnReset"), btnTheme: $("btnTheme")
  };

  const state = {
    cat: "全部",
    weakOnly: false,
    shuffled: false,
    order: [],       // array of card objects in current display order
    idx: 0,
    flipped: false,
    mastery: {}      // id -> 1 | 2 | 3
  };

  /* ---------- theme ---------- */
  const THEME_KEY = "xianzi-theme";

  function currentTheme() {
    return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  }

  function applyTheme(theme, persist) {
    document.documentElement.setAttribute("data-theme", theme);
    const meta = document.getElementById("metaTheme");
    if (meta) meta.setAttribute("content", theme === "dark" ? "#131018" : "#f8f5f0");
    if (el.btnTheme) {
      const label = theme === "dark" ? "切换到日间模式" : "切换到夜间模式";
      el.btnTheme.title = label;
      el.btnTheme.setAttribute("aria-label", label);
      el.btnTheme.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
    }
    if (persist) {
      try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* ignore */ }
    }
  }

  function toggleTheme() {
    applyTheme(currentTheme() === "dark" ? "light" : "dark", true);
  }

  /* ---------- persistence ---------- */
  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d && typeof d === "object") {
        if (d.mastery && typeof d.mastery === "object") state.mastery = d.mastery;
        if (typeof d.cat === "string") state.cat = d.cat;
        if (typeof d.weakOnly === "boolean") state.weakOnly = d.weakOnly;
        if (typeof d.shuffled === "boolean") state.shuffled = d.shuffled;
      }
    } catch (e) { /* ignore corrupt storage */ }
  }
  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        mastery: state.mastery, cat: state.cat,
        weakOnly: state.weakOnly, shuffled: state.shuffled
      }));
    } catch (e) { /* quota or private mode */ }
  }

  /* ---------- deck building ---------- */
  function baseList() {
    let list = state.cat === "全部" ? CARDS.slice() : CARDS.filter((c) => c.cat === state.cat);
    if (state.weakOnly) list = list.filter((c) => (state.mastery[c.id] || 0) < 2);
    if (state.shuffled) list = shuffle(list);
    return list;
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function rebuild(keepId) {
    const prevId = keepId || (state.order[state.idx] && state.order[state.idx].id);
    state.order = baseList();
    const i = state.order.findIndex((c) => c.id === prevId);
    state.idx = i >= 0 ? i : 0;
    state.flipped = false;
    render();
  }

  /* ---------- render ---------- */
  function pad(n) { return String(n).padStart(2, "0"); }

  function render() {
    const total = state.order.length;
    const card = state.order[state.idx];

    el.empty.classList.toggle("show", total === 0);
    el.card.style.visibility = total === 0 ? "hidden" : "visible";

    // stats
    const masteredAll = CARDS.filter((c) => (state.mastery[c.id] || 0) === 3).length;
    el.statMastered.textContent = masteredAll;
    el.statTotal.textContent = CARDS.length;

    // chips
    el.filters.querySelectorAll(".chip").forEach((btn) => {
      const cat = btn.dataset.cat;
      const n = cat === "全部" ? CARDS.length : CARDS.filter((c) => c.cat === cat).length;
      btn.querySelector("em").textContent = n;
      btn.classList.toggle("active", cat === state.cat);
    });

    el.btnShuffle.classList.toggle("on", state.shuffled);
    el.btnWeak.classList.toggle("on", state.weakOnly);

    // progress within current deck
    const done = state.order.filter((c) => (state.mastery[c.id] || 0) === 3).length;
    el.progressFill.style.width = total ? (done / total) * 100 + "%" : "0%";
    el.counter.textContent = total ? (state.idx + 1) + " / " + total : "0 / 0";

    if (!card) return;

    const isPattern = card.type === "pattern";

    el.frontCat.textContent = card.cat;
    el.backCat.textContent = card.cat;
    el.frontNo.textContent = pad(state.idx + 1);
    el.backNo.textContent = pad(state.idx + 1);
    el.frontTitle.textContent = card.title || (card.topic ? card.topic + " · " + card.no : "—");
    el.backTitle.textContent = el.frontTitle.textContent;
    el.frontPrompt.textContent = card.front;
    el.frontCn.textContent = card.cnq || "";

    // 句型卡：正面给结构 + 场景，背面重复结构做提醒
    el.frontPattern.textContent = card.pattern || "";
    el.frontPattern.classList.toggle("show", isPattern && !!card.pattern);
    el.backPattern.textContent = card.pattern || "";
    el.backPattern.classList.toggle("show", isPattern && !!card.pattern);

    // 句型卡正面也给中文例句：先翻译，再翻面看英文
    el.frontList.innerHTML = "";
    if (isPattern) {
      (card.pairs || []).forEach((p) => {
        if (!p.cn) return;
        const li = document.createElement("li");
        li.textContent = p.cn;
        el.frontList.appendChild(li);
      });
    }
    const hasCnList = el.frontList.children.length > 0;
    el.frontList.classList.toggle("show", hasCnList);
    el.frontListLabel.classList.toggle("show", hasCnList);
    if (el.frontMain) el.frontMain.scrollTop = 0;

    el.backPairs.classList.toggle("cn-first", isPattern);
    el.backPairs.innerHTML = "";
    (card.pairs || []).forEach((p) => {
      const wrap = document.createElement("div");
      wrap.className = "pair";

      const en = document.createElement("div");
      en.className = "pair-en";
      en.textContent = p.en || "";

      const cn = document.createElement("div");
      cn.className = "pair-cn";
      cn.textContent = p.cn || "";

      // 句型卡：中文在上、英文在下；其余卡片保持英文在上、中文在下
      if (isPattern) {
        wrap.appendChild(cn);
        wrap.appendChild(en);
      } else {
        wrap.appendChild(en);
        if (p.cn) wrap.appendChild(cn);
      }
      el.backPairs.appendChild(wrap);
    });
    el.backTip.textContent = card.tip || "";
    el.backPairs.scrollTop = 0;

    el.cardInner.classList.toggle("flipped", state.flipped);
    document.body.classList.toggle("is-flipped", state.flipped);
  }

  function flip() {
    if (!state.order.length) return;
    state.flipped = !state.flipped;
    el.cardInner.classList.toggle("flipped", state.flipped);
  }

  function go(delta) {
    if (!state.order.length) return;
    state.idx = (state.idx + delta + state.order.length) % state.order.length;
    state.flipped = false;
    render();
  }

  function animateOut(dir, cb) {
    el.card.classList.add(dir > 0 ? "gone-left" : "gone-right");
    setTimeout(() => {
      el.card.classList.remove("gone-left", "gone-right");
      cb();
    }, 190);
  }

  function rate(level) {
    const card = state.order[state.idx];
    if (!card) return;
    state.mastery[card.id] = level;
    save();
    animateOut(1, () => {
      if (state.weakOnly && level >= 2) {
        // 只练不熟模式下，已掌握的卡片即时从队列里移除
        state.order.splice(state.idx, 1);
        if (state.idx >= state.order.length) state.idx = 0;
      } else {
        state.idx = (state.idx + 1) % state.order.length;
      }
      state.flipped = false;
      render();
    });
  }

  /* ---------- events ---------- */
  el.filters.addEventListener("click", (e) => {
    const btn = e.target.closest(".chip");
    if (!btn) return;
    state.cat = btn.dataset.cat;
    save();
    rebuild();
  });

  el.cardInner.addEventListener("click", flip);
  el.btnFlip.addEventListener("click", flip);
  el.btnPrev.addEventListener("click", () => go(-1));
  el.btnNext.addEventListener("click", () => go(1));

  el.btnShuffle.addEventListener("click", () => {
    state.shuffled = !state.shuffled;
    save();
    rebuild();
  });

  el.btnWeak.addEventListener("click", () => {
    state.weakOnly = !state.weakOnly;
    save();
    rebuild();
  });

  document.querySelectorAll(".act").forEach((b) => {
    b.addEventListener("click", () => rate(Number(b.dataset.level)));
  });

  el.btnReset.addEventListener("click", () => {
    if (!confirm("清空所有学习记录？此操作无法撤销。")) return;
    state.mastery = {};
    save();
    rebuild();
  });

  el.btnTheme.addEventListener("click", toggleTheme);

  document.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
    if (e.code === "Space") { e.preventDefault(); flip(); }
    else if (e.key === "ArrowLeft") go(-1);
    else if (e.key === "ArrowRight") go(1);
    else if (e.key === "1") rate(1);
    else if (e.key === "2") rate(2);
    else if (e.key === "3") rate(3);
    else if (e.key === "t" || e.key === "T") toggleTheme();
  });

  // touch swipe
  let sx = 0, sy = 0, tracking = false;
  el.card.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1) return;
    sx = e.touches[0].clientX; sy = e.touches[0].clientY; tracking = true;
  }, { passive: true });
  el.card.addEventListener("touchend", (e) => {
    if (!tracking) return;
    tracking = false;
    const dx = e.changedTouches[0].clientX - sx;
    const dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) go(dx < 0 ? 1 : -1);
  }, { passive: true });

  /* ---------- boot ---------- */
  load();
  applyTheme(currentTheme(), false);
  rebuild();
})();
