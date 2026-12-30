import { kiSettingsDirectory } from "../providers/settings-directory.js";

const byId = id => document.getElementById(id);
const preferences = ["sidepanel_language", "sidepanel_theme", "sidepanel_permissions"];
let zh, windowId;
const label = (en, cn) => zh ? cn : en;

function render(values) {
  const lang = values.sidepanel_language || (chrome.i18n.getUILanguage().startsWith("zh") ? "zh-CN" : "en");
  zh = lang === "zh-CN";
  document.documentElement.lang = lang;
  document.documentElement.dataset.theme = values.sidepanel_theme || "system";
  document.title = label("cert-x side panel settings", "cert-x 侧边栏设置");
  byId("open-panel").textContent = label("Open side panel", "打开侧边栏");
  for (const id of ["models", "tools"]) byId(id).textContent = kiSettingsDirectory.title(id,lang);
  byId("heading").textContent = label("Granted domains", "已授权的域名");
  const grants = values.sidepanel_permissions || {};
  const domains = Object.keys(grants).filter(domain => Array.isArray(grants[domain])).sort();
  const all = byId("revoke-all");
  all.hidden = !domains.length;
  all.textContent = label("Revoke all", "撤销全部授权");
  all.onclick = () => revoke(domains);
  byId("grants-status").textContent = domains.length ? "" : label("No domains granted yet", "还没有授权的域名");
  byId("grants").replaceChildren(...domains.map(domain => {
    const row = document.createElement("li"), details = document.createElement("div");
    const name = document.createElement("bdi"), actions = document.createElement("p");
    const button = document.createElement("button");
    name.textContent = domain;
    const names = [...new Set(grants[domain].filter(value => typeof value === "string"))];
    actions.textContent = label("Actions: ", "操作：") + (names.join(", ") || label("(none)", "（无）"));
    button.textContent = label("Revoke", "撤销");
    button.setAttribute("aria-label", button.textContent + " " + domain);
    button.onclick = () => revoke([domain]);
    details.append(name,actions);
    row.append(details,button);
    return row;
  }));
}

async function revoke(domains) {
  byId("error").textContent = "";
  try {
    // Preserve grants added in another window since the list was displayed.
    const {sidepanel_permissions = {}} = await chrome.storage.local.get("sidepanel_permissions");
    for (const domain of domains) delete sidepanel_permissions[domain];
    await chrome.storage.local.set({sidepanel_permissions});
  } catch {
    byId("error").textContent = label("Couldn’t revoke access. Try again.", "无法撤销授权，请重试。");
  }
}

async function refresh() {
  try {
    render(await chrome.storage.local.get(preferences));
  } catch {
    byId("error").textContent = label("Couldn’t load settings. Reload this page.", "设置加载失败，请刷新页面。");
  }
}
chrome.storage.onChanged.addListener((changes,area) => {
  if (area === "local" && preferences.some(key => Object.hasOwn(changes,key))) void refresh();
});
await refresh();
const open = byId("open-panel");
// Resolve the window before the click so sidePanel.open retains user activation.
windowId = (await chrome.windows.getCurrent().catch(() => null))?.id;
open.hidden = windowId == null;
open.disabled = open.hidden;
open.onclick = async () => {
  try {
    await chrome.sidePanel.open({windowId});
  } catch {
    byId("error").textContent = label("Use the cert-x toolbar icon to open the side panel.", "请点击工具栏中的 cert-x 图标打开侧边栏。");
  }
};
