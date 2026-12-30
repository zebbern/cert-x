import { initCsp } from "./csp.js";
import { helpButton } from "./settings-help.js";
const $ = id => document.getElementById(id);
let inventory, saving = false;
const zh = document.documentElement.lang === "zh-CN";
const modes = [["inherit", zh ? "默认" : "Default"], ["ask", zh ? "始终询问" : "Always ask"], ["allow", zh ? "允许" : "Allow"], ["disabled", zh ? "禁用" : "Disabled"]];
const opened = new Set();
async function request(op, extra = {}) {
  const response = await chrome.runtime.sendMessage({ type: "KI_PERMISSIONS", op, ...extra });
  if (!response?.ok) throw Error(response?.error || "Could not update permissions.");
  return response.result;
}
function selectRule(bucket, id, label, inheritedLabel) {
  const select = document.createElement("select");
  select.setAttribute("aria-label", label + " permission"); select.dataset.ruleId = id;
  for (const [value, text] of modes) { const option = document.createElement("option"); option.value = value; option.textContent = text; select.append(option); }
  select.value = inventory.policy[bucket][id] || "inherit";
  if (select.value === "inherit") {
    select.title = inheritedLabel;
    select.setAttribute("aria-description", inheritedLabel);
  }
  select.onchange = async () => {
    if (saving) { select.value = inventory.policy[bucket][id] || "inherit"; return; }
    saving = true; select.disabled = true;
    $("permissions-status").textContent = "Saving…";
    try { await request("set", { bucket, id, value: select.value }); await load(); $("permissions-status").textContent = "Saved · applies to the next tool call"; document.querySelector('[data-rule-id="' + CSS.escape(id) + '"]')?.focus(); }
    catch (error) { $("permissions-status").textContent = error.message; select.value = inventory.policy[bucket][id] || "inherit"; }
    finally { saving = false; select.disabled = false; }
  };
  return select;
}
function toolRow(tool) {
  const row = document.createElement("div");
  row.className = "permission-row";
  const text = document.createElement("div");
  const name = document.createElement("span");
  const identifier = document.createElement("small");
  name.textContent = tool.label;
  identifier.textContent = tool.name;
  identifier.title = tool.description || "";
  text.append(name, identifier);
  row.append(text, selectRule("tools", tool.id, tool.label, zh ? "沿用分组默认值" : "Use group default"));
  return row;
}

function permissionGroup(group, tools, searching) {
  const card = document.createElement("section");
  card.className = "permission-group";
  const head = document.createElement("div");
  head.className = "permission-head";
  const label = document.createElement(tools.length ? "button" : "div");
  label.className = "group-label";
  const title = document.createElement("span");
  title.textContent = group.label;
  label.append(title);
  const inherited = group.parent ? (zh ? "沿用 MCP 默认值" : "Use MCP default") : (zh ? "沿用当前模式" : "Use current mode");
  head.append(label, selectRule("groups", group.id, group.label, inherited));
  card.append(head);
  if (tools.length) {
    const count = document.createElement("small");
    const overrides = tools.filter(tool => inventory.policy.tools[tool.id]).length;
    const size = zh ? tools.length + " 个工具" : tools.length + (tools.length === 1 ? " tool" : " tools");
    const changed = zh ? overrides + " 个例外" : overrides + (overrides === 1 ? " override" : " overrides");
    count.textContent = overrides ? size + " · " + changed : size;
    label.type = "button";
    label.append(count);
    const list = document.createElement("div");
    list.id = "permission-tools-" + group.id;
    list.className = "permission-tools";
    label.setAttribute("aria-controls", list.id);
    const expand = open => {
      label.setAttribute("aria-expanded", String(open));
      list.hidden = !open;
      if (open && !list.childElementCount) list.append(...tools.map(toolRow));
    };
    expand(searching || opened.has(group.id));
    label.onclick = () => {
      if (!searching) {
        if (list.hidden) opened.add(group.id);
        else opened.delete(group.id);
      }
      expand(list.hidden);
    };
    card.append(list);
  } else if (group.parent) {
    const hint = document.createElement("p");
    hint.className = "hint";
    hint.textContent = zh ? "使用服务器后会列出工具。默认规则已生效。" : "Tools appear after first use. The server default already applies.";
    card.append(hint);
  }
  return card;
}

function render() {
  if (!inventory) return;
  const query = $("permissions-search").value.trim().toLowerCase();
  const list = $("permissions-groups");
  // A description can mention another tool by name. For an exact name,
  // show only the matching tools, including names shared by two servers.
  const exact = query ? inventory.tools.filter(tool =>
    tool.name.toLowerCase() === query || tool.label.toLowerCase() === query) : [];
  const candidates = exact.length ? exact : inventory.tools;
  list.replaceChildren();
  for (const group of inventory.groups) {
    const matches = !query || (!exact.length && group.label.toLowerCase().includes(query));
    const tools = candidates.filter(tool => tool.group === group.id &&
      (matches || exact.length || [tool.label, tool.name, tool.description].join(" ").toLowerCase().includes(query)));
    if (matches || tools.length) list.append(permissionGroup(group, tools, !!query));
  }
  const csp = $("csp-controls");
  csp.hidden = !!query && !"unblock csp page controls browser 解除 csp 页面控制".includes(query);
  list.hidden = !list.childElementCount && !csp.hidden;
  if (!list.childElementCount && csp.hidden) {
    const empty = document.createElement("p");
    empty.className = "empty-list";
    empty.textContent = zh ? "没有匹配的工具。" : "No matching tools.";
    list.append(empty);
  }
}
initCsp($("csp-controls"), helpButton("csp"));
async function load() { inventory = await request("inventory"); render(); }
$("permissions-search").oninput = render;
$("permissions-refresh").onclick = () => load().catch(error => $("permissions-status").textContent = error.message);
$("permissions-reset").onclick = () => $("permissions-reset-confirm").showModal();
$("permissions-reset-cancel").onclick = () => $("permissions-reset-confirm").close();
$("permissions-reset-yes").onclick = async () => {
  try { await request("reset"); $("permissions-reset-confirm").close(); await load(); $("permissions-status").textContent = "Defaults restored"; }
  catch (error) { $("permissions-status").textContent = error.message; }
};
try { await load(); } catch (error) { $("permissions-status").textContent = error.message; }
await import("./permission-requests.js");
