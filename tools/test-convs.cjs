// 端到端检查假会话的新建、改名、发消息、刷新保留、删除，以及悬停条样式。
// 用法: NODE_PATH=$(npm root -g) node tools/test-convs.cjs
const { chromium } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path');
const ext = path.resolve(__dirname, '../extension');
const out = (n) => path.resolve(__dirname, '../shots', n);
const ok = (cond, msg) => { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) process.exitCode = 1; };

(async () => {
  const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(os.tmpdir() + '/bilidd-'), {
    channel: 'chromium', headless: true, viewport: { width: 1440, height: 900 }, locale: 'zh-CN',
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  });
  // 插件改成后台动态注册脚本：等注册完成再开页面，否则首次加载会抢在注册之前
  const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker');
  for (let i = 0; i < 50 && !(await sw.evaluate(async () => (await chrome.scripting.getRegisteredContentScripts()).length)); i++) await new Promise(r => setTimeout(r, 200));
  const page = ctx.pages()[0] || await ctx.newPage();
  // 未登录时 B 站会定时弹全屏登录框（.bili-mini-mask）挡住点击；只在测试里隐藏，插件本身不动它
  const hideLoginMask = () => page.addStyleTag({ content: '.bili-mini-mask{display:none!important}' });
  page.on('pageerror', e => { if (!/COLS|^undefined$/.test(e.message)) console.log('[pageerror]', e.message); });
  await page.goto('https://www.bilibili.com/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.im-list-panel .im-conv', { timeout: 45000 });
  await hideLoginMask();
  await page.waitForTimeout(2500);
  const names = () => page.$$eval('.im-list-panel .im-conv .im-conv-name', els => els.map(e => e.textContent.trim()));

  // 新建会话并改名
  await page.click('.im-titlebar [data-act="create"]');
  await page.waitForSelector('.dd-conv-name-input');
  await page.fill('.dd-conv-name-input', '周报讨论');
  await page.press('.dd-conv-name-input', 'Enter');
  await page.waitForTimeout(300);
  ok((await page.textContent('.im-colleague-view header strong')).trim() === '周报讨论', '新建后改名生效');
  ok((await names())[1] === '周报讨论', '新会话排在推荐流下面第一个');

  // 发消息
  await page.fill('.im-colleague-compose textarea', '本周进度：接口联调完成');
  await page.press('.im-colleague-compose textarea', 'Enter');
  await page.waitForTimeout(400);
  await page.screenshot({ path: out('conv-1-new.png') });

  // 老会话发一条，应该被顶到前面
  await page.click('.im-list-panel .im-conv[data-id="fake:5"]');
  await page.waitForSelector('.im-colleague-view[data-id="fake:5"]');
  await page.fill('.im-colleague-compose textarea', '收到');
  await page.press('.im-colleague-compose textarea', 'Enter');
  await page.waitForTimeout(400);
  ok((await names())[1] === '灰度发布值班', '发消息后会话被顶到最前');

  // 双击改老会话的名字
  await page.dblclick('.im-colleague-view header strong');
  await page.fill('.dd-conv-name-input', '灰度值班 · 12 月');
  await page.press('.dd-conv-name-input', 'Enter');
  await page.waitForTimeout(300);

  // 刷新后保留
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.im-list-panel .im-conv', { timeout: 45000 });
  await hideLoginMask();
  await page.waitForTimeout(2500);
  const after = await names();
  ok(after[1] === '灰度值班 · 12 月' && after[2] === '周报讨论', `刷新后顺序和名字保留：${after.slice(1, 4).join(' / ')}`);
  const preview = await page.textContent('.im-list-panel .im-conv[data-id^="fake:u"] .im-conv-info');
  ok(preview.includes('我：本周进度'), '列表预览显示最后一条消息');
  await page.click('.im-list-panel .im-conv[data-id^="fake:u"]');
  await page.waitForSelector('.im-colleague-view');
  ok((await page.textContent('.im-colleague-history')).includes('接口联调完成'), '刷新后历史消息还在');
  ok(!(await page.textContent('.im-colleague-compose')).includes('仅本地模拟会话'), '去掉了「仅本地模拟会话」');
  await page.screenshot({ path: out('conv-2-reload.png') });

  // 删除：点一次变红，再点一次删
  await page.click('.dd-conv-delete');
  await page.screenshot({ path: out('conv-3-armed.png'), clip: { x: 1100, y: 40, width: 340, height: 70 } });
  ok(await page.$('.im-colleague-view'), '第一次点删除不会立即删');
  await page.click('.dd-conv-delete');
  await page.waitForTimeout(400);
  ok(!(await names()).includes('周报讨论') && !(await page.$('.im-colleague-view')), '第二次点删除后会话消失');

  // 悬停条
  await page.click('.im-list-panel .im-conv[data-id="explore"]');
  await page.waitForTimeout(1500);
  const msg = page.locator('.im-chat-panel .im-msg').first();
  const bubble = msg.locator('.im-msg-bubble');
  const toolsEl = msg.locator('.im-msg-tools');
  const visible = () => toolsEl.evaluate(el => getComputedStyle(el).visibility === 'visible' && getComputedStyle(el).opacity !== '0');
  const rowBox = await msg.boundingBox(), bubBox = await bubble.boundingBox();
  await page.mouse.move(rowBox.x + rowBox.width - 20, bubBox.y + bubBox.height / 2); // 气泡右边的空白
  await page.waitForTimeout(400);
  ok(!(await visible()), '鼠标在行内空白处时不出悬停条');
  await bubble.hover();
  await page.waitForTimeout(2000);
  ok(await visible(), '鼠标在气泡上时出悬停条');
  const tb = await toolsEl.boundingBox(), bb = await bubble.boundingBox();
  const rightAligned = Math.abs((tb.x + tb.width) - (bb.x + bb.width)) <= 2;
  const leftAligned = Math.abs(tb.x - bb.x) <= 2;
  const alignOk = tb.width <= bb.width ? rightAligned : leftAligned; // 气泡比悬停条窄时改为左对齐
  ok(alignOk && tb.y < bb.y && tb.y + tb.height > bb.y,
    `悬停条贴在气泡上沿（${tb.width <= bb.width ? '右对齐' : '气泡较窄，左对齐'}；悬停条 ${Math.round(tb.x)}~${Math.round(tb.x + tb.width)}，气泡 ${Math.round(bb.x)}~${Math.round(bb.x + bb.width)}）`);
  await page.mouse.move(tb.x + tb.width / 2, tb.y + 6); // 移到悬停条露在气泡外的部分
  await page.waitForTimeout(300);
  ok(await visible(), '鼠标从气泡移到悬停条上不消失');
  await bubble.hover();
  await page.waitForTimeout(300);
  const shown = await msg.locator('.im-msg-tools').evaluate(el => Object.fromEntries([...el.querySelectorAll('.im-msg-tool')]
    .map(b => [b.dataset.action, [...b.querySelectorAll('.im-tool-num')].filter(n => getComputedStyle(n).display !== 'none').map(n => n.textContent).join('')])));
  const bv = (await msg.getAttribute('data-href')).match(/BV\w{10}/)[0];
  const stat = await page.evaluate(async (bv) => (await (await fetch('https://api.bilibili.com/x/web-interface/view?bvid=' + bv, { credentials: 'include' })).json()).data.stat, bv);
  const f = (n) => n >= 1e4 ? (n / 1e4).toFixed(1).replace(/\.0$/, '') + '万' : String(n);
  ok(shown.like === f(stat.like) && shown.repost === f(stat.favorite) && shown.thread === f(stat.reply),
    `悬停取到的数字和官方一致：点赞 ${shown.like}/${f(stat.like)}，收藏 ${shown.repost}/${f(stat.favorite)}，评论 ${shown.thread}/${f(stat.reply)}，播放 ${shown.analytics}`);
  const box = await msg.boundingBox();
  await page.screenshot({ path: out('conv-4-hover.png'), clip: { x: box.x, y: Math.max(0, box.y - 10), width: Math.min(700, box.width + 200), height: Math.min(260, box.height + 20) } });
  await ctx.close();
})();
