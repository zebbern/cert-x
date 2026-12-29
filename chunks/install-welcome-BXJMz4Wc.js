import { i as browserLanguage, r as translate } from "./i18n-pVQL_Rp2.js";

const lang = browserLanguage();
const button = document.querySelector("#open");
const retry = document.querySelector("#retry-window");
const error = document.querySelector("#error");
const close = document.querySelector("#close");
const hint = document.querySelector("#hint");
let windowId;

document.documentElement.lang = lang;
document.querySelector("#description").textContent = translate(lang, "welcome.videoTitle");
button.textContent = chrome.i18n.getMessage("actionTitle");
close.setAttribute("aria-label", translate(lang, "common.close"));
retry.textContent = translate(lang, "common.retry");
hint.textContent = translate(lang, "pinGuide.title");
chrome.action.getUserSettings().then(settings => { hint.hidden = settings.isOnToolbar !== false; }).catch(() => {});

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
    error.textContent = lang === "zh-CN" ? "无法获取当前窗口，点击重试" : "Couldn’t get the current window. Try again.";
    error.hidden = retry.hidden = false;
  } finally {
    retry.disabled = false;
  }
}
retry.addEventListener("click", loadWindow);
close.addEventListener("click", () => window.close());
document.addEventListener("keydown", event => { if (event.key === "Escape") window.close(); });
button.addEventListener("click", async () => {
  button.disabled = true;
  try {
    await chrome.sidePanel.open({ windowId });
    window.close();
  } catch {
    error.textContent = lang === "zh-CN" ? "侧边栏未能打开，点击 cert-x 图标重试" : "Couldn’t open the side panel. Click the cert-x icon to retry.";
    error.hidden = button.disabled = false;
  }
});
loadWindow();
