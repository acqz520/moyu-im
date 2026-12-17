// 检查插件开关：弹出面板里关掉 B 站后，已打开的 B 站标签页自动刷新回原版；再打开恢复皮肤；
// 总开关关掉后所有站点脚本都注销，图标显示「关」。
// 用法: NODE_PATH=$(npm root -g) node tools/test-toggle.cjs
const { chromium } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path');
const ext = path.resolve(__dirname, '../extension');
const ok = (cond, msg) => { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) process.exitCode = 1; };

(async () => {
  const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(os.tmpdir() + '/moyu-'), {
    channel: 'chromium', headless: true, viewport: { width: 1440, height: 900 }, locale: 'zh-CN',
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  });
  let sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker');
  const extId = sw.url().split('/')[2];
  const registered = () => sw.evaluate(async () => (await chrome.scripting.getRegisteredContentScripts()).map(s => s.id).sort().join(','));
  const badge = () => sw.evaluate(() => chrome.action.getBadgeText({}));
  await new Promise(r => setTimeout(r, 1000));
  ok((await registered()) === 'bilibili,xhs', `默认两个站点都注册了（${await registered()}）`);

  const bili = ctx.pages()[0] || await ctx.newPage();
  const skinned = () => bili.evaluate(() => document.documentElement.classList.contains('im-theme')).catch(() => false);
  await bili.goto('https://www.bilibili.com/', { waitUntil: 'domcontentloaded' });
  await bili.waitForTimeout(6000);
  ok(await skinned(), 'B 站默认是钉钉皮肤');

  const popup = await ctx.newPage();
  await popup.goto(`chrome-extension://${extId}/popup.html`);
  await popup.waitForSelector('input[data-site="bilibili"]');
  ok((await popup.textContent('#sites')).includes('B 站') && (await popup.textContent('#sites')).includes('小红书'), '面板列出 B 站和小红书');

  // 关掉 B 站：标签页应被自动刷新回原版
  const reloaded = bili.waitForEvent('load', { timeout: 30000 });
  await popup.click('input[data-site="bilibili"]', { force: true });
  await reloaded;
  await bili.waitForTimeout(5000);
  ok(!(await skinned()), '关掉 B 站后，B 站标签页自动刷新成原版');
  ok((await registered()) === 'xhs', `只剩小红书的脚本（${await registered()}）`);

  // 再打开
  const reloaded2 = bili.waitForEvent('load', { timeout: 30000 });
  await popup.click('input[data-site="bilibili"]', { force: true });
  await reloaded2;
  await bili.waitForTimeout(6000);
  ok(await skinned(), '重新打开后 B 站恢复钉钉皮肤');

  // 总开关
  const reloaded3 = bili.waitForEvent('load', { timeout: 30000 });
  await popup.click('#enabled', { force: true });
  await reloaded3;
  await bili.waitForTimeout(5000);
  ok(!(await skinned()) && (await registered()) === '' && (await badge()) === '关', `总开关关掉：皮肤消失、脚本全注销、图标显示「${await badge()}」`);
  ok(await popup.$eval('input[data-site="bilibili"]', el => el.disabled), '总开关关掉时站点开关变灰');

  // 状态保存：重开面板仍是关
  await popup.reload();
  await popup.waitForSelector('#enabled');
  ok(!(await popup.$eval('#enabled', el => el.checked)), '重新打开面板，总开关仍是关');
  await popup.click('#enabled', { force: true });
  await popup.waitForTimeout(800);
  ok((await registered()) === 'bilibili,xhs' && (await badge()) === '', '总开关打开后两个站点恢复，图标去掉「关」');
  await popup.screenshot({ path: path.resolve(__dirname, '../shots/popup.png'), clip: { x: 0, y: 0, width: 260, height: 200 } });
  await ctx.close();
})();
