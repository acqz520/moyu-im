# 摸鱼 IM 皮肤（moyu-im）

一个 Chrome 插件，把 **B 站** 和 **小红书** 伪装成钉钉 / 飞书 / 企业微信的聊天界面。只换皮，不改数据。除了 B 站悬停取数（见下），不额外请求接口。默认钉钉皮肤。

基于两个 MIT 项目：
- B 站：[Jack-Cherish/BiliShu](https://github.com/Jack-Cherish/BiliShu)
- 小红书：[czm15053/linuxdo-idea-ui](https://github.com/czm15053/linuxdo-idea-ui) 的 `xhs/xhs-im.user.js`

## 安装

1. 打开 `chrome://extensions`，打开右上角的「开发者模式」。
2. 点「加载已解压的扩展程序」，选本仓库的 `extension/` 目录。
3. 打开或刷新 https://www.bilibili.com/ 、https://www.xiaohongshu.com/ 。

会话列表顶部的 ⇄ 图标可以切到飞书、企业微信，或者回到原版页面。

## 开关

点浏览器工具栏上的插件图标（建议先在扩展菜单里把它固定到工具栏），弹出面板里有：
- **总开关**：一键关掉全部皮肤，图标上会显示「关」。
- **B 站 / 小红书**：按站点单独开关。

切换后，已打开的对应网站标签页会自动刷新。也可以用快捷键 `Alt+Shift+M` 一键开关，在 `chrome://extensions/shortcuts` 里可以改。

关掉时插件会直接注销对应站点的脚本，页面上一行皮肤代码都不会运行。更新代码后，在 `chrome://extensions` 点插件上的刷新按钮，再刷新页面。

## 两个站都有的功能

**悬停条**：鼠标移到消息气泡上（不是整行），气泡右上角显示评论、收藏、点赞（B 站还有播放量）的图标和数字；数量为 0 时只显示图标。气泡比悬停条窄时改为和气泡左边对齐，不压头像。
- 小红书的数字来自页面本身。
- B 站推荐卡片上只有播放量，所以鼠标在一条视频上停 0.25 秒后，`bilibili/stats.js` 会请求一次 B 站的视频信息接口（`x/web-interface/view`）补上点赞、收藏、评论数。同一个视频只请求一次，同时最多 2 个请求；取失败就不显示，下次悬停再试。这是插件唯一会额外发的请求。

**假会话**：左侧的「产品需求评审」等会话可以自己用。
- 标题栏的 ＋ 新建会话，建好后直接输入群名。
- 双击会话标题，或点标题右边的铅笔改名。
- 发出的消息存在浏览器本地，刷新后还在；发过消息的会话排到最前。B 站存在 `bilidd-convs`，小红书存在 `moyu-convs`。
- 垃圾桶点一次变红，再点一次删除。

飞书皮肤没有标题栏 ＋，在飞书皮肤下暂时不能新建会话。

## 目录

```
extension/
  manifest.json
  background.js         按开关动态注册各站点脚本、快捷键
  popup.html / popup.js 开关面板
  bilibili/bilishu.js   BiliShu v0.6.1，直接改过（搜 BiliDD 注释）
  bilibili/fixes.css    B 站的样式修补
  bilibili/stats.js     B 站悬停时补点赞、收藏、评论数
  xhs/xhs-im.js         由 tools/patch-xhs.py 从 vendor/ 生成，不要手改
  xhs/fixes.css         小红书的样式修补
  xhs/shim.js           给油猴脚本补 unsafeWindow
vendor/xhs-im.user.js   上游小红书脚本原文
tools/
  patch-xhs.py          给上游小红书脚本打补丁
  test-convs.cjs        B 站端到端检查（会话增删改、刷新保留、悬停条）
  test-toggle.cjs       开关检查（按站点关、总开关、自动刷新、图标状态）
  shot.cjs              带插件的无头截图
```

### 同步上游

- 小红书：把新的上游脚本放到 `vendor/xhs-im.user.js`，运行 `python3 tools/patch-xhs.py vendor/xhs-im.user.js extension/xhs/xhs-im.js`。上游结构变了会直接报错，不会悄悄打歪。
- B 站：`bilishu.js` 是直接改的，同步时要把 `BiliDD` 注释标出的几处和悬停条的改动手动合进去。

### 测试

```bash
NODE_PATH=$(npm root -g) node tools/test-convs.cjs
NODE_PATH=$(npm root -g) node tools/test-toggle.cjs
```

小红书会把无头浏览器判成风险环境，只能在普通浏览器里测：用 `.claude/launch.json` 的 `moyu-im-scripts` 起本地服务，打开小红书后在页面里用 XHR 取 `extension/xhs/*` 注入执行（小红书改写了 `fetch`，用不了）。

## 已修的问题（B 站）

- 未登录时右下角的登录弹窗会露出来。
- 打开会话时，原生评论框盖在会话输入框上。
- 视频详情页的评论贴着左边。
- 悬停条按钮宽度固定，数字一长就把图标挤没了。
- 看视频时滚动页面，B 站切到「小窗播放」，视频铺满整个窗口。现在视频始终留在卡片里。
