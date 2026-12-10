/* ============================================================
 *  likes.js —— 点赞数功能（数据存在 Supabase）
 *  依赖：supabase-js（index.html 已通过 CDN 引入）+ supabase-config.js
 *
 *  设计说明（小白版）：
 *  - 点赞数是「所有人共享」的数字，存在 Supabase 表 quotes_stats。
 *  - 同一台浏览器对同一句话只能点一次（用 localStorage 记录），
 *    防止误触重复刷数；无痕窗口 / 其他设备仍可再次点赞（因为没有登录系统）。
 *  - 未配置密钥或网络出错时，按钮自动隐藏 / 静默失败，不影响收藏和抽签。
 * ============================================================ */
(function () {
  "use strict";

  var cfg = window.SUPABASE_CONFIG || {};
  var notConfigured =
    !cfg.url ||
    cfg.url.indexOf("xxxx") !== -1 ||
    !cfg.anonKey ||
    cfg.anonKey.indexOf("xxxx") !== -1 ||
    !window.supabase;

  var client = notConfigured ? null : window.supabase.createClient(cfg.url, cfg.anonKey);

  // 本机已点赞记录（仅用于防止同一浏览器重复点击）
  var LIKED_KEY = "organic_liked_quotes_v1";
  var liked = new Set();
  try {
    JSON.parse(localStorage.getItem(LIKED_KEY) || "[]").forEach(function (t) { liked.add(t); });
  } catch (e) { /* 忽略损坏的本地数据 */ }

  function saveLiked() {
    try { localStorage.setItem(LIKED_KEY, JSON.stringify(Array.from(liked))); } catch (e) {}
  }

  // 内存缓存：text -> 点赞数，避免重复请求
  var cache = new Map();
  var pending = new Map();

  function fetchCount(text) {
    if (cache.has(text)) return Promise.resolve(cache.get(text));
    if (pending.has(text)) return pending.get(text);
    if (!client) return Promise.resolve(0);

    var p = client
      .from("quotes_stats")
      .select("count")
      .eq("text", text)
      .maybeSingle()
      .then(function (res) {
        var n = res.data ? (res.data.count || 0) : 0;
        cache.set(text, n);
        pending.delete(text);
        return n;
      })
      .catch(function (err) {
        pending.delete(text);
        console.warn("读取点赞数失败：", err);
        return 0;
      });

    pending.set(text, p);
    return p;
  }

  // 调用数据库里的自增函数 increment_quote_count（原子操作，多人同时点也不会错）
  function increment(text) {
    if (!client) return Promise.resolve(null);
    return client.rpc("increment_quote_count", { p_text: text }).then(function (res) {
      if (res.error) throw res.error;
      var n = res.data;
      cache.set(text, n);
      return n;
    });
  }

  /* 在指定容器里挂载一个点赞按钮
   * container: 页面上的占位 div；text: 这句话的完整文字（作为数据库唯一键）
   */
  function mount(container, text) {
    if (!container) return;
    container.innerHTML = "";

    // 没配置 Supabase：直接不显示按钮，网站其余功能正常
    if (!client) {
      container.style.display = "none";
      return;
    }
    container.style.display = "";

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className =
      "like-btn inline-flex items-center gap-1.5 h-9 px-4 rounded-full border-2 border-moss/40 text-moss text-xs font-bold " +
      "hover:bg-moss/10 hover:scale-105 active:scale-95 transition-all duration-200";
    btn.setAttribute("aria-pressed", "false");
    btn.innerHTML =
      '<span class="like-icon text-sm leading-none">♡</span>' +
      '<span class="like-label">点赞</span>' +
      '<span class="like-count">…</span>';
    container.appendChild(btn);

    var countEl = btn.querySelector(".like-count");
    var iconEl = btn.querySelector(".like-icon");
    var labelEl = btn.querySelector(".like-label");

    function paint(n) {
      countEl.textContent = n;
      var isLiked = liked.has(text);
      btn.setAttribute("aria-pressed", isLiked ? "true" : "false");
      iconEl.textContent = isLiked ? "♥" : "♡";
      labelEl.textContent = isLiked ? "已赞" : "点赞";
      btn.classList.toggle("bg-moss/10", isLiked);
      btn.classList.toggle("border-moss", isLiked);
    }

    fetchCount(text).then(paint);

    btn.addEventListener("click", function (e) {
      e.stopPropagation(); // 收藏卡片本身可点开弹窗，避免触发卡片点击
      if (liked.has(text)) return; // 本设备已赞过，不重复计数

      btn.disabled = true;
      btn.style.opacity = "0.7";

      increment(text)
        .then(function (n) {
          liked.add(text);
          saveLiked();
          if (typeof n === "number") {
            paint(n);
          } else {
            fetchCount(text).then(paint);
          }
        })
        .catch(function (err) {
          console.warn("点赞失败：", err);
          btn.disabled = false;
          btn.style.opacity = "";
          countEl.textContent = "重试";
        });
    });
  }

  window.Likes = { mount: mount, enabled: !!client };
})();
