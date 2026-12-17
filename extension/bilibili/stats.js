// moyu-im：B 站推荐流的卡片上只有播放量，没有点赞、收藏、评论数。
// 鼠标在一条视频消息的气泡上停留 250ms 后，请求一次 B 站公开的视频信息接口把数字补上。
// 同一个视频只请求一次（结果缓存），同时最多 2 个请求，避免快速划过时连发。
(() => {
  const API = "https://api.bilibili.com/x/web-interface/view?bvid=";
  const HOVER_DELAY = 250;
  const MAX_INFLIGHT = 2;
  const cache = new Map(); // bvid -> stat | Promise
  let inflight = 0;
  let timer = 0;
  let pendingMsg = null;

  function fmt(n) {
    if (typeof n !== "number" || !Number.isFinite(n) || n <= 0) return "0";
    if (n >= 1e8) return (n / 1e8).toFixed(1).replace(/\.0$/, "") + "亿";
    if (n >= 1e4) return (n / 1e4).toFixed(1).replace(/\.0$/, "") + "万";
    return String(n);
  }

  function bvidOf(msg) {
    const href = msg.dataset.href || "";
    const m = href.match(/\/video\/(BV[0-9A-Za-z]{10})/);
    return m ? m[1] : "";
  }

  function setBtn(msg, action, label, value) {
    const btn = msg.querySelector(`.im-msg-tools [data-action="${action}"]`);
    if (!btn) return;
    const text = fmt(value);
    btn.dataset.count = text;
    btn.title = text === "0" ? label : `${label} ${text}`;
    let num = btn.querySelector(".im-tool-num");
    if (!num) {
      num = document.createElement("span");
      num.className = "im-tool-num";
      btn.appendChild(num);
    }
    num.textContent = text;
  }

  function apply(msg, stat) {
    setBtn(msg, "thread", "评论", stat.reply);
    setBtn(msg, "repost", "收藏", stat.favorite);
    setBtn(msg, "like", "点赞", stat.like);
    const views = msg.querySelector('.im-msg-tools [data-action="analytics"]');
    if (views) views.title = `播放 ${fmt(stat.view)}`;
  }

  async function load(bvid) {
    const hit = cache.get(bvid);
    if (hit) return hit;
    if (inflight >= MAX_INFLIGHT) return null;
    inflight++;
    const p = fetch(API + bvid, { credentials: "include" })
      .then((r) => r.json())
      .then((j) => {
        if (j && j.code === 0 && j.data && j.data.stat) {
          cache.set(bvid, j.data.stat);
          return j.data.stat;
        }
        cache.delete(bvid); // 失败（比如被限频）不缓存，下次悬停再试
        return null;
      })
      .catch(() => {
        cache.delete(bvid);
        return null;
      })
      .finally(() => {
        inflight--;
      });
    cache.set(bvid, p);
    return p;
  }

  async function fill(msg) {
    const bvid = bvidOf(msg);
    if (!bvid) return;
    const stat = await load(bvid);
    if (stat && msg.isConnected) apply(msg, stat);
    else if (pendingMsg === msg) pendingMsg = null; // 没取到，下次悬停再试
  }

  document.addEventListener("mouseover", (e) => {
    if (!document.documentElement.classList.contains("im-theme")) return;
    const hot = e.target.closest && e.target.closest(".im-chat-panel .im-msg-bubble, .im-chat-panel .im-msg-tools");
    const msg = hot && hot.closest(".im-msg");
    if (!msg || msg === pendingMsg) return;
    pendingMsg = msg;
    clearTimeout(timer);
    const bvid = bvidOf(msg);
    const hit = bvid && cache.get(bvid);
    if (hit && !(hit instanceof Promise)) {
      apply(msg, hit); // 已缓存：立刻显示（消息重新渲染后也能补回来）
      return;
    }
    timer = setTimeout(() => fill(msg), HOVER_DELAY);
  }, true);
})();
