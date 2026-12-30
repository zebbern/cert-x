import { infoButton } from "./settings-help.js";

const $ = id => document.getElementById(id);
let busy = false;
function row(label, state, section, {detail, help, good} = {}) {
  const item = document.createElement("div"); item.className = "row";
  const text = document.createElement("div"); text.className = "row-main";
  const content = document.createElement("div"), heading = document.createElement("h3");
  const title = document.createElement("div");
  title.className = "label-with-help";
  heading.textContent = label;
  title.append(heading);
  if (help) title.append(infoButton("About " + label, help));
  content.append(title);
  if (detail) {
    const description = document.createElement("p");
    description.className = "meta";
    description.textContent = detail;
    content.append(description);
  }
  text.append(content);
  const link = document.createElement("a"); link.href = "?section=" + section; link.className = "section-link" + (good ? " connection-ok" : ""); link.textContent = state + " ›";
  link.onclick = event => {
    if (new URLSearchParams(location.search).get("embed") === "1") { event.preventDefault(); parent.postMessage({ type: "settings-section", section }, location.origin); }
  };
  item.append(text, link); return item;
}
async function refresh() {
  if (busy) return; busy = true; $("health-refresh").disabled = true; $("health-status").textContent = "Checking…";
  try {
    const response = await chrome.runtime.sendMessage({ type: "KI_WORKSPACE", op: "health" });
    if (!response?.ok) throw Error(response?.error || "Could not check capabilities.");
    const health = response.result, list = $("health-list"), host = health.local.host;
    const connected = host.state === "connected";
    const local = !connected ? "Not connected" : host.updateNeeded ? "Update host" : health.local.enabled ? "Ready" : "Access off";
    list.replaceChildren(
      row("Custom models", health.modelProviders.configured + " configured", "models", {
        help:"Counts saved providers. Test credentials in Models.",
      }),
      row("Local computer", local, "local", {
        detail:host.error || (host.updateNeeded ? "Re-run the host installer for jobs and task outputs."
          : connected ? "Native host " + host.revision + " · " + host.platform : ""),
        good:connected && health.local.enabled && !host.updateNeeded,
      }),
      row("MCP servers", health.mcp.discoveredTools + " tools discovered", "mcp", {
        detail:health.mcp.remoteConfigured + " remote · " + health.mcp.localConfigured + " local",
        help:health.mcp.note,
      }),
      ...(health.ptk ? [row("Security testing", "Check page", "ptk", {
        help:"PTK v10 readiness is checked on the selected browser tab.",
      })] : []),
      row("External controller", health.browserControl.connected ? "Connected" : "Not connected", "browser", {
        detail:health.browserControl.controller?.name, good:health.browserControl.connected,
        help:"The external controller is optional. Built-in tab tools work independently.",
      }),
      row("Tool permissions", health.permissions.overrides + " overrides", "tools", {
        detail:health.permissions.mode === "full_access" ? "Full access" : "Requires approval",
      }),
    );
    $("health-details").textContent = "cert-x " + health.extensionVersion;
    $("health-errors").textContent = health.mcp.discoveryErrors.map(item => item.label + ": " + item.error).join("\n");
    $("health-errors").hidden = !health.mcp.discoveryErrors.length;
    $("health-status").textContent = "Checked " + new Date(health.checkedAt).toLocaleTimeString();
  } catch (error) { $("health-status").textContent = error.message; }
  finally { busy = false; $("health-refresh").disabled = false; }
}
$("health-refresh").onclick = refresh;
// The status line already describes the pending check. Keep navigation usable.
void refresh();
