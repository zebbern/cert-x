import { parseMcpImport, mergeMcpImport } from "./mcp-import.js";
const $ = id => document.getElementById(id);
let preview = [];
const input = $("mcp-import-json");
const status = $("mcp-import-status");
const zh = document.documentElement.lang === "zh-CN";
const dialog = $("mcp-import-dialog");
const destination = $("mcp-destination");
const target = () => destination.querySelector("input:checked").value;
const list = $("mcp-import-list");
const save = $("mcp-import-save");
const hints = {
  remote: zh ? "远程服务器使用 HTTP 或 HTTPS 地址。" : "Remote servers use HTTP or HTTPS URLs.",
  local: zh ? "本机服务器使用命令。启用本机访问后，导入的程序可能会启动。" :
    "Local servers use commands. Programs may start if local access is on.",
  both: zh ? "网址将导入远程服务器，命令将导入本机服务器。启用本机访问后，程序可能会启动。" :
    "URLs go to Remote and commands go to Local. Programs may start if local access is on.",
};

function updateDestination() {
  const mode = target();
  $("mcp-import-hint").textContent = hints[mode];
  if (!preview.length) return;
  let matching = 0, excluded = 0;
  for (const checkbox of list.querySelectorAll("input")) {
    const entry = preview[Number(checkbox.dataset.index)];
    const other = !entry.error && mode !== "both" && entry.kind !== mode;
    checkbox.closest("label").hidden = other;
    checkbox.disabled = !!entry.error || other;
    if (other) excluded++;
    if (!checkbox.disabled) matching++;
  }
  save.hidden = !matching;
  if (excluded) {
    const other = mode === "remote" ? (zh ? "本机" : "Local") : (zh ? "远程" : "Remote");
    status.textContent = zh ? `已排除 ${excluded} 个${other}服务器。可更改导入位置。`
      : `${excluded} ${other} ${excluded === 1 ? "entry" : "entries"} excluded. Change the destination to include ${excluded === 1 ? "it" : "them"}.`;
  } else {
    status.textContent = matching
      ? (zh ? "选择要添加的服务器。保留已有条目。" : "Choose the servers to add. Existing entries are kept.")
      : (zh ? "没有可导入的服务器。" : "No importable servers.");
  }
}
destination.onchange = updateDestination;
updateDestination();
$("mcp-import-open").onclick = () => {
  dialog.showModal();
  resizeImport();
  input.focus();
};
$("mcp-import-close").onclick = () => dialog.close();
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
    list.replaceChildren();
    preview.forEach((entry, index) => {
      const label = document.createElement("label"); label.className = "import-row";
      const checkbox = document.createElement("input"); checkbox.type = "checkbox"; checkbox.checked = !entry.error; checkbox.disabled = !!entry.error; checkbox.dataset.index = index;
      const kind = entry.kind === "local" ? (zh ? "本机命令" : "Local command") : (zh ? "远程服务器" : "Remote server");
      const text = document.createElement("span");
      text.textContent = entry.label + " · " + (entry.error || kind);
      label.append(checkbox, text); list.append(label);
    });
    updateDestination();
  } catch (error) {
    input.setAttribute("aria-invalid","true");
    if (error instanceof SyntaxError) showSyntaxError(error);
    else { status.textContent = error.message; input.focus(); }
    save.hidden = true;
  }
};
input.oninput = () => {
  input.removeAttribute("aria-invalid");
  resizeImport();
  preview = [];
  list.replaceChildren();
  status.textContent = "";
  save.hidden = true;
};
save.onclick = async () => {
  save.disabled = destination.disabled = input.readOnly = true;
  $("mcp-import-preview").disabled = true;
  try {
    const selected = [...list.querySelectorAll("input:checked:enabled")].map(node => preview[Number(node.dataset.index)]);
    if (!selected.length) throw Error("Select at least one server.");
    const keys = new Set(selected.map(entry=>entry.kind === "remote" ? "ki_mcp_servers" : "ki_native_settings"));
    const data = await chrome.storage.local.get([...keys]);
    const merged = mergeMcpImport(selected, data.ki_mcp_servers || [], data.ki_native_settings?.servers || []);
    const update = {};
    if (JSON.stringify(merged.remote) !== JSON.stringify(data.ki_mcp_servers || [])) update.ki_mcp_servers = merged.remote;
    if (JSON.stringify(merged.local) !== JSON.stringify(data.ki_native_settings?.servers || [])) update.ki_native_settings = { ...data.ki_native_settings, servers: merged.local };
    if (Object.keys(update).length) await chrome.storage.local.set(update);
    const result = $("mcp-status");
    result.classList.remove("is-error");
    result.classList.add("is-ok");
    result.textContent = zh ? `已添加 ${merged.added} · 已跳过 ${merged.skipped} 个已有条目` : `Added ${merged.added} · skipped ${merged.skipped} existing`;
    save.hidden = true;
    input.value = "";
    input.style.height = "";
    list.replaceChildren();
    status.textContent = "";
    preview = [];
    destination.querySelector('[value="remote"]').checked = true;
    updateDestination();
    dialog.close();
    result.scrollIntoView({ block: "nearest" });
  } catch (error) { status.textContent = error.message; }
  finally {
    save.disabled = destination.disabled = input.readOnly = false;
    $("mcp-import-preview").disabled = false;
  }
};
