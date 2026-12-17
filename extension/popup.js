const $ = (id) => document.getElementById(id);
let state = null;

function render(sites) {
  $("enabled").checked = state.enabled;
  const box = $("sites");
  box.classList.toggle("is-off", !state.enabled);
  box.innerHTML = "";
  for (const [id, site] of Object.entries(sites)) {
    const row = document.createElement("div");
    row.className = "row";
    row.innerHTML = `<span></span><label class="switch"><input type="checkbox" data-site="${id}"><i></i></label>`;
    row.querySelector("span").textContent = site.name;
    const input = row.querySelector("input");
    input.checked = state.sites[id] !== false;
    input.disabled = !state.enabled;
    input.setAttribute("aria-label", site.name);
    box.appendChild(row);
  }
}

async function save(next) {
  const res = await chrome.runtime.sendMessage({ type: "set", state: next });
  state = res.state;
}

(async () => {
  const res = await chrome.runtime.sendMessage({ type: "get" });
  state = res.state;
  render(res.sites);

  $("enabled").addEventListener("change", async (e) => {
    await save({ ...state, enabled: e.target.checked });
    render(res.sites);
  });
  $("sites").addEventListener("change", async (e) => {
    const id = e.target.dataset.site;
    if (!id) return;
    await save({ ...state, sites: { ...state.sites, [id]: e.target.checked } });
    render(res.sites);
  });

  // 显示用户实际设置的快捷键
  const cmds = await chrome.commands.getAll();
  const cmd = cmds.find((c) => c.name === "toggle-all");
  if (cmd) $("shortcut").textContent = cmd.shortcut || "未设置";
})();
