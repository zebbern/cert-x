var kiVendorSlugs={openrouter:"OpenRouter",openai:"OpenAI",anthropic:"Anthropic",google:"Google","meta-llama":"Meta",mistralai:"Mistral",deepseek:"DeepSeek",minimax:"MiniMax",moonshotai:"Moonshot",qwen:"Qwen","x-ai":"xAI","z-ai":"Z.ai",cohere:"Cohere",nvidia:"NVIDIA",microsoft:"Microsoft",amazon:"Amazon",perplexity:"Perplexity"};
var kiVendorTints=[[/anthropic|claude/i,"#d97757"],[/openai|codex|gpt/i,"#10a37f"],[/google|gemini|gemma/i,"#4285f4"],[/deepseek/i,"#4d6bfe"],[/minimax/i,"#e5484d"],[/mistral/i,"#fa520f"],[/meta|llama/i,"#0081fb"],[/qwen|alibaba/i,"#7c5cff"],[/moonshot|kimi/i,"#0ea5e9"],[/groq/i,"#f55036"],[/x-?ai|grok/i,"#a1a1aa"],[/local|ollama|lm studio/i,"#16a34a"]];
var kiPalette=["#f472b6","#a78bfa","#38bdf8","#34d399","#fbbf24","#fb7185"];
var kiCopy={
en:{chatOnly:"Chat only",search:"Search models…",back:"Back to providers",none:q=>"No models match “"+q+"”",models:n=>n+(n===1?" model":" models"),via:"via",context:"Context window",id:"Model ID",unknown:"Not reported by provider",tokens:"tokens"},
"zh-CN":{chatOnly:"仅聊天",search:"搜索模型…",back:"返回提供方",none:q=>"没有匹配“"+q+"”的模型",models:n=>n+" 个模型",via:"通过",context:"上下文窗口",id:"模型 ID",unknown:"提供方未提供",tokens:"tokens"}};
function kiTint(v){for(let[r,c]of kiVendorTints)if(r.test(v))return c;let h=0;for(let i=0;i<v.length;i++)h=h*31+v.charCodeAt(i)|0;return kiPalette[Math.abs(h)%kiPalette.length]}
function kiSplit(m,title,conn){let t=(title||m.modelId||"").trim(),x=/^([^:\u00b7]{1,32}?)\s*[:\u00b7]\s+(.+)$/.exec(t);if(x)return{vendor:x[1].trim(),name:x[2].trim()};let id=m.modelId||"";if(id.includes("/")){let s=id.split("/")[0];return{vendor:kiVendorSlugs[s.toLowerCase()]||s.charAt(0).toUpperCase()+s.slice(1),name:t===id?id.slice(s.length+1):t}}return{vendor:conn||"Other",name:t}}
function kiTokens(n){return n>=1e6?+(n/1e6).toFixed(n%1e6?1:0)+"M":n>=1e3?Math.round(n/1e3)+"K":String(n)}
var kiAddCopy={en:{plus:"Add files, tabs and more",add:"Add",clip:"PDF, DOCX, text",at:"Point the agent at another open tab",noTabs:"No other tabs are open"},"zh-CN":{plus:"添加文件、标签页等",add:"添加",clip:"PDF、DOCX、文本",at:"让智能体参考另一个已打开的标签页",noTabs:"没有其他打开的标签页"}};
function kiAddItems({query,P,lang,tabs,full,canKeep,canRead,model}) {
  const L=kiAddCopy[lang]||kiAddCopy.en, q=query.toLowerCase(), zh=lang==="zh-CN";
  const media = ["image", "audio", "video"].filter(type =>
    type === "image" ? supportsInput(model?.capabilities,type) !== false :
      model?.route === "chat-completions" && supportsInput(model.capabilities,type));
  const types = [L.clip, ...media.map(type => P("model." + type))].join(zh ? "、" : ", ");
  const items=[
    {kind:"action",action:"ki_clip",ki:"clip",label:P("composer.addFile"),description:types,disabled:full},
    {kind:"action",action:"ki_at",ki:"at",label:P("composer.addTabMention"),description:L.at,disabled:tabs===0,hint:tabs===0?L.noTabs:void 0},
  ];
  if(canKeep)items.push({kind:"action",action:"ki_keep",ki:"keep",label:zh?"保留草稿":"Keep draft",
    description:zh?"在本机保存文本和文件名":"Save text and filenames on this device"});
  items.push({kind:"action", action:"ki_prompts", ki:"prompts", label:zh?"我的提示词":"Saved prompts",
    description:zh?"插入、修改或定时运行":"Insert, edit or schedule writing"});
  if (globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition)
    items.push({kind:"action", action:"ki_dictate", ki:"dictate", label:zh?"听写":"Dictate",
      description:zh?"转写到草稿，发送前可检查":"Transcribe speech into your draft"});
  if (canRead) items.push({kind:"action", action:"ki_wide", ki:"wide", label:zh?"在新标签页中阅读":"Open chat in a tab",
    description:zh?"查看完整对话":"Read this conversation at full width"});
  return items.filter(e=>!q||e.label.toLowerCase().includes(q));
}
function kiCmdGroup(e){return e?e.ki?"add":e.kind==="action"?"action":"skill":null}
function kiCmdHead(e,prev,P,lang){let g=kiCmdGroup(e);if(g===kiCmdGroup(prev))return null;return(0,A.jsx)("div",{className:g==="action"?"wb-command-label wb-command-label-actions":"wb-command-label",children:g==="add"?(kiAddCopy[lang]||kiAddCopy.en).add:P(g==="action"?"command.actions":"command.skills")})}
function kiSvg(d,size,extra){return(0,A.jsx)("svg",{width:size,height:size,viewBox:"0 0 14 14",fill:"none","aria-hidden":!0,className:extra,children:(0,A.jsx)("path",{d,stroke:"currentColor",strokeWidth:1.75,strokeLinecap:"round",strokeLinejoin:"round"})})}
var kiRecCheck=null;
function kiGlass(){return(0,A.jsxs)("svg",{width:12,height:12,viewBox:"0 0 14 14",fill:"none","aria-hidden":!0,className:"ki-mm-glass",children:[(0,A.jsx)("circle",{cx:6.2,cy:6.2,r:4.2,stroke:"currentColor",strokeWidth:1.4}),(0,A.jsx)("path",{d:"M9.4 9.4 12.5 12.5",stroke:"currentColor",strokeWidth:1.4,strokeLinecap:"round"})]})}
function kiVendorIcon(v){return kiVendorIcons[String(v||"").toLowerCase().replace(/[^a-z0-9]+/g,"")]||null}
function KiGlyph({vendor,size}){let ic=kiVendorIcon(vendor),[bad,setBad]=(0,_.useState)(!1);if(ic&&!bad){let url=chrome.runtime.getURL("icon/vendors/"+ic.f);return(0,A.jsx)("span",{className:"ki-glyph ki-glyph-logo","aria-hidden":!0,style:{width:size,height:size},children:ic.mono?(0,A.jsx)("span",{className:"ki-logo-mask",style:{WebkitMaskImage:`url("${url}")`,maskImage:`url("${url}")`}}):(0,A.jsx)("img",{className:ic.img?"ki-logo-img is-avatar":"ki-logo-img",src:url,alt:"",draggable:!1,onError:()=>setBad(!0)})})}return(0,A.jsx)("span",{className:"ki-glyph","aria-hidden":!0,style:{"--ki-tint":kiTint(vendor||""),width:size,height:size,fontSize:Math.round(size*.62)},children:(vendor||"?").charAt(0).toUpperCase()})}
function KiEffortBars({level}){return(0,A.jsx)("svg",{width:12,height:12,viewBox:"0 0 14 14",fill:"none","aria-hidden":!0,children:[[1.5,8,4.5],[5.75,5,7.5],[10,2,10.5]].map(([x,y,h],i)=>(0,A.jsx)("rect",{x,y,width:2.5,height:h,rx:1,fill:"currentColor",opacity:i<level?1:.3},i))})}
function kiUseMenuPosition(ref, direction = "up", align = "right") {
  React.useLayoutEffect(() => {
    const menu = ref.current;
    if (!menu) return;
    function fit() {
      const width = menu.getBoundingClientRect().width;
      if (!width) return;
      // Position from the unshifted anchor. Measuring a previously rounded
      // shift at fractional zoom can oscillate between two pixel positions.
      const anchor = menu.parentElement.getBoundingClientRect();
      const scale = menu.offsetWidth / width;
      const gutter = 8;
      if (align === "left") {
        menu.style.right = "auto";
        menu.style.left = (Math.max(gutter, Math.min(anchor.left, innerWidth - gutter - width)) - anchor.left) * scale + "px";
      } else menu.style.right = (anchor.right - Math.max(width + gutter, Math.min(anchor.right, innerWidth - gutter))) * scale + "px";
      const room = direction === "down" ? innerHeight - anchor.bottom : anchor.top;
      menu.style.setProperty("--ki-menu-room", Math.floor((room - gutter) * scale - gutter) + "px");
    }
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  });
}

function modelExpiry(model, lang) {
  const date = model?.capabilities?.expires;
  if (!date) return;
  const key = date < new Date().toISOString().slice(0,10) ? "model.retired" : "model.retires";
  return translateMessage(lang, key, {date:new Date(date).toLocaleDateString(lang,{dateStyle:"medium",timeZone:"UTC"})});
}

function KiModelCard({r, L, lang, effort, onEffort}) {
  const name = React.useId();
  const fact = (label, value, style = "") => jsxs("div", {children:[
    jsx("div", {className:"ki-fact-k", children:label}),
    jsx("div", {className:"ki-fact-v" + style, children:value}),
  ]});
  const limit = r.m.maxContextTokens;
  const {inputs, maxOutputTokens, aliasTarget} = r.m.capabilities ?? {};
  const expiry = modelExpiry(r.m, lang);
  const label = key => translateMessage(lang, "model." + key);
  const media = inputs?.filter(type => type !== "text").map(label);
  const methods = [r.m.capabilities?.tools === false && L.chatOnly, ...(media ?? [])].filter(Boolean);
  if (inputs && !media.length) methods.push(label("text"));
  return jsxs("div", {className:"ki-pop ki-mm-card", children:[
    jsx("div", {className:"ki-card-name", children:r.name}),
    jsxs("div", {className:"ki-card-vendor", children:[
      jsx(KiGlyph, {vendor:r.vendor, size:14}),
      jsx("span", {children:r.vendor}),
      r.conn && r.conn !== r.vendor && jsx("span", {className:"ki-card-via", children:"· " + L.via + " " + r.conn}),
    ]}),
    expiry && jsx("div", {className:"ki-expiry-label", children:expiry}),
    effort && jsxs("fieldset", {className:"ki-card-config", children:[
      jsx("legend", {className:"ki-fact-k", children:effort.title}),
      jsx("div", {className:"ki-effort-levels", children:effort.options.map(level =>
        jsxs("label", {children:[
          jsx("input", {type:"radio", name, value:level, checked:effort.current === level,
            onChange:() => onEffort(r.m, level)}),
          jsx("span", {children:effort.label(level)}),
        ]}, level)
      )}),
    ]}),
    jsxs("div", {className:"ki-card-facts", children:[
      fact(L.context, limit ? kiTokens(limit) + " " + L.tokens : L.unknown, limit ? "" : " is-muted"),
      maxOutputTokens && fact(label("output"), kiTokens(maxOutputTokens) + " " + L.tokens),
      methods.length > 0 && fact(label("supports"), methods.join(" · ")),
      aliasTarget && fact(label("target"), aliasTarget, " is-mono"),
      fact(L.id, r.m.modelId, " is-mono"),
    ]}),
  ]});
}

function kiPickerKey(model) {
  return model ? JSON.stringify([model.connectionId, model.modelId]) : null;
}

function kiPickerCatalog(models, connections, titleOf) {
  const groups = new Map(), names = new Map();
  const rows = models.map(model => {
    const conn = connections.find(item => item.id === model.connectionId)?.label || model.connectionId;
    const { vendor, name } = kiSplit(model, titleOf(model), conn);
    const row = { m: model, key: kiPickerKey(model), conn, vendor, name };
    if (!groups.has(vendor)) groups.set(vendor, []);
    groups.get(vendor).push(row);
    names.set(name, (names.get(name) || 0) + 1);
    return row;
  });
  const search = query => {
    const words = query.toLowerCase().trim().split(/\s+/);
    return rows.filter(row => {
      const text = [row.name, row.vendor, row.conn, row.m.modelId].join(" ").toLowerCase();
      return words.every(word => text.includes(word));
    });
  };
  // Preserve the existing compact layout for up to eight entries or one vendor.
  return { rows, groups, names, search, flat: rows.length <= 8 || groups.size <= 1 };
}

function kiPickerView(catalog, key, query, showGroups, selected) {
  // The catalog may mount before the chat preference resolves. Only fill an
  // initially empty focus, never replace a vanished choice or a search miss.
  if (!query && key == null) key = selected;
  const { rows, groups, flat } = catalog;
  const focus = rows.find(row => row.key === key);
  const providers = !query && !flat && (showGroups || !focus);
  const vendor = !query && !flat && !providers ? focus.vendor : null;
  // Group headings are never choices. Keep the underlying model identity even
  // if a refresh moves it between the flat and grouped views.
  const options = query ? catalog.search(query) : providers
    ? Array.from(groups.values(), items => items.find(row => row.key === key) || items.find(row => row.key === selected) || items[0])
    : vendor ? groups.get(vendor) : Array.from(groups.values()).flat();
  const index = options.findIndex(row => row.key === key);
  return { providers, vendor, options, index };
}

function KiModelMenu({ models, connections, selected, onSelect, onClose, titleOf, lang, footer, effortFor, onEffort }) {
  const L = kiCopy[lang] || kiCopy.en, zh = lang === "zh-CN";
  const catalog = kiPickerCatalog(models, connections, titleOf), saved = kiPickerKey(selected);
  const [highlighted, setHighlighted] = (0, _.useState)(saved);
  const [showGroups, setShowGroups] = (0, _.useState)(!catalog.flat);
  const [q, setQ] = (0, _.useState)(""), [match, setMatch] = (0, _.useState)(null);
  const [hover, setHover] = (0, _.useState)(null);
  const previewTimer = React.useRef();
  const cancelPreview = () => clearTimeout(previewTimer.current);
  React.useEffect(() => cancelPreview, []);
  function clearPreview() {
    cancelPreview();
    setHover(null);
  }
  function preview(row) {
    cancelPreview();
    // In a narrow panel the card sits above the list. Wait for a brief
    // pointer pause so crossing another row doesn't swap the controls.
    if (hover !== row.key) previewTimer.current = setTimeout(() => setHover(row.key), 120);
  }
  const input = (0, _.useRef)(null), list = (0, _.useRef)(null), box = (0, _.useRef)(null);
  const id = (0, _.useId)();
  kiUseMenuPosition(box);
  const query = q.trim().toLowerCase(), key = query ? match : highlighted;
  const { providers, vendor, options, index } = kiPickerView(catalog, key, query, showGroups, saved);
  const active = options[index], count = options.length;
  const card = !providers && (options.find(row => row.key === hover) || active);
  const optionId = row => id + "-" + encodeURIComponent(row.key);
  const isSelected = row => providers ? catalog.groups.get(row.vendor).some(r => r.key === saved) : row.key === saved;
  const providerLabel = row => row.conn && row.conn !== row.vendor ? row.vendor + " · " + row.conn : row.vendor;
  const label = row => providers ? row.vendor + ", " + L.models(catalog.groups.get(row.vendor).length) :
    [row.name, providerLabel(row), row.m.capabilities?.tools === false && L.chatOnly].filter(Boolean).join(", ");
  const position = zh ? "第 " + (index + 1) + " 项，共 " + count + " 项" : (index + 1) + " of " + count;
  const status = active ? [label(active), position, isSelected(active) ? (zh ? "已选中" : "selected") : (zh ? "已聚焦" : "focused")].join(", ")
    : L.models(count);
  const lost = !active && key && count > 0;

  function changeSearch(value) {
    const text = value.trim().toLowerCase();
    setQ(value);
    clearPreview();
    if (!text) { setMatch(null); input.current?.focus(); return; }
    const matches = catalog.search(text);
    setMatch((matches.find(row => row.key === key) || matches[0])?.key ?? null);
  }
  function open(row, keyboard) {
    if (!row) return;
    if (providers) { setHighlighted(row.key); setShowGroups(false); return; }
    if (keyboard) box.current?.parentElement.querySelector(".wb-mode-toggle")?.focus();
    if (keyboard && row.key === saved) return onClose();
    onSelect(row.m);
  }
  function onKey(event) {
    if (event.nativeEvent?.isComposing) return;
    const k = event.key;
    clearPreview();
    if (k === "ArrowDown" || k === "ArrowUp") {
      event.preventDefault();
      if (!count) return;
      const next = k === "ArrowDown" ? (index + 1) % count : (index <= 0 ? count : index) - 1;
      (query ? setMatch : setHighlighted)(options[next].key);
    } else if (k === "Enter" || (k === "ArrowRight" && !q && providers)) {
      event.preventDefault();
      open(active, true);
    } else if (k === "Escape" && (q || vendor)) {
      event.preventDefault(); event.stopPropagation();
      if (q) changeSearch("");
      else setShowGroups(true);
    } else if ((k === "ArrowLeft" || k === "Backspace") && !q && vendor) {
      event.preventDefault();
      setShowGroups(true);
    }
  }
  (0, _.useEffect)(() => { input.current?.focus(); }, [showGroups]);
  (0, _.useEffect)(() => { list.current?.querySelector(".is-hi")?.scrollIntoView({ block: "nearest" }); }, [index, key, providers, query]);

  function renderRow(row, at) {
    const checked = isSelected(row), selectedGroup = catalog.groups.get(row.vendor);
    const props = {
      type: "button", id: optionId(row), title: providers ? row.vendor : row.name,
      "aria-label": label(row), "aria-setsize": count, "aria-posinset": at + 1,
      className: "ki-mm-row" + (at === index ? " is-hi" : ""),
      onMouseMove: () => preview(row), onMouseLeave: cancelPreview,
      onClick: () => open(row, false),
    };
    const icon = (0, A.jsx)(KiGlyph, { vendor: row.vendor, size: 18 });
    if (providers) return (0, A.jsxs)("button", { ...props, role: "menuitem", children: [
      icon, (0, A.jsx)("span", { className: "ki-mm-name", children: row.vendor }),
      checked && (0, A.jsx)("span", { className: "ki-mm-dot", "aria-hidden": true }),
      (0, A.jsx)("span", { className: "ki-mm-count", children: L.models(selectedGroup.length) }),
      kiSvg("M5.5 3 9.5 7l-4 4", 9, "ki-mm-chev"),
    ] }, row.vendor);
    return (0, A.jsxs)("button", { ...props, role: "menuitemradio", "aria-checked": checked, children: [
      icon, (0, A.jsxs)("span", { className: "ki-mm-copy", children: [
        (0, A.jsx)("span", { className: "ki-mm-name", children: row.name }),
        (!!query || catalog.names.get(row.name) > 1) && (0, A.jsx)("span", { className: "ki-mm-sub", children: providerLabel(row) }),
      ] }),
      row.m.capabilities?.tools === false && jsx("span", {className:"ki-mm-count", children:L.chatOnly}),
      checked && kiSvg("M2.5 7.5 5.5 10.5 11.5 3.5", 12, "ki-mm-check"),
    ] }, row.key);
  }
  const children = [];
  for (const [at, row] of options.entries()) {
    if (!query && catalog.flat && catalog.groups.size > 1 && options[at - 1]?.vendor !== row.vendor) {
      children.push((0, A.jsx)("div", { className: "ki-mm-label", "aria-hidden": true, children: row.vendor }, "label:" + row.vendor));
    }
    children.push(renderRow(row, at));
  }
  return (0, A.jsxs)("div", { ref: box, className: "ki-mm", onMouseLeave: clearPreview,
    onKeyDown: event => {
      if (event.key === "Escape" && !event.defaultPrevented) box.current?.parentElement.querySelector(".wb-mode-toggle")?.focus();
    }, children: [
      card && jsx(KiModelCard, { r: card, L, lang, effort: effortFor(card.m), onEffort }, card.key),
      (0, A.jsxs)("div", { className: "ki-pop ki-mm-menu", children: [
        (0, A.jsxs)("div", { className: "ki-mm-head", children: [
          vendor && (0, A.jsx)("button", { type: "button", className: "ki-mm-back", "aria-label": L.back, title: L.back,
            onClick: () => setShowGroups(true), children: kiSvg("M8.5 3 4.5 7l4 4",10) }),
          (0, A.jsx)("input", { ref: input, role: "searchbox", className: "ki-mm-search", value: q, placeholder: vendor || L.search,
            "aria-label": L.search, "aria-controls": id, "aria-activedescendant": active && optionId(active), spellCheck: false,
            autoComplete: "off", onChange: event => changeSearch(event.target.value), onKeyDown: onKey }),
          q ? (0, A.jsx)("button", { type: "button", className: "ki-mm-back", "aria-label": zh ? "清除搜索" : "Clear search",
            onClick: () => changeSearch(""), children: kiSvg("M3 3l8 8M11 3l-8 8", 12) }) : kiGlass(),
        ] }),
        (0, A.jsx)("span", { className: lost ? "ki-mm-empty" : "ki-sr-only", role: "status",
          children: lost ? (zh ? "选项已更改，请重新选择。" : "Options changed. Choose a model.") : status }),
        (0, A.jsx)("div", { ref: list, id, role: "menu", "aria-label": vendor || L.search, className: "ki-mm-list", children }),
        !count && (0, A.jsx)("div", { className: "ki-mm-empty", children: L.none(q.trim()) }),
        footer && (0, A.jsx)("div", { className: "ki-mm-foot", role: "menu", children: footer }),
      ] }),
    ] });
}

// A single-choice list in the model menu's shell: search, rows with a check
// mark and an optional footer. The anchor's first child is the trigger. The
// menu opens up or down and pins to the trigger's right edge, or its left.
function KiChoiceMenu({ options, value, onSelect, onClose, noun, lang, footer, direction = "up", align = "right" }) {
  const zh = lang === "zh-CN", search = (zh ? "搜索" : "Search ") + noun + "…";
  const [q, setQ] = (0, _.useState)(""), [hi, setHi] = (0, _.useState)(value);
  const input = (0, _.useRef)(null), list = (0, _.useRef)(null), box = (0, _.useRef)(null);
  const id = (0, _.useId)();
  kiUseMenuPosition(box, direction, align);
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const rows = words.length ? options.filter(row => {
    const text = [row.name, row.sub].filter(Boolean).join(" ").toLowerCase();
    return words.every(word => text.includes(word));
  }) : options;
  // A search or a removed choice leaves the highlight off the list. Fall back
  // to the first row so Enter and the arrows always have a target.
  const at = Math.max(0, rows.findIndex(row => row.key === hi)), active = rows[at];
  const optionId = row => id + "-" + encodeURIComponent(row.key);
  const name = row => [row.name, row.sub].filter(Boolean).join(", ");
  const status = active && [name(active), zh ? "第 " + (at + 1) + " 项，共 " + rows.length + " 项" : (at + 1) + " of " + rows.length,
    active.key === value ? (zh ? "已选中" : "selected") : (zh ? "已聚焦" : "focused")].join(", ");
  function changeSearch(text) {
    setQ(text);
    if (!text.trim()) input.current?.focus();
  }
  function pick(key) {
    box.current?.parentElement.firstElementChild?.focus();
    onClose();
    if (key !== value) onSelect(key);
  }
  function onKey(event) {
    if (event.nativeEvent?.isComposing) return;
    const k = event.key;
    if (k === "ArrowDown" || k === "ArrowUp") {
      event.preventDefault();
      if (rows.length) setHi(rows[k === "ArrowDown" ? (at + 1) % rows.length : (at <= 0 ? rows.length : at) - 1].key);
    } else if (k === "Enter") {
      event.preventDefault();
      if (active) pick(active.key);
    } else if (k === "Escape" && q) {
      event.preventDefault(); event.stopPropagation();
      changeSearch("");
    }
  }
  (0, _.useEffect)(() => { input.current?.focus(); }, []);
  (0, _.useEffect)(() => { list.current?.querySelector(".is-hi")?.scrollIntoView({ block: "nearest" }); }, [at, q]);
  return (0, A.jsxs)("div", { ref: box, className: direction === "down" ? "ki-mm is-down" : "ki-mm",
    // Escape reaches the menu's owner, which closes it. Leave focus on the trigger.
    onKeyDown: event => { if (event.key === "Escape" && !event.defaultPrevented) box.current?.parentElement.firstElementChild?.focus(); },
    children: [
      (0, A.jsxs)("div", { className: "ki-pop ki-mm-menu", children: [
        (0, A.jsxs)("div", { className: "ki-mm-head", children: [
          (0, A.jsx)("input", { ref: input, role: "searchbox", className: "ki-mm-search", value: q, placeholder: search,
            "aria-label": search, "aria-controls": id, "aria-activedescendant": active ? optionId(active) : undefined, spellCheck: false,
            autoComplete: "off", onChange: event => changeSearch(event.target.value), onKeyDown: onKey }),
          q ? (0, A.jsx)("button", { type: "button", className: "ki-mm-back", "aria-label": zh ? "清除搜索" : "Clear search",
            onClick: () => changeSearch(""), children: kiSvg("M3 3l8 8M11 3l-8 8", 12) }) : kiGlass(),
        ] }),
        (0, A.jsx)("span", { className: "ki-sr-only", role: "status", children: status }),
        (0, A.jsx)("div", { ref: list, id, role: "menu", "aria-label": search, className: "ki-mm-list", children: rows.map((row, index) => (0, A.jsxs)("button", {
          type: "button", id: optionId(row), role: "menuitemradio", "aria-checked": row.key === value,
          "aria-setsize": rows.length, "aria-posinset": index + 1, title: name(row),
          className: "ki-mm-row" + (index === at ? " is-hi" : ""), onClick: () => pick(row.key),
          children: [
            (0, A.jsxs)("span", { className: "ki-mm-copy", children: [
              (0, A.jsx)("span", { className: "ki-mm-name", children: row.name }),
              row.sub && (0, A.jsx)("span", { className: "ki-mm-sub", children: row.sub }),
            ] }),
            row.key === value && kiSvg("M2.5 7.5 5.5 10.5 11.5 3.5", 12, "ki-mm-check"),
          ],
        }, row.key)) }),
        !rows.length && (0, A.jsx)("div", { className: "ki-mm-empty", children: zh ? "没有匹配“" + q.trim() + "”的" + noun : "No " + noun + " match “" + q.trim() + "”" }),
        footer && (0, A.jsx)("div", { className: "ki-mm-foot", role: "menu", children: footer }),
      ] }),
    ] });
}

function kiStepText(n,lang){return lang==="zh-CN"?n+" 步":n+(n===1?" step":" steps")}
function KiEffortPill({effort, onPick}) {
  const {options, current, label, defaultLabel, title} = effort;
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef(null), button = React.useRef(null), menu = React.useRef(null);
  kiUseMenuPosition(menu);
  const caption = title + " · " + label(current) +
    (current === "auto" && defaultLabel ? " (" + defaultLabel + ")" : "");

  React.useLayoutEffect(() => {
    if (!open) return;
    menu.current.querySelector('[aria-checked="true"]')?.focus({preventScroll:true});
    const dismiss = event => {
      if (!ref.current?.contains(event.target)) setOpen(false);
    };
    window.addEventListener("pointerdown", dismiss);
    window.addEventListener("focusin", dismiss);
    return () => {
      window.removeEventListener("pointerdown", dismiss);
      window.removeEventListener("focusin", dismiss);
    };
  }, [open]);

  function close() {
    setOpen(false);
    button.current?.focus();
  }
  function navigate(event) {
    const rows = Array.from(menu.current.querySelectorAll("button"));
    const index = rows.indexOf(event.target);
    const {key} = event;
    if (key === "Escape") close();
    else if (key === "ArrowDown") rows[(index + 1) % rows.length].focus();
    else if (key === "ArrowUp") rows[(index + rows.length - 1) % rows.length].focus();
    else if (key === "Home") rows[0].focus();
    else if (key === "End") rows.at(-1).focus();
    else return;
    event.preventDefault();
    event.stopPropagation();
  }
  const bars = current === "off" ? 0 : current === "auto" ? 2 :
    Math.ceil(3 * options.indexOf(current) / (options.length - 1));
  return jsxs("div", {ref, className:"wb-pop-anchor ki-effort", children:[
    jsxs("button", {ref:button, type:"button", className:"wb-mode-toggle ki-effort-toggle",
      "aria-haspopup":"menu", "aria-expanded":open, title:caption, "aria-label":caption,
      onClick:() => setOpen(value => !value), children:[
        jsx(KiEffortBars, {level:bars}),
        jsx("span", {className:"ki-effort-label", children:label(current)}),
        kiSvg("M3 5.5 7 9.5l4-4",9),
      ]}),
    open && jsxs("div", {ref:menu, role:"menu", "aria-label":title, className:"ki-pop ki-effort-menu",
      onKeyDown:navigate, children:[
        jsx("div", {className:"ki-mm-label", children:title}),
        options.map(level => {
          const checked = level === current;
          return jsxs("button", {type:"button", role:"menuitemradio", "aria-checked":checked,
            tabIndex:checked ? 0 : -1, className:"ki-mm-row",
            onClick:() => { onPick(level); close(); }, children:[
              jsx("span", {className:"ki-mm-name", children:label(level)}),
              level === "auto" && defaultLabel && jsx("span", {className:"ki-mm-count", children:defaultLabel}),
              checked && kiSvg("M2.5 7.5 5.5 10.5 11.5 3.5",12,"ki-mm-check"),
            ]}, level);
        }),
      ]}),
  ]});
}
