/* ============================================================
 *  likes.js —— 收藏数 / 点赞数 数据层（数据存在 Supabase）
 *  依赖：supabase-js（index.html 已通过 CDN 引入）+ supabase-config.js
 *
 *  说明：
 *  - 网页上不再有独立的「点赞」按钮；点击「收藏」会调用 +1，取消收藏调用 -1。
 *  - 「我的收藏」页面卡片上的数字通过 getCount / fetchCounts 读取。
 *  - 未配置密钥或网络出错时静默失败，不影响本地收藏、抽签、音乐播放。
 * ============================================================ */
(function () {
  "use strict";

  var cfg = window.SUPABASE_CONFIG || {};
  var notConfigured =
    !cfg.url || cfg.url.indexOf("xxxx") !== -1 ||
    !cfg.anonKey || cfg.anonKey.indexOf("xxxx") !== -1 ||
    !window.supabase;

  var client = notConfigured ? null : window.supabase.createClient(cfg.url, cfg.anonKey);

  var cache = new Map();    // text -> count
  var pending = new Map();  // text -> Promise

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
        console.warn("读取收藏数失败：", err);
        return 0;
      });

    pending.set(text, p);
    return p;
  }

  // 批量读取（收藏页一次加载多条）
  function fetchCounts(texts) {
    var missing = (texts || []).filter(function (t) { return t && !cache.has(t); });
    if (!client || !missing.length) return Promise.resolve();
    return client
      .from("quotes_stats")
      .select("text,count")
      .in("text", missing)
      .then(function (res) {
        (res.data || []).forEach(function (r) { cache.set(r.text, r.count || 0); });
        missing.forEach(function (t) { if (!cache.has(t)) cache.set(t, 0); });
      })
      .catch(function (err) { console.warn("批量读取收藏数失败：", err); });
  }

  // 读取所有被收藏过（count>0）的句子，用于收藏页合并展示（含其他用户收藏）
  function fetchAllCounts() {
    if (!client) return Promise.resolve([]);
    return client
      .from("quotes_stats")
      .select("text,count")
      .gt("count", 0)
      .then(function (res) {
        var rows = res.data || [];
        rows.forEach(function (r) { cache.set(r.text, r.count || 0); });
        return rows;
      })
      .catch(function (err) { console.warn("读取全部收藏失败：", err); return []; });
  }

  // 收藏 +1（数据库原子自增）
  function increment(text) {
    if (!client || !text) return Promise.resolve(null);
    return client.rpc("increment_quote_count", { p_text: text })
      .then(function (res) {
        if (res.error) throw res.error;
        cache.set(text, res.data);
        return res.data;
      })
      .catch(function (err) {
        console.warn("收藏数 +1 失败：", err);
        return null;
      });
  }

  // 取消收藏 -1（最低为 0）
  function decrement(text) {
    if (!client || !text) return Promise.resolve(null);
    return client.rpc("decrement_quote_count", { p_text: text })
      .then(function (res) {
        if (res.error) throw res.error;
        cache.set(text, res.data);
        return res.data;
      })
      .catch(function (err) {
        console.warn("收藏数 -1 失败：", err);
        return null;
      });
  }

  window.Likes = {
    enabled: !!client,
    getCount: fetchCount,
    fetchCounts: fetchCounts,
    fetchAllCounts: fetchAllCounts,
    increment: increment,
    decrement: decrement
  };
})();
