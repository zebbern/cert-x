const KEY = "ki_native_settings";
const $ = id => document.getElementById(id);
const zh = document.documentElement?.lang === "zh-CN";
function setEnabled(enabled) {
  $("native-enabled").setAttribute("aria-checked", String(enabled));
  $("native-enabled").classList.toggle("is-on", enabled);
}

async function requestStatus() {
  const response = await chrome.runtime.sendMessage({ type: "KI_NATIVE", op: "status" });
  if (response?.ok !== true) throw Error(response?.error || "Host did not respond.");
  return response.result;
}
function installationCommand() {
  $("native-install").textContent = 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\tools\\host\\install.ps1 -ExtensionId ' + chrome.runtime.id + ' -Browser ' + $("native-browser").value;
  $("native-copy-status").textContent = "";
}
function detectedBrowser() {
  const brands = navigator.userAgentData?.brands?.map(({ brand }) => brand) || [];
  if (brands.includes("Microsoft Edge") || /\bEdg\//.test(navigator.userAgent)) return "Edge";
  if (brands.includes("Google Chrome")) return "Chrome";
  if (/\bChromium\//.test(navigator.userAgent)) return "Chromium";
  // A Chromium brand or Chrome/ token alone is shared by several browsers.
  return null;
}
function showSetup(open) {
  $("native-setup").hidden = !open;
  $("native-setup-toggle").setAttribute("aria-expanded", String(open));
}
$("native-setup-toggle").addEventListener("click", () => showSetup($("native-setup").hidden));

async function checkHost() {
  $("native-check").disabled = true;
  $("native-status").textContent = zh ? "正在检查…" : "Checking…";
  $("native-status").className = "";
  try {
    const result = await requestStatus();
    const update = !result.features?.includes("command_jobs");
    $("native-status").textContent = zh ? "已连接" : "Connected";
    $("native-check").hidden = true;
    $("native-status").className = "connection-ok";
    $("native-detail").textContent = result.platform + ' · Node ' + result.node + ' · ' + result.home;
    $("native-error").textContent = update
      ? (zh ? "请更新本机服务以使用后台任务。" : "Update the host to use background jobs.") : "";
    showSetup(update);
  } catch (error) {
    $("native-status").textContent = /not found|not installed/i.test(error.message)
      ? (zh ? "需要设置" : "Setup needed") : (zh ? "未连接" : "Not connected");
    $("native-check").hidden = false;
    $("native-detail").textContent = "";
    $("native-error").textContent = error.message;
    showSetup(true);
  } finally { $("native-check").disabled = false; }
}
$("native-check").addEventListener("click", checkHost);
$("native-browser").addEventListener("change", installationCommand);
$("native-copy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText($("native-install").textContent); $("native-copy-status").textContent = "Copied"; }
  catch { $("native-copy-status").textContent = "Select and copy the command above."; }
});
$("native-enabled").addEventListener("click", async () => {
  const enabled = $("native-enabled").getAttribute("aria-checked") !== "true";
  setEnabled(enabled);
  $("native-enabled").disabled = true;
  $("native-access-status").textContent = "";
  try {
    const stored = (await chrome.storage.local.get(KEY))[KEY] || {};
    await chrome.storage.local.set({ [KEY]: { ...stored, enabled } });
  } catch (error) {
    setEnabled(!enabled);
    $("native-access-status").textContent = "Could not save: " + error.message;
  } finally { $("native-enabled").disabled = false; }
});
const browser = detectedBrowser();
if (browser) {
  $("native-browser").value = browser;
  $("native-browser-name").textContent = browser;
  $("native-detected").hidden = false;
  $("native-browser-picker").hidden = true;
  $("native-browser-change").addEventListener("click", () => {
    $("native-detected").hidden = true;
    $("native-browser-picker").hidden = false;
    $("native-browser").focus();
  });
}
installationCommand();
try {
  const stored = (await chrome.storage.local.get(KEY))[KEY];
  setEnabled(stored?.enabled === true);
  $("native-enabled").disabled = false;
} catch (error) { $("native-access-status").textContent = "Could not read settings: " + error.message; }
void checkHost();
