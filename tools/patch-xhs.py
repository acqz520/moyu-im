#!/usr/bin/env python3
"""给上游小红书脚本（linuxdo-idea-ui 的 xhs/xhs-im.user.js）打 moyu-im 补丁。

用法：python3 tools/patch-xhs.py <上游 xhs-im.user.js> extension/xhs/xhs-im.js

做三件事，和 B 站版保持一致：
1. 悬停条改成钉钉样式：回复 / 收藏 / 点赞图标，数字放进鼠标提示（数字的隐藏在 xhs/fixes.css）。
2. 左侧假会话能点开聊天：发消息、改名、删除，存在 localStorage 的 moyu-convs，刷新后保留。
3. 标题栏的 ＋ 新建会话。

每处替换都要求在上游里恰好出现一次，上游改了结构就会直接报错，不会悄悄打歪。
"""
import sys

src, dst = sys.argv[1], sys.argv[2]
s = open(src, encoding="utf-8").read()


def rep(old, new, count=1):
    global s
    n = s.count(old)
    if n != count:
        sys.exit(f"补丁失败：期望出现 {count} 次，实际 {n} 次：{old[:80]!r}")
    s = s.replace(old, new)


# ---- 1. 悬停条 ----
rep('data-action="thread" data-name="评论" data-count="${escapeHtml(t.replyCount || "")}">${ICONS.msg}',
    'data-action="thread" data-name="评论" data-count="${escapeHtml(t.replyCount || "")}" title="评论${t.replyCount && t.replyCount !== "0" ? " " + escapeHtml(t.replyCount) : ""}">${ICONS.reply}')
rep('data-action="repost" data-name="收藏" data-count="${escapeHtml(t.rtCount || "")}">${ICONS.repost}',
    'data-action="repost" data-name="收藏" data-count="${escapeHtml(t.rtCount || "")}" title="收藏${t.rtCount && t.rtCount !== "0" ? " " + escapeHtml(t.rtCount) : ""}">${ICONS.collect}')
rep('data-action="like" data-name="点赞" data-count="${escapeHtml(t.likeCount || "")}">',
    'data-action="like" data-name="点赞" data-count="${escapeHtml(t.likeCount || "")}" title="点赞${t.likeCount && t.likeCount !== "0" ? " " + escapeHtml(t.likeCount) : ""}">')
# 点赞图标统一成大拇指（悬停条和详情里的点赞按钮，点赞前后都是它，已赞靠颜色区分）
n = s.count("? ICONS.heartFilled : ICONS.plus")
if n < 2:
    sys.exit("补丁失败：没找到点赞图标切换")
s = s.replace("? ICONS.heartFilled : ICONS.plus", "? ICONS.like : ICONS.like")

# 「10万+」这类计数：上游 countIn 的正则丢了「+」，parseCountValue 又会把「10万+」解析成 10
rep('match(/(\\d+(?:\\.\\d+)?[KkM万]?)/);', 'match(/(\\d+(?:\\.\\d+)?[KkM万]?\\+?)/);')
rep('''    const s = String(str).trim();
    if (!s) return 0;
    if (s.endsWith("万")) {''', '''    const s = String(str).trim().replace(/\\+$/, "");
    if (!s) return 0;
    if (s.endsWith("万")) {''')

# ---- 2. 可编辑的假会话 ----
CONV_BLOCK = r'''  // ---- moyu-im: 假会话可编辑、刷新后保留（localStorage 的 moyu-convs）----
  const DD_CONV_KEY = "moyu-convs";
  const DD_SEEDS = [
    ["产品需求评审", "李磊", "OK，我这边明天出初稿。", "09:32", 3],
    ["前端样式对齐", "王芳", "收到，已同步测试同学。", "昨天", 0],
    ["线上问题排查", "张伟", "问题已定位，等修复上线。", "昨天", 5],
    ["早会纪要", "系统", "3 条新消息已折叠", "周一", 0],
    ["排期表同步", "赵敏", "[链接] 排期表 v2.3", "上周", 0],
    ["灰度发布值班", "陈静", "@所有人 下午三点对齐", "09:12", 2],
    ["回归范围确认", "刘洋", "灰度比例先调到 10%", "08:45", 0],
    ["设计走查", "孙悦", "图片 2 张", "周日", 0],
    ["踩坑备忘录", "周杰", "这个坑我踩过，别走老路", "周六", 0],
    ["文档更新中心", "吴迪", "文档已更新", "周五", 0],
    ["发版窗口确认", "郑爽", "明天发版窗口确认一下", "周四", 1],
    ["故障复盘", "冯刚", "告警已恢复，复盘跟进中", "周三", 0],
    ["方案选型", "何娟", "方案 B 整体成本更低", "周二", 0],
    ["测试用例补充", "罗强", "测试用例已补完，可回归", "10:03", 0],
    ["Merge 合并", "林琳", "PR 已合并，主干绿了", "周一", 0],
    ["需求回溯", "许峰", "回溯会安排在下周一", "上周五", 0]
  ];
  const DD_EDIT_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-3-3L5 17v3z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M13.5 8.5l2 2" stroke="currentColor" stroke-width="1.6"/></svg>`;
  let ddConvs = null;
  let ddActive = null;
  function ddNow() {
    return new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
  }
  function ddAll() {
    if (ddConvs) return ddConvs;
    try {
      const v = JSON.parse(localStorage.getItem(DD_CONV_KEY) || "null");
      if (Array.isArray(v)) return ddConvs = v;
    } catch {
    }
    return ddConvs = DD_SEEDS.map(([name, author, text, time, unread], i) => ({ id: "fake:" + i, name, author, text, time, unread, msgs: [] }));
  }
  function ddChanged() {
    document.dispatchEvent(new Event("moyu-colleague-change"));
  }
  function ddSave() {
    try {
      localStorage.setItem(DD_CONV_KEY, JSON.stringify(ddAll()));
    } catch {
    }
    ddChanged();
  }
  function ddGet(id) {
    return ddAll().find((c) => c.id === id);
  }
  function ddLast(c) {
    return c.msgs[c.msgs.length - 1];
  }
  function ddPreview(c) {
    const last = ddLast(c);
    if (last) return `我：${last.text.replace(/\s+/g, " ")}`;
    return c.text ? `${c.author}：${c.text}` : "";
  }
  function ddTime(c) {
    const last = ddLast(c);
    return last && last.time || c.time || "";
  }
  function ddToFront(c) {
    const all = ddAll(), i = all.indexOf(c);
    if (i > 0) {
      all.splice(i, 1);
      all.unshift(c);
    }
  }
  function ddActiveId() {
    return ddActive && ddActive.pane.isConnected ? ddActive.id : "";
  }
  function ddClose() {
    if (!ddActive) return;
    const old = ddActive;
    ddActive = null;
    old.pane.remove();
    for (const [el, inert] of old.inert) if (el.isConnected) el.inert = inert;
    ddChanged();
  }
  function ddRow(name, text, time, self) {
    return `<div class="im-colleague-message${self ? " me" : ""}">${personAvatarHtml("im-msg-avatar", name, "", name, true)}<div><div class="im-colleague-author">${escapeHtml(name)} <time>${escapeHtml(time)}</time></div><div class="im-colleague-bubble">${escapeHtml(text).replace(/\n/g, "<br>")}</div></div></div>`;
  }
  function ddOpen(id) {
    const data = ddGet(id), panel = document.querySelector(".im-chat-panel");
    if (!data || !panel) return;
    if (ddActive && ddActive.id === id && ddActive.pane.isConnected) return;
    ddClose();
    try {
      closeImVideoModal();
    } catch {
    }
    const pane = document.createElement("section");
    pane.className = "im-colleague-view";
    pane.dataset.id = id;
    pane.setAttribute("aria-label", data.name);
    pane.innerHTML = `<header><div>${personAvatarHtml("im-msg-avatar", data.author || data.name, "", id, true)}<strong title="双击改名">${escapeHtml(displayTitle(id, data.name))}</strong></div><div class="dd-conv-actions"><button type="button" class="dd-conv-rename" title="修改群名">${DD_EDIT_ICON}</button><button type="button" class="dd-conv-delete" title="删除会话">${ICONS.trash}</button><button type="button" class="im-colleague-close" aria-label="关闭会话">×</button></div></header><div class="im-colleague-history"></div><form class="im-colleague-compose"><textarea aria-label="会话输入" placeholder="发送给 ${escapeHtml(data.name)}"></textarea><div><small>Enter 发送，Shift + Enter 换行</small><button type="submit">发送</button></div></form>`;
    const inert = [...panel.children].map((el) => [el, el.inert]);
    inert.forEach(([el]) => {
      el.inert = true;
    });
    panel.append(pane);
    ddActive = { id, pane, inert };
    function render() {
      const body = pane.querySelector(".im-colleague-history");
      body.innerHTML = (data.text ? ddRow(data.author, data.text, data.time) : "") + data.msgs.map((m) => ddRow("我", m.text, m.time, true)).join("");
      body.scrollTop = body.scrollHeight;
    }
    function startRename() {
      const strong = pane.querySelector("header strong");
      if (!strong || pane.querySelector(".dd-conv-name-input")) return;
      const input = document.createElement("input");
      input.className = "dd-conv-name-input";
      input.value = data.name;
      input.maxLength = 40;
      strong.replaceWith(input);
      input.focus();
      input.select();
      let done = false;
      const finish = (save) => {
        if (done) return;
        done = true;
        const v = input.value.trim();
        if (save && v) {
          data.name = v;
          pane.setAttribute("aria-label", v);
          pane.querySelector("textarea").placeholder = `发送给 ${v}`;
          ddSave();
        }
        strong.textContent = displayTitle(id, data.name);
        input.replaceWith(strong);
      };
      input.addEventListener("keydown", (e) => {
        if (e.isComposing) return;
        if (e.key === "Enter") {
          e.preventDefault();
          finish(true);
        } else if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          finish(false);
        }
      });
      input.addEventListener("blur", () => finish(true));
    }
    ddActive.rename = startRename;
    pane.querySelector("header strong").addEventListener("dblclick", startRename);
    pane.querySelector(".dd-conv-rename").onclick = startRename;
    let delTimer = 0;
    pane.querySelector(".dd-conv-delete").onclick = (e) => {
      const btn = e.currentTarget;
      if (!btn.classList.contains("is-armed")) {
        btn.classList.add("is-armed");
        btn.title = "再点一次删除";
        delTimer = setTimeout(() => {
          btn.classList.remove("is-armed");
          btn.title = "删除会话";
        }, 3e3);
        return;
      }
      clearTimeout(delTimer);
      const all = ddAll(), i = all.indexOf(data);
      if (i >= 0) all.splice(i, 1);
      ddClose();
      ddSave();
    };
    pane.querySelector(".im-colleague-close").onclick = ddClose;
    pane.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        ddClose();
      }
    });
    pane.querySelector("form").onsubmit = (e) => {
      e.preventDefault();
      const box = pane.querySelector("textarea"), text = box.value.trim();
      if (!text) return;
      data.msgs.push({ text: text.slice(0, 5e3), time: ddNow() });
      data.msgs = data.msgs.slice(-100);
      ddToFront(data);
      box.value = "";
      render();
      ddSave();
    };
    pane.querySelector("textarea").addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        pane.querySelector("form").requestSubmit();
      }
    });
    render();
    ddChanged();
    pane.querySelector("textarea").focus();
  }
  function ddCreate() {
    const c = { id: "fake:u" + Date.now().toString(36), name: "新建群聊", author: "", text: "", time: ddNow(), unread: 0, msgs: [] };
    ddAll().unshift(c);
    ddSave();
    ddOpen(c.id);
    if (ddActive && ddActive.rename) ddActive.rename();
  }
  document.addEventListener("moyu-colleague-change", () => syncListFromFeed());
  // ---- moyu-im end ----
  const FAKE_TEMPLATES = ['''
rep("  const FAKE_TEMPLATES = [", CONV_BLOCK)

rep('''    for (let i = 0; i < FAKE_TEMPLATES.length; i++) {
      const [nm, prev] = FAKE_TEMPLATES[i];
      const unread = FAKE_UNREAD[i];
      if (filterUnread && !unread) continue;
      const id = "fake:" + i;
      out.push(convRow({
        id,
        href: "#",
        name: isMaskTitle() ? disguiseTitle("fake:" + i) : nm,
        preview: prev,
        time: FAKE_TIMES[i],
        unread,
        avatar: "",
        active: id === active
      }));
    }''', '''    for (const c of ddAll()) {
      if (filterUnread && !c.unread) continue;
      out.push(convRow({
        id: c.id,
        href: "#",
        name: isMaskTitle() ? disguiseTitle(c.id) : c.name,
        preview: ddPreview(c),
        time: ddTime(c),
        unread: c.unread,
        avatar: "",
        active: c.id === active
      }));
    }''')

# 打开假会话时，列表高亮它
rep('''      panel.appendChild(body);
    }
    const active = getChatId() || chatIdFromRoute();''', '''      panel.appendChild(body);
    }
    const active = ddActiveId() || getChatId() || chatIdFromRoute();''')

# 点击假会话打开聊天；点别的会话先关掉聊天
rep('''    if (id.startsWith("fake:")) {
      const idx = Number(id.slice(5));
      if (Number.isFinite(idx) && FAKE_UNREAD[idx] > 0) {
        FAKE_UNREAD[idx] = 0;
        ensureListPanel();
      }
      return;
    }
    setChatId(id);''', '''    if (id.startsWith("fake:")) {
      const conv2 = ddGet(id);
      if (conv2 && conv2.unread > 0) {
        conv2.unread = 0;
        ddSave();
      }
      ddOpen(id);
      return;
    }
    ddClose();
    setChatId(id);''')

# ---- 3. 标题栏 ＋ 新建会话 ----
rep('data-act="create" title="创建"', 'data-act="create" title="新建会话"')
rep('''      toast(act.dataset.act === "create" ? "装饰按钮 · 创建" : "装饰按钮 · 投屏");''',
    '''      if (act.dataset.act === "create") {
        ddCreate();
        return;
      }
      toast("装饰按钮 · 投屏");''')

s = s.replace("// @name         小红书 · IM 三合一样式（钉钉 / 飞书 / 企业微信）",
              "// @name         小红书 · IM 三合一样式（钉钉 / 飞书 / 企业微信）· moyu-im 补丁版")
open(dst, "w", encoding="utf-8").write(s)
print("ok", dst)
