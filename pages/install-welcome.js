const prefs = await chrome.storage.local.get(["sidepanel_language", "sidepanel_theme"]).catch(() => ({}));
const zh = /^zh\b/i.test(prefs.sidepanel_language || chrome.i18n.getUILanguage());
document.documentElement.lang = zh ? "zh-CN" : "en";
if (["dark", "light"].includes(prefs.sidepanel_theme)) {
  document.documentElement.style.colorScheme = prefs.sidepanel_theme;
}

const copy = zh ? {
  title: "欢迎使用 cert-x",
  description: "打开侧边栏，在浏览网页时随时向 cert-x 提问。",
  open: "打开 cert-x", close: "关闭", retry: "重试",
  hint: "在 Chrome 的扩展程序菜单中固定 cert-x，方便下次打开。",
  windowError: "无法获取当前窗口，请重试。",
  panelError: "无法打开侧边栏。请重试，或点击扩展程序菜单中的 cert-x。"
} : {
  title: "Welcome to cert-x",
  description: "Open the side panel to ask cert-x about the page you're viewing.",
  open: "Open cert-x", close: "Close", retry: "Try again",
  hint: "Pin cert-x in Chrome’s Extensions menu for quick access next time.",
  windowError: "Couldn’t find the current window. Try again.",
  panelError: "Couldn’t open the side panel. Try again or select cert-x in the Extensions menu."
};

const button = document.querySelector("#open");
const retry = document.querySelector("#retry-window");
const error = document.querySelector("#error");
const close = document.querySelector("#close");
const hint = document.querySelector("#hint");
let windowId;

document.title = copy.title;
document.querySelector("#description").textContent = copy.description;
button.textContent = copy.open;
close.setAttribute("aria-label", copy.close);
retry.textContent = copy.retry;
hint.textContent = copy.hint;
chrome.action.getUserSettings?.().then(settings => { hint.hidden = settings.isOnToolbar !== false; }).catch(() => {});

// Resolve the window before the click so opening the panel keeps user activation.
async function loadWindow() {
  error.hidden = true;
  retry.disabled = true;
  try {
    windowId = (await chrome.windows.getCurrent()).id;
    if (windowId === undefined) throw Error("Missing window ID");
    retry.hidden = true;
    button.disabled = false;
  } catch {
    error.textContent = copy.windowError;
    error.hidden = retry.hidden = false;
  } finally {
    retry.disabled = false;
  }
}
retry.addEventListener("click", loadWindow);
close.addEventListener("click", () => window.close());
document.addEventListener("keydown", event => { if (event.key === "Escape") window.close(); });
button.addEventListener("click", async () => {
  error.hidden = true;
  button.disabled = true;
  try {
    await chrome.sidePanel.open({ windowId });
    window.close();
  } catch {
    error.textContent = copy.panelError;
    error.hidden = button.disabled = false;
  }
});
loadWindow();
