// 用法: node tools/shot.cjs <url> <out.png> [skin] [waitMs] [action-js]
// 带插件启动 Chromium，打开 B 站页面截图，并打印页面报错。
const { chromium } = require('playwright');
const path = require('path');
const ext = path.resolve(__dirname, '../extension');
const [url, out, skin = 'dingtalk', wait = '6000', action] = process.argv.slice(2);
(async () => {
  const ctx = await chromium.launchPersistentContext(require('fs').mkdtempSync(require('os').tmpdir() + '/bilidd-'), {
    channel: 'chromium', headless: true, viewport: { width: 1440, height: 900 }, locale: 'zh-CN',
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  page.on('pageerror', e => console.log('[pageerror]', e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::|CORS/.test(m.text())) console.log('[console]', m.text().slice(0, 200)); });
  await page.addInitScript(s => { try { localStorage.setItem('bilishu-im-skin', s); } catch {} }, skin);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(+wait);
  if (action) { console.log('[action]', await page.evaluate(action)); await page.waitForTimeout(3000); }
  console.log('[skinClass]', await page.evaluate(() => document.documentElement.className));
  await page.screenshot({ path: out });
  await ctx.close();
})();
