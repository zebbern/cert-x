import { parseMcpImport, mergeMcpImport } from "./mcp-import.js";
const $ = id => document.getElementById(id);
let preview = [];
const input = $("mcp-import-json");
const status = $("mcp-import-status");
const zh = document.documentElement.lang === "zh-CN";
function resizeImport() {
  input.style.height = "auto";
  // Keep the preview action and validation message in the same viewport.
  input.style.height = Math.min(input.scrollHeight + 2, window.innerHeight * 0.5) + "px";
}
function errorOffset(value, message) {
  const position = /at position (\d+)(?: \(line \d+ column \d+\))?$/i.exec(message);
  if (position) return Number(position[1]);
  // V8 sometimes includes an excerpt instead of an offset. Locate the first
  // prefix that reports this token. The token can also occur in valid text.
  const token = /^Unexpected token '.*?',/s.exec(message)?.[0];
  if (!token) return value.length;
  let start = 0, end = value.length;
  while (end - start > 1) {
    const mid = Math.floor((start + end) / 2);
    try { JSON.parse(value.slice(0, mid)); }
    catch (error) { if (error.message.startsWith(token)) { end = mid; continue; } }
    start = mid;
  }
  return start;
}
function showSyntaxError(error) {
  const offset = errorOffset(input.value, error.message);
  const prefix = input.value.slice(0,offset), lines = prefix.split("\n"), column = lines.at(-1).length + 1;
  // Keep raw pasted values out of the live region, even when V8 echoes them.
  const reason = /^Expected (.*?) (?:in JSON |at position )/.exec(error.message)?.[1];
  status.textContent = zh ? "JSON 格式无效，第 " + lines.length + " 行，第 " + column + " 列。"
    : "Invalid JSON at line " + lines.length + ", column " + column + "." + (reason ? " Expected " + reason + "." : "");
  input.focus();
  input.setSelectionRange(offset, offset+1);
  if (input.scrollHeight <= input.clientHeight) return;
  // A single pasted line can wrap over many screens.
  const measure = input.cloneNode(false);
  measure.removeAttribute("id");
  measure.value = prefix + "\u200b";
  Object.assign(measure.style, { position:"absolute", visibility:"hidden", width:input.offsetWidth+"px", height:"0" });
  input.after(measure);
  input.scrollTop = measure.scrollHeight - input.clientHeight / 2;
  measure.remove();
}
$("mcp-import-preview").onclick = () => {
  try {
    preview = parseMcpImport(input.value);
    $("mcp-import-list").replaceChildren();
    preview.forEach((entry, index) => {
      const label = document.createElement("label"); label.className = "import-row";
      const checkbox = document.createElement("input"); checkbox.type = "checkbox"; checkbox.checked = !entry.error; checkbox.disabled = !!entry.error; checkbox.dataset.index = index;
      const text = document.createElement("span"); text.textContent = entry.label + " · " + (entry.error || (entry.kind === "local" ? "Local command" : "Remote server"));
      label.append(checkbox, text); $("mcp-import-list").append(label);
    });
    $("mcp-import-save").hidden = !preview.some(entry => !entry.error);
    status.textContent = "Choose the servers to add. Existing entries are kept.";
  } catch (error) {
    input.setAttribute("aria-invalid","true");
    if (error instanceof SyntaxError) showSyntaxError(error);
    else { status.textContent = error.message; input.focus(); }
    $("mcp-import-save").hidden = true;
  }
};
input.oninput = () => {
  input.removeAttribute("aria-invalid");
  resizeImport();
  preview = [];
  $("mcp-import-list").replaceChildren();
  status.textContent = "";
  $("mcp-import-save").hidden = true;
};
$("mcp-import-save").onclick = async () => {
  $("mcp-import-save").disabled = true;
  try {
    const selected = [...$("mcp-import-list").querySelectorAll("input:checked")].map(node => preview[Number(node.dataset.index)]);
    if (!selected.length) throw Error("Select at least one server.");
    const data = await chrome.storage.local.get(["ki_mcp_servers", "ki_native_settings"]);
    const merged = mergeMcpImport(selected, data.ki_mcp_servers || [], data.ki_native_settings?.servers || []);
    const update = {};
    if (JSON.stringify(merged.remote) !== JSON.stringify(data.ki_mcp_servers || [])) update.ki_mcp_servers = merged.remote;
    if (JSON.stringify(merged.local) !== JSON.stringify(data.ki_native_settings?.servers || [])) update.ki_native_settings = { ...data.ki_native_settings, servers: merged.local };
    if (Object.keys(update).length) await chrome.storage.local.set(update);
    status.textContent = `Added ${merged.added} · skipped ${merged.skipped} existing`;
    $("mcp-import-save").hidden = true; input.value = ""; input.style.height = ""; $("mcp-import-list").replaceChildren(); preview = [];
  } catch (error) { status.textContent = error.message; }
  finally { $("mcp-import-save").disabled = false; }
};
