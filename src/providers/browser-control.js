import { kiSettingsDirectory } from "./settings-directory.js";
const $ = id => document.getElementById(id);
const lang = document.documentElement.lang;
const defaultAddress = $("browser-url").defaultValue;
function updateDefaultButton() {
  $("browser-default").hidden = $("browser-url").value.trim() === defaultAddress;
}
const statusLabel = state => kiSettingsDirectory.browserStatus(state, lang);
let busy = false, initialized = false, pendingUrl = "", actionError = "", currentState = null, editingEndpoint = false;
let sequence = 0, displayed = 0, confirmedAt = "", statusError = "";
async function request(op, extra = {}) {
  const response = await chrome.runtime.sendMessage({ type: "KI_BROWSER_CONTROL", op, ...extra });
  if (!response?.ok) throw Error(response?.error || "Browser control did not respond.");
  return response.result;
}
function render(state) {
  // These two live regions should announce changes, not every status check.
  const label = statusLabel(statusError ? null : state);
  const error = statusError || actionError || state?.reason || "";
  if ($("browser-status").textContent !== label) $("browser-status").textContent = label;
  $("browser-status").className = !statusError && state?.connected ? "connection-ok" : "";
  if ($("browser-error").textContent !== error) $("browser-error").textContent = error;
  $("browser-controller").textContent = statusError
    ? (state ? (lang === "zh-CN" ? "上次确认 " : "Last confirmed ") + statusLabel(state) + " · " + confirmedAt : "")
    : state?.controller ? [state.controller.name + " " + state.controller.version,
        editingEndpoint && state.url !== $("browser-url").value.trim() ? state.url : ""].filter(Boolean).join(" · ") : "";
  if (!state) return;
  if (!initialized) { $("browser-url").value = state.url; initialized = true; }
  updateDefaultButton();
  $("browser-connect").disabled = busy || state.state === "connecting";
  $("browser-connect").textContent = state.connected && !editingEndpoint ? "Change controller" : "Connect";
  $("browser-disconnect").hidden = !state.authorized && !state.reconnect && !state.connected;
  $("browser-disconnect").disabled = busy;
}
function confirmStatus(state) {
  currentState = state;
  confirmedAt = new Date().toLocaleTimeString(lang);
  statusError = "";
  render(state);
}
async function refresh() {
  if (busy || document.hidden) return;
  const read = ++sequence;
  let state;
  try { state = await request("status"); } catch {}
  if (busy || read < displayed) return;
  displayed = read;
  if (typeof state?.connected === "boolean") confirmStatus(state);
  else {
    statusError = lang === "zh-CN" ? "未能读取当前状态，正在重试。" : "Couldn’t read current status. Retrying…";
    render(currentState);
  }
}
$("browser-connect").onclick = async () => {
  if (currentState?.connected && !editingEndpoint) {
    editingEndpoint = true;
    $("browser-url").focus(); $("browser-url").select(); render(currentState); return;
  }
  pendingUrl = $("browser-url").value.trim();
  if (currentState?.authorized && pendingUrl === currentState.url) { await connect(false); return; }
  $("browser-authorize-url").textContent = pendingUrl || defaultAddress;
  $("browser-authorize").showModal();
};
$("browser-cancel").onclick = () => $("browser-authorize").close();
async function connect(authorize) {
  if (busy) return;
  displayed = ++sequence;
  $("browser-authorize").close(); busy = true; actionError = "";
  $("browser-connect").disabled = true;
  try { await request("connect", { url: pendingUrl, authorize }); editingEndpoint = false; }
  catch (error) { actionError = error.message; $("browser-error").textContent = actionError; busy = false; $("browser-connect").disabled = false; return; }
  busy = false; await refresh();
}
$("browser-allow").onclick = () => connect(true);
$("browser-disconnect").onclick = async () => {
  if (busy) return;
  displayed = ++sequence;
  busy = true; actionError = ""; $("browser-disconnect").disabled = true;
  try { confirmStatus(await request("disconnect")); }
  catch (error) { actionError = error.message; $("browser-error").textContent = actionError; }
  finally { busy = false; await refresh(); }
};
$("browser-url").oninput = () => {
  editingEndpoint = true;
  updateDefaultButton();
  if (currentState) render(currentState);
};
$("browser-default").onclick = () => {
  $("browser-url").value = defaultAddress;
  $("browser-url").oninput();
  $("browser-url").focus();
};
$("browser-status").textContent = statusLabel(undefined);
void refresh();
await import("./permission-requests.js");
const timer = setInterval(refresh, 1000);
window.addEventListener("pagehide", () => clearInterval(timer), { once: true });
document.addEventListener("visibilitychange", refresh);
