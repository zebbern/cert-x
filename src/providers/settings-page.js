import { kiSettingsDirectory as directory } from "./settings-directory.js";
import { helpButton } from "./settings-help.js";

const params = new URLSearchParams(location.search);
const requested = params.get("section");
const current = directory.find(requested) || directory.find("models");
const section = current.id;
const embedded = params.get("embed") === "1";
const main = document.querySelector("main");

function setupNavigation(lang) {
  const nav = main.querySelector(".settings-nav");
  nav.setAttribute("aria-label", lang === "zh-CN" ? "设置" : "Settings");
  for (const { id } of directory.sections) {
    const link = document.createElement("a");
    link.href = "?section=" + id;
    link.textContent = directory.title(id, lang);
    if (id === section) link.setAttribute("aria-current", "page");
    nav.append(link);
  }
  for (const link of main.querySelectorAll("a[href^='?section=']")) {
    const target = new URL(link.href);
    for (const name of ["embed", "theme", "session"]) if (params.has(name)) target.searchParams.set(name, params.get(name));
    link.href = target.href;
    link.addEventListener("click", async event => {
      if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      // Clicking the selected section must not reload its in-progress editor.
      if (link.hasAttribute("aria-current")) { event.preventDefault(); return; }
      if (embedded) {
        event.preventDefault();
        parent.postMessage({ type: "settings-section", section: target.searchParams.get("section") }, location.origin);
      } else if (window.confirmSettingsLeave) {
        event.preventDefault();
        if (await window.confirmSettingsLeave()) location.assign(target.href);
      }
    });
  }
  if (!embedded) {
    const active = nav.querySelector("[aria-current]");
    const reveal = () => {
      if (nav.scrollWidth > nav.clientWidth) nav.scrollLeft = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
    };
    new ResizeObserver(reveal).observe(nav);
  }
}

// A slow optional panel should only delay its own controls. Keep the active
// editor mounted and its draft usable even if a companion fails to load.
async function loadCompanion(selector, module) {
  const targets = [...main.querySelectorAll(selector)];
  for (const node of targets) {
    node.inert = true;
    node.setAttribute("aria-busy", "true");
  }
  try {
    await module;
    for (const node of targets) node.inert = false;
  } catch {
    const message = document.createElement("p");
    message.className = "error";
    message.setAttribute("role", "alert");
    message.textContent = document.documentElement.lang === "zh-CN"
      ? "无法加载这组选项。保存更改后，请刷新页面重试。"
      : "These controls couldn’t load. Save your edits before reloading to retry.";
    targets[0]?.before(message);
  } finally {
    for (const node of targets) node.removeAttribute("aria-busy");
  }
}

async function loadSection() {
  if (section === "models") {
    await import("./providers.js");
  }
  if (section === "mcp") {
    void loadCompanion("#local-mcp", import("./local-mcp.js"));
    void loadCompanion("#mcp-import-open, #mcp-import-dialog", import("./mcp-import-ui.js"));
    await import("./mcp.js");
  }
  if (section === "local") {
    void loadCompanion("#jobs-open, #jobs-section", import("./jobs.js"));
    await import("./native.js");
  }
  if (section === "browser") await import("./browser-control.js");
  if (section === "tools") await import("./permissions.js");
  if (section === "health") await import("./health.js");
  if (["profiles", "workspaces"].includes(section)) await (await import("./contexts.js")).initContexts(section);
  if (section === "security") await (await import("./security.js")).initSecurity({ view: requested === "authz" ? "accounts" : params.get("view") || "scans" });
}

try {
  document.body.classList.toggle("embed", embedded);
  // Each navigation creates a new document. Keep only the requested form
  // mounted, including while this page is an embedded settings frame.
  for (const item of directory.sections) {
    const panel = document.getElementById(item.panel);
    if (item === current) panel.hidden = false;
    else panel.remove();
  }
  const preferences = await chrome.storage.local.get(["sidepanel_theme", "sidepanel_language"]);
  const theme = params.get("theme") || preferences.sidepanel_theme;
  const lang = /^zh\b/i.test(preferences.sidepanel_language || chrome.i18n.getUILanguage()) ? "zh-CN" : "en";
  if (theme === "light" || theme === "dark") {
    document.documentElement.dataset.theme = theme;
  } else {
    const scheme = matchMedia("(prefers-color-scheme: dark)");
    const applyScheme = () => { document.documentElement.dataset.theme = scheme.matches ? "dark" : "light"; };
    applyScheme();
    scheme.addEventListener("change", applyScheme);
  }

  document.documentElement.lang = lang;
  document.title = directory.title(directory.find(requested) ? requested : section, lang);
  const panel = document.getElementById(current.panel);
  const heading = panel.querySelector("header > h1");
  if (heading) heading.textContent = document.title;
  if (lang === "zh-CN" && section === "mcp") {
    panel.querySelector("header p").textContent = "为智能体连接工具。";
    panel.querySelector("#local-mcp .toolbar h2").textContent = "在此计算机上";
    panel.querySelector("#local-add").textContent = "添加本地服务器";
  }
  if (lang === "zh-CN") {
    for (const item of panel.querySelectorAll("[data-zh]")) item.textContent = item.dataset.zh;
    for (const item of panel.querySelectorAll("[data-zh-label]")) item.setAttribute("aria-label", item.dataset.zhLabel);
  }
  for (const slot of panel.querySelectorAll("[data-help]")) slot.replaceWith(helpButton(slot.dataset.help));
  setupNavigation(lang);
  await loadSection();

  main.inert = false;
  if (!embedded && document.activeElement === document.body) {
    const preset = panel.querySelector("#editor:not([hidden]) #preset-button");
    const target = preset || panel.querySelector("h1, h2");
    if (target && !preset) target.tabIndex = -1;
    target?.focus({ preventScroll: !preset });
  }
  if (globalThis.certXStartup) globalThis.certXStartup.ready(section);
  else {
    document.getElementById("startup").remove();
    if (embedded) parent.postMessage({ type: "settings-ready", section }, location.origin);
  }
} catch (error) {
  // Keep the navigation usable even if this section failed to load.
  main.inert = false;
  for (const panel of main.querySelectorAll(":scope > section")) panel.hidden = true;
  if (globalThis.certXStartup) globalThis.certXStartup.fail(error);
  else {
    const status = document.getElementById("startup");
    status.setAttribute("role", "alert");
    status.querySelector("span").textContent = "Could not load settings.";
    if (embedded) parent.postMessage({ type: "settings-ready", section, failed: true }, location.origin);
  }
}
