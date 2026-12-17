# BiliDD · B站钉钉皮肤（Chrome 插件）

把 B 站首页、分区、视频页和评论区伪装成钉钉 IM 界面。只换皮，不改数据，也不额外请求接口。

基于 [Jack-Cherish/BiliShu](https://github.com/Jack-Cherish/BiliShu)，它又移植自 [czm15053/linuxdo-idea-ui](https://github.com/czm15053/linuxdo-idea-ui)，两者都是 MIT 协议。

## 安装

1. 打开 `chrome://extensions`，打开右上角的「开发者模式」。
2. 点「加载已解压的扩展程序」，选择本仓库的 `extension/` 目录。
3. 打开或刷新 https://www.bilibili.com/ 。

默认用钉钉皮肤。会话列表顶部的 ⇄ 图标可以切到飞书、企业微信，或者回到原版 B 站。

## 目录

- `extension/bilishu.js`：上游 BiliShu 脚本（v0.6.1），只改了一处，把 `DEFAULT_SKIN_ID` 改成 `"dingtalk"`。
- `extension/fixes.css`：在上游之上的修补，B 站相关的样式改动都放在这里，以后同步上游只需要替换 `bilishu.js`。
- `tools/shot.cjs`：带插件启动无头 Chromium，对 B 站页面截图并打印页面报错，用来调样式：

  ```bash
  NODE_PATH=$(npm root -g) node tools/shot.cjs https://www.bilibili.com/ shots/home.png dingtalk 8000
  ```

## 已修的问题

- 未登录时，B 站右下角的登录弹窗会露出来。
- 打开模拟会话时，原生评论框盖在会话输入框上，两个 placeholder 叠在一起。
- 视频详情页的评论贴着面板左边。
