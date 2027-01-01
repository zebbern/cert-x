import { confirmRemoval, draftEditor } from "./drafts.js";
import {
  PRESETS,
  hostForStorage,
  modelsUrl,
  normalizeDiscoveredModels,
  parseModelIds,
  presetById,
  validateDraft,
} from "./providers-catalog.mjs";

const STORAGE_KEY = "sidepanel_connections";
const ROW_ICON = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.5 7.5h-9v9h9v-9Z"/><path fill-rule="evenodd" d="M8.25 2.25A.75.75 0 0 1 9 3v.75h2.25V3a.75.75 0 0 1 1.5 0v.75H15V3a.75.75 0 0 1 1.5 0v.75h.75a3 3 0 0 1 3 3v.75H21A.75.75 0 0 1 21 9h-.75v2.25H21a.75.75 0 0 1 0 1.5h-.75V15H21a.75.75 0 0 1 0 1.5h-.75v.75a3 3 0 0 1-3 3h-.75V21a.75.75 0 0 1-1.5 0v-.75h-2.25V21a.75.75 0 0 1-1.5 0v-.75H9V21a.75.75 0 0 1-1.5 0v-.75h-.75a3 3 0 0 1-3-3v-.75H3A.75.75 0 0 1 3 15h.75v-2.25H3a.75.75 0 0 1 0-1.5h.75V9H3a.75.75 0 0 1 0-1.5h.75v-.75a3 3 0 0 1 3-3h.75V3a.75.75 0 0 1 .75-.75ZM6 6.75A.75.75 0 0 1 6.75 6h10.5a.75.75 0 0 1 .75.75v10.5a.75.75 0 0 1-.75.75H6.75a.75.75 0 0 1-.75-.75V6.75Z" clip-rule="evenodd"/></svg>`;

const copy = {
  en: {
    intro: "Connect a provider, then choose its model in chat.",
    saved: "Saved providers",
    add: "Add a provider",
    edit: "Edit",
    remove: "Remove",
    confirmRemove: "Remove this provider?",
    yes: "Remove",
    no: "Keep",
    empty: "No providers yet. Add one, then pick its model from the menu in the side panel.",
    formAdd: "Add a provider",
    formEdit: "Edit provider",
    preset: "Provider",
    name: "Name (optional)",
    editName: "Set name",
    editHost: "Change URL",
    editModels: "Set model IDs",
    discover: "Automatic model discovery",
    host: "Base URL",
    key: "API key",
    models: "Model IDs (optional)",
    modelsHint: "Enter one ID per line or leave blank to show up to 40 models.",
    routerHint: "Leave blank for all OpenRouter chat models, or enter one ID per line.",
    save: "Save",
    test: "Test connection",
    cancel: "Cancel",
    show: "Show",
    hide: "Hide",
    keySaved: "A key is already saved. Leave this blank to keep it.",
    testOk: "Connected.",
    filterModels: "Filter models",
    noMatch: "No matching models.",
    use: "Use",
    noModels: "Connected, but no chat models came back. Enter a model ID below.",
    ready: "Ready in the model menu",
    summaries: {
      anthropic: "Anthropic messages API",
      openai: "Chat and Codex models",
      openrouter: "One key for many models",
      kimi: "Moonshot chat models",
      deepseek: "DeepSeek chat models",
      groq: "Fast hosted models",
      mistral: "Mistral chat models",
      gemini: "Google AI Studio",
      zai: "GLM Coding Plan models",
      "zai-standard": "GLM models, pay-as-you-go",
      local: "Ollama or LM Studio",
      custom: "Any OpenAI-style server",
      "anthropic-custom": "Any Claude-style server",
    },
    hostOpenAI: "OpenAI-compatible URLs usually end in /v1.",
    hostError: "Enter the base URL.",
    hostScheme: "The URL needs to start with http:// or https://.",
    keyError: "Enter an API key.",
    none: "No key",
  },
  zh: {
    intro: "连接提供方，然后在聊天中选择模型。",
    saved: "已保存的提供方",
    add: "添加提供方",
    edit: "编辑",
    remove: "移除",
    confirmRemove: "移除这个提供方？",
    yes: "移除",
    no: "保留",
    empty: "还没有提供方。添加后，在侧边栏的模型菜单里选择它。",
    formAdd: "添加提供方",
    formEdit: "编辑提供方",
    preset: "提供方",
    name: "名称（可选）",
    editName: "设置名称",
    editHost: "更改地址",
    editModels: "设置模型 ID",
    discover: "自动获取模型",
    host: "服务地址",
    key: "API key",
    models: "模型 ID（可选）",
    modelsHint: "每行填写一个 ID，留空则显示最多 40 个模型。",
    routerHint: "留空显示所有 OpenRouter 对话模型，或每行填写一个模型 ID。",
    filterModels: "筛选模型",
    noMatch: "没有匹配的模型。",
    save: "保存",
    test: "测试连接",
    cancel: "取消",
    show: "显示",
    hide: "隐藏",
    keySaved: "已保存密钥。留空表示继续使用它。",
    testOk: "已连上。",
    use: "使用",
    noModels: "已连接，但未返回可用的对话模型。请在下方填写模型 ID。",
    ready: "可在模型菜单里选用",
    summaries: {
      anthropic: "Anthropic 消息接口",
      openai: "对话和 Codex 模型",
      openrouter: "一个密钥，多个模型",
      kimi: "Moonshot 对话模型",
      deepseek: "DeepSeek 对话模型",
      groq: "高速托管模型",
      mistral: "Mistral 对话模型",
      gemini: "Google AI Studio",
      zai: "GLM Coding Plan 套餐模型",
      "zai-standard": "GLM 模型，按量付费",
      local: "本机 Ollama 或 LM Studio",
      custom: "任意 OpenAI 兼容服务",
      "anthropic-custom": "任意 Claude 兼容服务",
    },
    hostOpenAI: "兼容 OpenAI 的地址通常以 /v1 结尾。",
    hostError: "请填写服务地址。",
    hostScheme: "地址需要以 http:// 或 https:// 开头。",
    keyError: "请填写 API key。",
    none: "无密钥",
  },
};

const $ = (id) => document.getElementById(id);

let language = "en";
let raw = [];
let editingId = null;
let editButton;
let justSavedId = null;
const draftHosts = new Map();
const CHECK_ICON = `<svg width="12" height="12" viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M2.5 7.5 5.5 10.5 11.5 3.5" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"></path></svg>`;

function t() {
  return copy[language] ?? copy.en;
}

function text(id, value) {
  const node = $(id);
  if (node) node.textContent = value;
}

function applyCopy() {
  const strings = t();
  document.documentElement.lang = language === "zh" ? "zh-CN" : "en";
  text("intro", strings.intro);
  text("saved-heading", strings.saved);
  text("add", strings.add);
  text("form-title", editingId ? strings.formEdit : strings.formAdd);
  text("label-preset", strings.preset);
  text("label-name", strings.name);
  text("edit-name", strings.editName);
  text("edit-host", strings.editHost);
  text("edit-models", strings.editModels);
  text("models-auto", strings.discover);
  text("label-host", strings.host);
  text("label-key", strings.key);
  text("label-models", strings.models);
  text("save", strings.save);
  text("test", strings.test);
  $("result-filter").placeholder = strings.filterModels;
  $("result-filter").setAttribute("aria-label", strings.filterModels);
  text("cancel", strings.cancel);
  text("toggle-key", $("key").type === "password" ? strings.show : strings.hide);
}

function presetOptions() {
  const select = $("preset");
  const current = select.value;
  select.replaceChildren();
  for (const preset of PRESETS) {
    const option = document.createElement("option");
    option.value = preset.id;
    option.textContent = preset.label;
    select.append(option);
  }
  if (PRESETS.some((preset) => preset.id === current)) select.value = current;
  syncPicker();
}

function syncPicker() {
  const select = $("preset");
  const menu = $("preset-menu");
  const button = $("preset-button");
  if (!select || !menu || !button) return;
  const selected = select.options[select.selectedIndex];
  $("preset-value").textContent = selected ? selected.textContent : "";
  menu.replaceChildren();
  for (const option of select.options) {
    const item = document.createElement("li");
    item.setAttribute("role", "option");
    item.id = `preset-opt-${option.value}`;
    item.dataset.value = option.value;
    const copyWrap = document.createElement("span");
    copyWrap.className = "picker-copy";
    const name = document.createElement("span");
    name.className = "picker-name";
    name.textContent = option.textContent;
    const sub = document.createElement("span");
    sub.className = "picker-sub";
    sub.textContent = t().summaries[option.value] || "";
    copyWrap.append(name, sub);
    const mark = document.createElement("span");
    mark.className = "picker-check";
    mark.innerHTML = CHECK_ICON;
    item.append(copyWrap, mark);
    const on = option.value === select.value;
    item.setAttribute("aria-selected", on ? "true" : "false");
    if (on) item.className = "is-selected";
    menu.append(item);
  }
}

function pickerOpen() {
  return !$("preset-menu").hidden;
}

function openPicker() {
  $("preset-menu").hidden = false;
  $("preset-button").setAttribute("aria-expanded", "true");
  highlightPreset($("preset-menu").querySelector(".is-selected"));
}

function closePicker() {
  $("preset-menu").hidden = true;
  $("preset-button").setAttribute("aria-expanded", "false");
  $("preset-button").removeAttribute("aria-activedescendant");
}

function highlightPreset(item) {
  if (!item) return;
  $("preset-menu").querySelector(".is-active")?.classList.remove("is-active");
  item.classList.add("is-active");
  $("preset-button").setAttribute("aria-activedescendant", item.id);
  item.scrollIntoView({ block: "nearest" });
}

function choosePreset(item) {
  if (item && $("preset").value !== item.dataset.value) {
    $("preset").value = item.dataset.value;
    $("preset").dispatchEvent(new Event("change", { bubbles: true }));
  }
  closePicker();
  $("preset-button").focus();
}

function selectedPreset() {
  return presetById($("preset").value);
}

function setHint(id, value) {
  const node = $(id);
  node.textContent = value || "";
  node.hidden = !value;
}

function fillPresetHints() {
  const preset = selectedPreset();
  if (!preset) return;
  $("name").placeholder = preset.label;
  $("host").placeholder = preset.hostHint || preset.defaultHost;
  text("host-default", preset.defaultHost);
  const strings = t();
  text("models-hint", preset.id === "openrouter" ? strings.routerHint : strings.modelsHint);
  setHint("host-hint", preset.route === "chat-completions" ? strings.hostOpenAI : "");
  const savedKey = editingId && raw.find((item) => item.id === editingId)?.apiKey;
  setHint("key-hint", savedKey ? strings.keySaved : preset.keyHint || (preset.keyOptional ? strings.none : ""));
}

// Keep explicit values in view. Standard presets only need the API key.
function showField(id, show) {
  $(id + "-field").hidden = !show;
  $(id === "name" ? "edit-name" : id + "-summary").hidden = show;
}

function showOverrides() {
  const preset = selectedPreset();
  const duplicate = raw.some(item => item.id !== editingId && item.presetId === preset.id);
  showField("host", !preset.defaultHost || preset.id === "local" || $("host").value !== preset.defaultHost);
  showField("name", duplicate || !preset.defaultHost || !!$("name").value);
  showField("models", !!$("models").value);
}

function savedHost(item, preset) {
  // Older connections use host; the worker still honors both formats.
  return item.hostOverride || item.host || preset.defaultHost;
}

function maskKey(key) {
  if (!key) return t().none;
  if (key.length <= 4) return "••••";
  return `••••${key.slice(-4)}`;
}

function renderList() {
  const strings = t();
  const list = $("list");
  const visible = raw.filter((item) => presetById(item.presetId));
  list.replaceChildren();
  if (visible.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = strings.empty;
    list.append(empty);
    return;
  }
  for (const item of visible) {
    const preset = presetById(item.presetId);
    const row = document.createElement("div");
    row.className = "row";
    const info = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = item.label || preset.label;
    const meta = document.createElement("p");
    meta.className = "meta";
    meta.textContent = savedHost(item, preset) || "—";
    info.append(title, meta);
    const icon = document.createElement("span");
    icon.className = "row-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.innerHTML = ROW_ICON;
    const main = document.createElement("div");
    main.className = "row-main";
    main.append(icon, info);
    const actions = document.createElement("div");
    actions.className = "actions";
    const pill = document.createElement("span");
    pill.className = "key-pill";
    pill.textContent = maskKey(item.apiKey);
    actions.append(pill);
    const edit = document.createElement("button");
    edit.type = "button";
    edit.textContent = strings.edit;
    edit.addEventListener("click", () => startEdit(item.id, edit));
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "danger";
    remove.textContent = strings.remove;
    remove.addEventListener("click", () => confirmRemoval({
      actions, add: $("add"), question: strings.confirmRemove, yes: strings.yes, no: strings.no,
      remove: () => removeConnection(item.id),
    }));
    actions.append(edit, remove);
    row.append(main, actions);
    if (item.id === justSavedId) {
      const wrap = document.createElement("div");
      const ready = document.createElement("p");
      ready.className = "ready";
      ready.textContent = strings.ready;
      wrap.append(row, ready);
      list.append(wrap);
    } else {
      list.append(row);
    }
  }
}

async function load() {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  language = document.documentElement.lang === "zh-CN" ? "zh" : "en";
  raw = Array.isArray(stored[STORAGE_KEY]) ? stored[STORAGE_KEY] : [];
  applyCopy();
  presetOptions();
  fillPresetHints();
  renderList();
}

function showEditor(show) {
  $("editor").hidden = !show;
  document.body.classList.toggle("editing", show);
  closePicker();
  draftHosts.clear();
  if (show) {
    edits.open();
    $("editor").scrollIntoView({ block: "nearest" });
  } else {
    edits.close();
    $("key").value = "";
    $("key").type = "password";
  }
}

function clearErrors() {
  for (const id of ["host", "key"]) {
    const node = $(id + "-error");
    node.hidden = true;
    node.textContent = "";
    $(id).removeAttribute("aria-invalid");
    $(id).setAttribute("aria-describedby", id + "-hint");
  }
  clearTestFeedback();
}

function clearTestFeedback() {
  $("save").disabled = $("test").disabled = false;
  $("test-panel").hidden = true;
  $("status").hidden = true;
  $("result-filter").value = "";
  $("result-filter").hidden = true;
  $("results").hidden = true;
  $("results").replaceChildren();
}

function startAdd() {
  editButton = null;
  editingId = null;
  $("form").reset();
  $("preset").value = PRESETS[0].id;
  $("host").value = PRESETS[0].defaultHost;
  showOverrides();
  clearErrors();
  applyCopy();
  fillPresetHints();
  showEditor(true);
  syncPicker();
  $("preset-button").focus();
}

function startEdit(id, button) {
  const item = raw.find((entry) => entry.id === id);
  const preset = item && presetById(item.presetId);
  if (!item || !preset) return;
  editButton = button;
  editingId = id;
  clearErrors();
  $("preset").value = preset.id;
  $("name").value = item.label === preset.label ? "" : item.label || "";
  $("host").value = savedHost(item, preset);
  $("key").value = "";
  $("models").value = Array.isArray(item.modelIds) ? item.modelIds.join("\n") : "";
  showOverrides();
  applyCopy();
  fillPresetHints();
  syncPicker();
  showEditor(true);
  $("preset-button").focus();
}

function draftFromForm() {
  const item = editingId ? raw.find((entry) => entry.id === editingId) : null;
  return {
    presetId: $("preset").value,
    host: $("host").value,
    apiKey: $("key").value,
    keepSavedKey: Boolean(editingId && item?.apiKey && !$("key").value.trim()),
  };
}

function showFieldErrors(errors) {
  const strings = t();
  let first = null;
  if (errors.host) {
    showField("host", true);
    $("host-error").hidden = false;
    $("host-error").textContent = errors.host === "Enter the base URL." ? strings.hostError
      : errors.host === "The URL needs to start with http:// or https://." ? strings.hostScheme : errors.host;
    $("host").setAttribute("aria-invalid", "true");
    $("host").setAttribute("aria-describedby", "host-hint host-error");
    first = $("host");
  }
  if (errors.apiKey) {
    $("key-error").hidden = false;
    $("key-error").textContent = strings.keyError;
    $("key").setAttribute("aria-invalid", "true");
    $("key").setAttribute("aria-describedby", "key-hint key-error");
    first ??= $("key");
  }
  first?.focus();
}

function setStatus(message, kind) {
  $("test-panel").hidden = false;
  const status = $("status");
  status.hidden = false;
  status.className = `status ${kind || ""}`;
  status.textContent = message;
}

function currentRecord(apiKey) {
  const preset = selectedPreset();
  const label = $("name").value.trim() || preset.label;
  const host = hostForStorage(preset, $("host").value);
  const modelIds = parseModelIds($("models").value, preset);
  return {
    id: editingId || `byok-${crypto.randomUUID()}`,
    catalogRevision: crypto.randomUUID(),
    label,
    presetId: preset.id,
    apiKey,
    ...(host ? { hostOverride: host } : {}),
    ...(modelIds.length ? { modelIds } : {}),
  };
}

async function persist(next, savedId = null) {
  await chrome.storage.local.set({ [STORAGE_KEY]: next });
  raw = next;
  justSavedId = savedId;
  renderList();
}

async function removeConnection(id) {
  await persist(raw.filter((item) => item.id !== id));
  if (editingId === id) {
    editingId = null;
    showEditor(false);
  }
}

function resolvedKey() {
  const typed = $("key").value.trim();
  if (typed) return typed;
  if (!editingId) return "";
  return raw.find((item) => item.id === editingId)?.apiKey || "";
}

async function onTest() {
  const revision = edits.revision;
  clearErrors();
  const errors = validateDraft(draftFromForm());
  if (Object.keys(errors).length) {
    showFieldErrors(errors);
    return;
  }
  const preset = selectedPreset();
  const url = modelsUrl(preset, $("host").value);
  const key = resolvedKey();
  const headers = {};
  if (preset.discovery === "anthropic-models") {
    headers["anthropic-version"] = "2023-06-01";
    if (key) headers["x-api-key"] = key;
  } else if (key) {
    headers.Authorization = `Bearer ${key}`;
  }
  $("save").disabled = true;
  $("test").disabled = true;
  try {
    const response = await fetch(url, { headers });
    const bodyText = await response.text();
    if (revision !== edits.revision) return;
    let payload = {};
    try { payload = JSON.parse(bodyText); } catch { payload = {}; }
    // A preset that names its models lists those, whatever /models reports. A
    // rejected key or an outage still fails; any other answer shows the key got through.
    const rejected = response.status === 401 || response.status === 403 || response.status >= 500;
    const named = Boolean(preset.modelIds) && !rejected;
    if (!response.ok && !named) {
      const detail = String(payload?.error?.message || payload?.message || bodyText || response.status).replaceAll(key, "••••").slice(0, 240);
      setStatus(`${response.status}: ${detail}`, "bad");
      return;
    }
    if (named) payload = { data: preset.modelIds.map((id) => ({ id })) };
    const models = normalizeDiscoveredModels(payload, preset, $("name").value.trim() || preset.label, []);
    setStatus(models.length ? t().testOk : t().noModels, models.length ? "ok" : "bad");
    if (!models.length) showField("models", true);
    const results = $("results");
    results.hidden = models.length === 0;
    results.replaceChildren();
    for (const model of models) {
      const item = document.createElement("li");
      item.dataset.search = (model.label + " " + model.modelId).toLowerCase();
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = `${t().use} ${model.modelId}`;
      button.addEventListener("click", () => {
        showField("models", true);
        const ids = parseModelIds(`${$("models").value}\n${model.modelId}`, preset);
        $("models").value = ids.join("\n");
        $("models").focus();
      });
      item.append(button);
      results.append(item);
    }
    $("result-filter").hidden = results.scrollHeight <= results.clientHeight;
  } catch (error) {
    if (revision === edits.revision) setStatus(error instanceof Error ? error.message : String(error), "bad");
  } finally {
    if (revision === edits.revision) $("save").disabled = $("test").disabled = false;
  }
}

$("result-filter").addEventListener("input", event => {
  const words = event.target.value.trim().toLowerCase().split(/\s+/);
  const results = $("results");
  for (const item of results.children) {
    item.hidden = !words.every(word => item.dataset.search.includes(word));
  }
  results.scrollTop = 0;
  const matched = results.querySelector("li:not([hidden])");
  setStatus(matched ? t().testOk : t().noMatch, matched ? "ok" : "");
});
$("result-filter").addEventListener("keydown", event => {
  if (event.key !== "Enter" || event.isComposing) return;
  // Searching should never submit the entire provider form.
  event.preventDefault();
  const matches = $("results").querySelectorAll("li:not([hidden]) button");
  if (matches.length === 1) matches[0].click();
  else matches[0]?.focus();
});

const edits = draftEditor($("form"), {
  cancel: onCancel,
  clearFeedback: clearTestFeedback,
  read: () => [$("preset").value, $("name").value, $("host").value, !!$("key").value, $("models").value],
  valid(report) {
    const errors = validateDraft(draftFromForm());
    if (report) { clearErrors(); showFieldErrors(errors); }
    return !Object.keys(errors).length;
  },
  async save() {
    const record = currentRecord(resolvedKey());
    await persist([...raw.filter(item => item.id !== record.id), record], record.id);
    editingId = null;
    showEditor(false);
    $("saved-heading").tabIndex = -1;
    $("saved-heading").focus();
  },
});

function onCancel() {
  editingId = null;
  showEditor(false);
  clearErrors();
  (editButton?.isConnected ? editButton : $("add")).focus();
}

$("add").addEventListener("click", startAdd);
for (const id of ["name", "host", "models"]) {
  $("edit-" + id).onclick = () => {
    showField(id, true);
    $(id).focus();
  };
}
$("cancel").addEventListener("click", onCancel);
$("test").addEventListener("click", () => void onTest());
$("host").addEventListener("input", () => {
  edits.invalidateFeedback();
  if (!editingId) draftHosts.set($("preset").value, $("host").value);
});
$("preset").addEventListener("change", () => {
  edits.invalidateFeedback();
  const preset = selectedPreset();
  if (preset && !editingId) $("host").value = draftHosts.get(preset.id) ?? preset.defaultHost;
  clearErrors();
  showOverrides();
  fillPresetHints();
  syncPicker();
});
$("preset-button").addEventListener("click", () => {
  if (pickerOpen()) closePicker();
  else openPicker();
});
$("preset-button").addEventListener("keydown", (event) => {
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    if (!pickerOpen()) openPicker();
    const active = $("preset-menu").querySelector(".is-active");
    highlightPreset(event.key === "ArrowDown" ? active.nextElementSibling : active.previousElementSibling);
  } else if (event.key === "Escape" && pickerOpen()) {
    event.preventDefault();
    event.stopPropagation();
    closePicker();
  } else if (event.key === "Tab") {
    closePicker();
  } else if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    if (pickerOpen()) choosePreset($("preset-menu").querySelector(".is-active"));
    else openPicker();
  }
});
$("preset-menu").addEventListener("click", (event) => {
  const item = event.target.closest("[data-value]");
  if (item) choosePreset(item);
});
document.addEventListener("click", (event) => {
  if (!pickerOpen()) return;
  if ($("preset-picker").contains(event.target)) return;
  closePicker();
});
$("toggle-key").addEventListener("click", () => {
  $("key").type = $("key").type === "password" ? "text" : "password";
  applyCopy();
  $("key").focus();
});
$("models").addEventListener("keydown", (event) => {
  if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
    event.preventDefault();
    $("form").requestSubmit();
  }
});

await load();
const requestedProvider = new URLSearchParams(location.search).get("provider");
if (requestedProvider === "new") startAdd();
else if (requestedProvider) startEdit(requestedProvider);
