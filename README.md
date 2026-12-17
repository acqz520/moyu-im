# BiliDD · B站钉钉皮肤（Chrome 插件）

把 B 站首页、分区、视频页和评论区伪装成钉钉 IM 界面。只换皮，不改数据，也不额外请求接口。

基于 [Jack-Cherish/BiliShu](https://github.com/Jack-Cherish/BiliShu)，它又移植自 [czm15053/linuxdo-idea-ui](https://github.com/czm15053/linuxdo-idea-ui)，两者都是 MIT 协议。

## 安装

1. 打开 `chrome://extensions`，打开右上角的「开发者模式」。
2. 点「加载已解压的扩展程序」，选择本仓库的 `extension/` 目录。
3. 打开或刷新 https://www.bilibili.com/ 。

默认用钉钉皮肤。会话列表顶部的 ⇄ 图标可以切到飞书、企业微信，或者回到原版 B 站。

## 目录

- `extension/bilishu.js`：上游 BiliShu 脚本（v0.6.1）。改动：`DEFAULT_SKIN_ID` 改成 `"dingtalk"`；假会话数据层（搜 `BiliDD` 注释）；悬停条的图标和提示。同步上游时这几处要重新合进去。
- `extension/fixes.css`：在上游之上的修补，B 站相关的样式改动都放在这里，以后同步上游只需要替换 `bilishu.js`。
- `tools/test-convs.cjs`：端到端检查假会话的新建、改名、发消息、刷新保留、删除和悬停条。
- `tools/shot.cjs`：带插件启动无头 Chromium，对 B 站页面截图并打印页面报错，用来调样式：

  ```bash
  NODE_PATH=$(npm root -g) node tools/shot.cjs https://www.bilibili.com/ shots/home.png dingtalk 8000
  ```

## 已修的问题

- 未登录时，B 站右下角的登录弹窗会露出来。
- 打开模拟会话时，原生评论框盖在会话输入框上，两个 placeholder 叠在一起。
- 视频详情页的评论贴着面板左边。

## 假会话

左侧的「产品需求评审」等会话可以自己用：

- 标题栏的 ＋ 新建会话，建好后直接输入群名。
- 双击会话标题，或点标题右边的铅笔改名。
- 发出的消息存在浏览器本地（`localStorage` 的 `bilidd-convs`），刷新后还在；发过消息的会话会排到最前。
- 垃圾桶点一次变红，再点一次删除。

## 悬停条

消息上的悬停按钮改成钉钉的样子：回复、收藏、点赞三个图标，不显示数字，数字放在鼠标提示里。
