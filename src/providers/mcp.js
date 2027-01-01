import { confirmRemoval, draftEditor } from "./drafts.js";
import { infoButton } from "./settings-help.js";

const KEY = "ki_mcp_servers";
const $ = (id) => document.getElementById(id);
const copy = {
  en: {
    heading: "Remote servers",
    add: "Add a server",
    empty: "No remote servers yet.",
    formAdd: "Add an MCP server",
    formEdit: "Edit MCP server",
    name: "Name (optional)",
    setName: "Set name",
    url: "Server URL",
    token: "Token (optional)",
    tokenHint: "Paste the key only, without Bearer.",
    test: "Test connection",
    testing: "Testing…",
    known: "Quick connect",
    signIn: "Sign in",
    signingIn: "Waiting for you to approve…",
    signedIn: "Connected · available next message",
    cancelled: "Sign-in was cancelled.",
    needsAuth: "This server uses sign-in. Click Sign in.",
    signed: "Signed in",
    postmanUs: "Sign in with your Postman account. No API key.",
    postmanEu: "Paste an API key created in the EU Postman account.",
    zaiSearch: "Paste a GLM Coding Plan key. The model searches the web from Z.ai's servers; each search uses plan credits.",
    addKey: "Add with key",
    save: "Save",
    cancel: "Cancel",
    edit: "Edit",
    remove: "Remove",
    confirm: "Remove this server?",
    yes: "Remove",
    no: "Keep",
    urlError: "Enter a URL that starts with http:// or https://.",
    saved: "Connected · available next message",
    connected: (names) => `Connected · ${names.length} ${names.length === 1 ? "tool" : "tools"}`,
    none: "Connected, but the server published no tools.",
  },
  zh: {
    heading: "远程服务器",
    add: "添加服务器",
    empty: "还没有 MCP 服务器。",
    formAdd: "添加 MCP 服务器",
    formEdit: "编辑 MCP 服务器",
    name: "名称（可选）",
    setName: "设置名称",
    url: "服务器地址",
    token: "令牌（可选）",
    tokenHint: "只粘贴密钥本身，不要带 Bearer。欧盟地址只接受 postman.eu 的密钥；postman.com 的密钥请用 https://mcp.postman.com/minimal。",
    test: "测试连接",
    testing: "测试中…",
    known: "可用的服务器",
    signIn: "登录",
    signingIn: "等待你在网页上确认…",
    signedIn: "已登录。下一条消息会带上这些工具。",
    cancelled: "登录已取消。",
    needsAuth: "这个服务器需要登录。点击“登录”。",
    signed: "已登录",
    postmanUs: "用 Postman 账号登录，不需要 API key。",
    postmanEu: "粘贴在欧盟 Postman 账号里创建的 API key。",
    zaiSearch: "粘贴 GLM Coding Plan 的 API key。模型通过 Z.ai 的服务器联网搜索，每次搜索消耗套餐额度。",
    addKey: "用密钥添加",
    save: "保存",
    cancel: "取消",
    edit: "编辑",
    remove: "移除",
    confirm: "移除这个服务器？",
    yes: "移除",
    no: "保留",
    urlError: "请填写以 http:// 或 https:// 开头的地址。",
    saved: "已保存。下一条消息会带上这些工具。",
    connected: (names) => `已连上。工具：${names.join("、")}`,
    none: "已连上，但服务器没有发布工具。",
  },
};

const KNOWN = [
  { label: "Postman (US)", url: "https://mcp.postman.com/minimal", auth: "oauth", blurb: "postmanUs" },
  { label: "Postman (EU)", url: "https://mcp.eu.postman.com/minimal", auth: "token", blurb: "postmanEu" },
  // https://docs.z.ai/devpack/mcp/search-mcp-server: one tool, web_search_prime.
  { label: "Z.ai Web Search", url: "https://api.z.ai/api/mcp/web_search_prime/mcp", auth: "token", blurb: "zaiSearch" },
];

let lang = "en";
let servers = [];
let editingId = null;
let openedFrom;
const t = () => copy[lang] || copy.en;

function status(text, kind) {
  const node = $("mcp-status");
  const url = $("mcp-url");
  if (kind === "error" && text === t().urlError) {
    url.setAttribute("aria-invalid", "true");
    url.setAttribute("aria-describedby", node.id);
  } else {
    url.removeAttribute("aria-invalid");
    url.removeAttribute("aria-describedby");
  }
  node.textContent = text || "";
  node.classList.toggle("is-error", kind === "error");
  node.classList.toggle("is-ok", kind === "ok");
}

function applyCopy() {
  const s = t();
  $("mcp-heading").textContent = s.heading;
  $("mcp-add").textContent = s.add;
  $("mcp-label-name").textContent = s.name;
  $("mcp-edit-name").textContent = s.setName;
  $("mcp-label-url").textContent = s.url;
  $("mcp-label-token").textContent = s.token;
  $("mcp-token-hint").textContent = s.tokenHint;
  $("mcp-test").textContent = s.test;
  $("mcp-known-heading").textContent = s.known;
  $("mcp-signin").textContent = s.signIn;
  $("mcp-cancel").textContent = s.cancel;
  $("mcp-save").textContent = editingId ? s.save : (lang === "zh" ? "连接" : "Connect");
  $("mcp-form-title").textContent = editingId ? s.formEdit : s.formAdd;
}

async function persist(next) {
  await chrome.storage.local.set({ [KEY]: next });
  servers = next;
  render();
}

function renderKnown() {
  const s = t();
  const list = $("mcp-known");
  list.replaceChildren();
  for (const item of KNOWN) {
    const row = document.createElement("div");
    row.className = "row";
    const main = document.createElement("div");
    main.className = "row-main";
    const text = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = item.label;
    text.className = "label-with-help";
    const about = lang === "zh" ? "关于 " : "About ";
    text.append(title, infoButton(about + item.label, s[item.blurb]));
    main.append(text);
    const actions = document.createElement("div");
    actions.className = "actions";
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = item.auth === "oauth" ? s.signIn : s.addKey;
    button.addEventListener("click", () => {
      if (item.auth === "oauth") signIn(item.url, item.label);
      else {
        openForm(null, item);
        $("mcp-token").focus();
      }
    });
    actions.append(button);
    row.append(main, actions);
    list.append(row);
  }
}

function render() {
  const s = t();
  renderKnown();
  const list = $("mcp-list");
  list.replaceChildren();
  if (!servers.length) {
    const empty = document.createElement("p");
    empty.className = "note";
    empty.style.padding = "12px 16px";
    empty.textContent = s.empty;
    list.append(empty);
    return;
  }
  for (const server of servers) {
    const row = document.createElement("div");
    row.className = "row";
    const main = document.createElement("div");
    main.className = "row-main";
    const text = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = server.label || server.url;
    const meta = document.createElement("p");
    meta.className = "meta";
    meta.textContent = server.oauth?.accessToken ? `${s.signed} · ${server.url}` : server.url;
    text.append(title, meta);
    main.append(text);
    const actions = document.createElement("div");
    actions.className = "actions";
    const edit = document.createElement("button");
    edit.type = "button";
    edit.textContent = s.edit;
    edit.addEventListener("click", () => openForm(server.id));
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "danger";
    remove.textContent = s.remove;
    remove.addEventListener("click", () => confirmRemoval({
      actions, add: $("mcp-add"), question: s.confirm, yes: s.yes, no: s.no,
      remove: () => persist(servers.filter(item => item.id !== server.id)),
    }));
    actions.append(edit, remove);
    row.append(main, actions);
    list.append(row);
  }
}

function openForm(id, preset) {
  openedFrom = document.activeElement;
  const server = id ? servers.find((item) => item.id === id) : null;
  editingId = server ? server.id : null;
  $("mcp-form").hidden = false;
  $("mcp-name").value = server?.label || preset?.label || "";
  $("mcp-url").value = server?.url || preset?.url || "";
  $("mcp-name").placeholder = serverHost();
  $("mcp-name-field").hidden = !$("mcp-name").value;
  $("mcp-edit-name").hidden = !!$("mcp-name").value;
  // Connect already tests the URL and handles sign-in when requested.
  $("mcp-test").hidden = !server;
  $("mcp-signin").hidden = !server?.oauth;
  $("mcp-token").value = "";
  applyCopy();
  edits.open();
  $("mcp-url").focus();
  $("mcp-form").scrollIntoView({ block: "nearest" });
}

$("mcp-edit-name").onclick = () => {
  $("mcp-name-field").hidden = false;
  $("mcp-edit-name").hidden = true;
  $("mcp-name").focus();
};
function serverHost() {
  try {
    const value = $("mcp-url").value.trim();
    return /^https?:\/\//i.test(value) ? new URL(value).host : "";
  } catch { return ""; }
}

$("mcp-url").oninput = () => {
  $("mcp-name").placeholder = serverHost();
  edits.invalidateFeedback();
};

async function checkServer({ save }) {
  const revision = edits.revision;
  const s = t(), url = $("mcp-url").value.trim(), host = serverHost();
  if (!host) return status(s.urlError, "error");
  const current = editingId ? servers.find(item => item.id === editingId) : null;
  const token = $("mcp-token").value || (current?.url === url ? current.token : "") || "";
  const label = $("mcp-name").value.trim() || host;
  const id = editingId;
  $("mcp-save").disabled = $("mcp-test").disabled = true;
  status(s.testing);
  let next;
  try {
    const result = await chrome.runtime.sendMessage({ type: "KI_MCP", op: "test", server: { url, token } });
    if (revision !== edits.revision) return;
    if ($("mcp-form").hidden || id !== editingId || $("mcp-url").value.trim() !== url) {
      status("");
      return;
    }
    if (result?.needsAuth) {
      $("mcp-signin").hidden = false;
      if (save) await signIn(url, label);
      else status(s.needsAuth, "error");
      return;
    }
    if (!result?.ok) throw Error(result?.error || "Connection failed");
    if (!save) return status(result.tools?.length ? s.connected(result.tools) : s.none, "ok");
    const record = {
      id: id || crypto.randomUUID().slice(0, 8), label, url, token,
      ...(current?.oauth && current.url === url ? { oauth: current.oauth } : {}),
    };
    next = id ? servers.map(item => item.id === id ? record : item) : [...servers, record];
  } catch (error) {
    if (revision !== edits.revision) return;
    // Some servers require sign-in without advertising it during discovery.
    $("mcp-signin").hidden = false;
    status(error.message, "error");
    return;
  } finally {
    if (revision === edits.revision) {
      if (!save) $("mcp-save").disabled = false;
      $("mcp-test").disabled = false;
      if (!$("mcp-form").hidden) $("mcp-test").hidden = false;
    }
  }
  status("");
  await persist(next);
  closeForm();
  status(s.saved, "ok");
}

async function load() {
  const stored = await chrome.storage.local.get(KEY);
  lang = document.documentElement.lang === "zh-CN" ? "zh" : "en";
  servers = Array.isArray(stored[KEY]) ? stored[KEY] : [];
  applyCopy();
  render();
}

$("mcp-add").addEventListener("click", () => openForm(null));
function closeForm(returnTo = $("mcp-add")) {
  edits.close();
  editingId = null;
  $("mcp-form").hidden = true;
  $("mcp-token").value = "";
  returnTo.focus();
}
function cancelForm() {
  closeForm(openedFrom?.isConnected ? openedFrom : $("mcp-add"));
  applyCopy();
}
$("mcp-cancel").addEventListener("click", cancelForm);
async function signIn(url, label) {
  const s = t();
  if (!/^https?:\/\//i.test(url || "")) {
    status(s.urlError, "error");
    return;
  }
  $("mcp-signin").disabled = true;
  status(s.signingIn);
  try {
    const start = await chrome.runtime.sendMessage({ type: "KI_MCP", op: "auth-start", server: { url, label } });
    if (!start?.ok) {
      status(start?.error || "Failed", "error");
      return;
    }
    const responseUrl = await chrome.identity.launchWebAuthFlow({ url: start.url, interactive: true });
    const done = await chrome.runtime.sendMessage({ type: "KI_MCP", op: "auth-finish", state: start.state, responseUrl, server: { url, label } });
    if (!done?.ok) {
      status(done?.error || "Failed", "error");
      return;
    }
    const stored = await chrome.storage.local.get(KEY);
    servers = Array.isArray(stored[KEY]) ? stored[KEY] : [];
    closeForm();
    render();
    status(s.signedIn, "ok");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    status(/cancel|closed|did not approve/i.test(message) ? s.cancelled : message, "error");
  } finally {
    $("mcp-signin").disabled = false;
  }
}

$("mcp-test").addEventListener("click", () => checkServer({ save: false }));
$("mcp-signin").addEventListener("click", () => signIn($("mcp-url").value.trim(), $("mcp-name").value.trim()));
const edits = draftEditor($("mcp-form"), {
  cancel: cancelForm,
  clearFeedback() {
    $("mcp-save").disabled = $("mcp-test").disabled = false;
    status("");
  },
  read: () => [$("mcp-url").value, $("mcp-name").value, !!$("mcp-token").value],
  valid(report) {
    const valid = !!serverHost();
    if (!valid && report) { status(t().urlError, "error"); $("mcp-url").focus(); }
    return valid;
  },
  save: () => checkServer({ save: true }),
});
await load();
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes[KEY]) { servers = changes[KEY].newValue || []; render(); }
});
