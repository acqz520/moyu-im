// moyu-im 后台：按开关状态动态注册各站点的皮肤脚本。
// 关掉时直接注销脚本，页面里一行皮肤代码都不会跑；切换后自动刷新对应站点的标签页。
const SITES = {
  bilibili: {
    name: "B 站",
    matches: ["https://www.bilibili.com/*", "https://search.bilibili.com/*"],
    js: ["bilibili/bilishu.js", "bilibili/stats.js"],
    css: ["bilibili/fixes.css"],
  },
  xhs: {
    name: "小红书",
    matches: ["https://www.xiaohongshu.com/*"],
    js: ["xhs/shim.js", "xhs/xhs-im.js"],
    css: ["xhs/fixes.css"],
  },
};
const DEFAULTS = { enabled: true, sites: { bilibili: true, xhs: true } };

async function getState() {
  const { state } = await chrome.storage.local.get("state");
  return {
    enabled: state?.enabled ?? DEFAULTS.enabled,
    sites: { ...DEFAULTS.sites, ...(state?.sites || {}) },
  };
}

function siteOn(state, id) {
  return state.enabled && state.sites[id] !== false;
}

// 让已注册的脚本和开关状态一致；返回状态有变化的站点
async function sync(prev) {
  const state = await getState();
  const registered = new Set((await chrome.scripting.getRegisteredContentScripts()).map((s) => s.id));
  const changed = [];
  for (const [id, site] of Object.entries(SITES)) {
    const want = siteOn(state, id);
    const has = registered.has(id);
    if (want && !has) {
      await chrome.scripting.registerContentScripts([{
        id,
        matches: site.matches,
        js: site.js,
        css: site.css,
        runAt: "document_start",
        world: "MAIN",
        persistAcrossSessions: true,
      }]);
    } else if (!want && has) {
      await chrome.scripting.unregisterContentScripts({ ids: [id] });
    }
    if (prev && siteOn(prev, id) !== want) changed.push(id);
  }
  await updateBadge(state);
  return changed;
}

async function updateBadge(state) {
  const allOff = !state.enabled || Object.keys(SITES).every((id) => state.sites[id] === false);
  await chrome.action.setBadgeText({ text: allOff ? "关" : "" });
  await chrome.action.setBadgeBackgroundColor({ color: "#8f959e" });
  await chrome.action.setTitle({ title: allOff ? "摸鱼 IM 皮肤：已关闭" : "摸鱼 IM 皮肤：已开启" });
}

async function reloadTabs(siteIds) {
  for (const id of siteIds) {
    const tabs = await chrome.tabs.query({ url: SITES[id].matches });
    for (const t of tabs) chrome.tabs.reload(t.id);
  }
}

async function setState(next) {
  const prev = await getState();
  await chrome.storage.local.set({ state: next });
  const changed = await sync(prev);
  await reloadTabs(changed);
  return getState();
}

chrome.runtime.onInstalled.addListener(() => sync());
chrome.runtime.onStartup.addListener(() => sync());

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  (async () => {
    if (msg?.type === "get") reply({ state: await getState(), sites: SITES });
    else if (msg?.type === "set") reply({ state: await setState(msg.state) });
  })();
  return true; // 异步回复
});

// 快捷键：一键开关全部（默认 Alt+Shift+M，可在 chrome://extensions/shortcuts 改）
chrome.commands.onCommand.addListener(async (cmd) => {
  if (cmd !== "toggle-all") return;
  const state = await getState();
  await setState({ ...state, enabled: !state.enabled });
});
