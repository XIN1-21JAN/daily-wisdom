(function () {
  const Q = window.QUOTES;
  const UI = Q.ui;

  // ===== 填充 UI 文案 =====
  document.getElementById("siteName").textContent = UI.siteName;
  document.getElementById("heroTitle").innerHTML = UI.heroTitle;
  document.getElementById("heroSub").textContent = UI.heroSub;
  document.getElementById("todayLabel").textContent = UI.todayLabel;
  document.getElementById("todaySource").textContent = UI.todaySource;
  document.getElementById("drawSectionTitle").textContent = UI.drawSectionTitle;
  document.getElementById("drawText").textContent = UI.drawEmpty;
  document.getElementById("drawAgain").textContent = UI.drawAgainText;
  document.getElementById("favEmptyTitle").textContent = UI.favEmptyTitle;
  document.getElementById("favEmptyDesc").textContent = UI.favEmptyDesc;

  // ===== 今日嘉言 =====
  function getDailyQuote() {
    const list = Q.daily;
    if (!list.length) return "（請在 quotes.js 中添加句子）";
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 0);
    const dayIndex = Math.floor((now - start) / 86400000);
    return list[dayIndex % list.length];
  }

  const todayQuoteText = getDailyQuote();
  document.getElementById("todayQuote").textContent = `「${todayQuoteText}」`;
  document.getElementById("todayDate").textContent = new Date().toLocaleDateString("zh-CN", {
    month: "long", day: "numeric", weekday: "long"
  });

  // ===== 页面切换 =====
  const pageWisdom = document.getElementById("page-wisdom");
  const pageDraw = document.getElementById("page-draw");
  const pageCollection = document.getElementById("page-collection");

  function showPage(name) {
    [pageWisdom, pageDraw, pageCollection].forEach(p => p.classList.remove("active"));
    if (name === "wisdom") pageWisdom.classList.add("active");
    if (name === "draw") pageDraw.classList.add("active");
    if (name === "collection") pageCollection.classList.add("active");
    window.scrollTo(0, 0);
  }

  document.getElementById("navHome").addEventListener("click", (e) => {
    e.preventDefault();
    showPage("wisdom");
  });
  document.getElementById("navDrawLink").addEventListener("click", (e) => {
    e.preventDefault();
    showPage("draw");
  });
  document.getElementById("navCollectionLink").addEventListener("click", (e) => {
    e.preventDefault();
    showPage("collection");
    renderFavs();
  });
  document.getElementById("navDraw").addEventListener("click", () => {
    showPage("draw");
  });
  document.getElementById("backHome").addEventListener("click", () => {
    showPage("wisdom");
  });

  // ===== 收藏 =====
  const STORAGE_KEY = "organic_favs_v1";
  const favs = new Map(JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"));

  const favList    = document.getElementById("favList");
  const emptyState = document.getElementById("emptyState");
  const favCount   = document.getElementById("favCount");
  const favToday   = document.getElementById("favToday");

  const favModal    = document.getElementById("favModal");
  const modalText   = document.getElementById("modalText");
  const modalType   = document.getElementById("modalType");
  const closeModal  = document.getElementById("closeModal");
  const modalRemove = document.getElementById("modalRemove");

  let modalId = null;

  favToday.dataset.text = todayQuoteText;
  favToday.dataset.label = UI.favBtn;

  function saveFavs() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...favs.entries()]));
  }

  function renderFavs() {
    favList.innerHTML = "";
    favCount.textContent = `${UI.favCountPrefix} ${favs.size} ${UI.favCountSuffix}`;
    emptyState.style.display = favs.size ? "none" : "block";

    const radii = [
      "rounded-[2rem] rounded-tl-[3rem]",
      "rounded-[2rem] rounded-br-[3rem]",
      "rounded-[2rem] rounded-tr-[3rem]",
      "rounded-[2rem] rounded-bl-[3rem]",
      "rounded-[2rem] rounded-tl-[4rem]",
      "rounded-[2rem] rounded-br-[4rem]",
    ];

    [...favs.entries()].forEach(([id, text], i) => {
      const row = document.createElement("article");
      row.className = `card-hover bg-cream border border-wood/50 ${radii[i % radii.length]} shadow-soft p-6 md:p-8 cursor-pointer`;
      row.dataset.id = id;
      row.innerHTML = `
        <div class="flex items-start justify-between gap-4">
          <div class="min-w-0">
            <p class="text-xs text-hay mb-3 flex items-center gap-2">
              <span>收藏</span><span class="w-1 h-1 rounded-full bg-hay/50"></span>
              <span>${id.startsWith("draw") ? "籤文" : "嘉言"}</span>
            </p>
            <p class="font-serif text-lg leading-relaxed text-humus">「${text}」</p>
          </div>
          <svg class="shrink-0 mt-1 text-moss" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 6 6 6-6 6"/></svg>
        </div>
      `;
      row.addEventListener("click", () => openModal(id, text));
      favList.appendChild(row);
    });
  }

  function openModal(id, text) {
    modalId = id;
    modalText.textContent = `「${text}」`;
    modalType.textContent = id.startsWith("draw") ? "籤文 · 收藏" : "嘉言 · 收藏";
    favModal.classList.remove("hidden");
    favModal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeModalFn() {
    favModal.classList.add("hidden");
    favModal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    modalId = null;
  }

  closeModal.addEventListener("click", closeModalFn);
  favModal.addEventListener("click", (e) => {
    if (e.target === favModal) closeModalFn();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !favModal.classList.contains("hidden")) closeModalFn();
  });

  modalRemove.addEventListener("click", () => {
    if (!modalId) return;
    favs.delete(modalId);
    saveFavs();
    renderFavs();
    syncFavButtons();
    closeModalFn();
  });

  function syncFavButtons() {
    const isTodayFav = favs.has("w-today");
    favToday.classList.toggle("is-fav", isTodayFav);
    favToday.textContent = isTodayFav ? UI.favBtnActive : UI.favBtn;

    const favDrawBtn = document.getElementById("favDraw");
    if (favDrawBtn.dataset.id) {
      const isDrawFav = favs.has(favDrawBtn.dataset.id);
      favDrawBtn.classList.toggle("is-fav", isDrawFav);
      favDrawBtn.textContent = isDrawFav ? UI.favDrawBtnActive : UI.favDrawBtn;
    }
  }

  favToday.addEventListener("click", () => {
    if (favs.has("w-today")) {
      favs.delete("w-today");
    } else {
      favs.set("w-today", todayQuoteText);
    }
    saveFavs();
    renderFavs();
    syncFavButtons();
  });

  // ===== 抽籤：尽量不重复 =====
  const DRAW_SEEN_KEY = "organic_draw_seen_v1";
  const drawAgain  = document.getElementById("drawAgain");
  const drawTopBtn = document.getElementById("drawTopBtn");
  const drawText   = document.getElementById("drawText");
  const drawResult = document.getElementById("drawResult");
  const favDraw    = document.getElementById("favDraw");

  let currentDrawId = null;
  let currentDrawText = null;

  function loadSeen() {
    try {
      return JSON.parse(localStorage.getItem(DRAW_SEEN_KEY) || "[]");
    } catch {
      return [];
    }
  }
  function saveSeen(arr) {
    localStorage.setItem(DRAW_SEEN_KEY, JSON.stringify(arr));
  }

  function pickUnseen() {
    const pool = Q.daily;
    if (!pool.length) return null;
    let seen = loadSeen().filter(i => i >= 0 && i < pool.length);
    if (seen.length >= pool.length) {
      seen = [];
      saveSeen(seen);
    }
    const unseen = [];
    for (let i = 0; i < pool.length; i++) {
      if (!seen.includes(i)) unseen.push(i);
    }
    const idx = unseen[Math.floor(Math.random() * unseen.length)];
    seen.push(idx);
    saveSeen(seen);
    return { idx, text: pool[idx] };
  }

  function draw() {
    const picked = pickUnseen();
    if (!picked) {
      drawText.textContent = "（請在 quotes.js 中添加句子）";
      return;
    }
    currentDrawText = picked.text;
    currentDrawId = "draw-" + Date.now() + "-" + picked.idx;

    drawText.textContent = `「${picked.text}」`;
    drawResult.classList.remove("draw-enter");
    void drawResult.offsetWidth;
    drawResult.classList.add("draw-enter");

    favDraw.disabled = false;
    favDraw.dataset.id = currentDrawId;
    favDraw.dataset.text = picked.text;
    favDraw.classList.remove("is-fav");
    favDraw.textContent = UI.favDrawBtn;
    favDraw.classList.remove("hidden-important");
  }

  drawAgain.addEventListener("click", draw);
  drawTopBtn.addEventListener("click", draw);

  favDraw.addEventListener("click", () => {
    if (!currentDrawId) return;
    if (favs.has(currentDrawId)) {
      favs.delete(currentDrawId);
    } else {
      favs.set(currentDrawId, currentDrawText);
    }
    saveFavs();
    renderFavs();
    syncFavButtons();
  });

  // ===== 初始化 =====
  renderFavs();
  syncFavButtons();
  showPage("wisdom");
})();
