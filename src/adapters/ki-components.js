var kiVendorSlugs={openai:"OpenAI",anthropic:"Anthropic",google:"Google","meta-llama":"Meta",mistralai:"Mistral",deepseek:"DeepSeek",minimax:"MiniMax",moonshotai:"Moonshot",qwen:"Qwen","x-ai":"xAI","z-ai":"Z.ai",cohere:"Cohere",nvidia:"NVIDIA",microsoft:"Microsoft",amazon:"Amazon",perplexity:"Perplexity"};
var kiVendorTints=[[/anthropic|claude/i,"#d97757"],[/openai|codex|gpt/i,"#10a37f"],[/google|gemini|gemma/i,"#4285f4"],[/deepseek/i,"#4d6bfe"],[/minimax/i,"#e5484d"],[/mistral/i,"#fa520f"],[/meta|llama/i,"#0081fb"],[/qwen|alibaba/i,"#7c5cff"],[/moonshot|kimi/i,"#0ea5e9"],[/groq/i,"#f55036"],[/x-?ai|grok/i,"#a1a1aa"],[/local|ollama|lm studio/i,"#16a34a"]];
var kiPalette=["#f472b6","#a78bfa","#38bdf8","#34d399","#fbbf24","#fb7185"];
var kiCopy={
en:{search:"Search models…",back:"Back to providers",none:q=>"No models match “"+q+"”",models:n=>n+(n===1?" model":" models"),via:"via",context:"Context window",id:"Model ID",unknown:"Not reported by provider",tokens:"tokens",effort:"Reasoning effort",faster:"Faster",smarter:"Smarter"},
"zh-CN":{search:"搜索模型…",back:"返回提供方",none:q=>"没有匹配“"+q+"”的模型",models:n=>n+" 个模型",via:"通过",context:"上下文窗口",id:"模型 ID",unknown:"提供方未提供",tokens:"tokens",effort:"推理强度",faster:"更快",smarter:"更聪明"}};
function kiTint(v){for(let[r,c]of kiVendorTints)if(r.test(v))return c;let h=0;for(let i=0;i<v.length;i++)h=h*31+v.charCodeAt(i)|0;return kiPalette[Math.abs(h)%kiPalette.length]}
function kiSplit(m,title,conn){let t=(title||m.modelId||"").trim(),x=/^([^:\u00b7]{1,32}?)\s*[:\u00b7]\s+(.+)$/.exec(t);if(x)return{vendor:x[1].trim(),name:x[2].trim()};let id=m.modelId||"";if(id.includes("/")){let s=id.split("/")[0];return{vendor:kiVendorSlugs[s.toLowerCase()]||s.charAt(0).toUpperCase()+s.slice(1),name:t===id?id.slice(s.length+1):t}}return{vendor:conn||"Other",name:t}}
function kiTokens(n){return n>=1e6?+(n/1e6).toFixed(n%1e6?1:0)+"M":n>=1e3?Math.round(n/1e3)+"K":String(n)}
var kiAddCopy={en:{plus:"Add files, tabs and more",add:"Add",clip:"Images, PDFs or text files",at:"Point the agent at another open tab",noTabs:"No other tabs are open"},"zh-CN":{plus:"添加文件、标签页等",add:"添加",clip:"图片、PDF 或文本文件",at:"让智能体参考另一个已打开的标签页",noTabs:"没有其他打开的标签页"}};
function kiAddItems({query,P,lang,tabs,full,canKeep,canRead}) {
  const L=kiAddCopy[lang]||kiAddCopy.en, q=query.toLowerCase(), zh=lang==="zh-CN";
  const items=[
    {kind:"action",action:"ki_clip",ki:"clip",label:P("composer.addFile"),description:L.clip,disabled:full},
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
function kiVendorIcon(v){return kiVendorIcons[String(v||"").toLowerCase().replace(/[^a-z0-9]+/g,"")]||null}
function KiGlyph({vendor,size}){let ic=kiVendorIcon(vendor),[bad,setBad]=(0,_.useState)(!1);if(ic&&!bad){let url=chrome.runtime.getURL("icon/vendors/"+ic.f);return(0,A.jsx)("span",{className:"ki-glyph ki-glyph-logo","aria-hidden":!0,style:{width:size,height:size},children:ic.mono?(0,A.jsx)("span",{className:"ki-logo-mask",style:{WebkitMaskImage:`url("${url}")`,maskImage:`url("${url}")`}}):(0,A.jsx)("img",{className:ic.img?"ki-logo-img is-avatar":"ki-logo-img",src:url,alt:"",draggable:!1,onError:()=>setBad(!0)})})}return(0,A.jsx)("span",{className:"ki-glyph","aria-hidden":!0,style:{"--ki-tint":kiTint(vendor||""),width:size,height:size,fontSize:Math.round(size*.62)},children:(vendor||"?").charAt(0).toUpperCase()})}
function KiEffortBars({level}){return(0,A.jsx)("svg",{width:12,height:12,viewBox:"0 0 14 14",fill:"none","aria-hidden":!0,children:[[1.5,8,4.5],[5.75,5,7.5],[10,2,10.5]].map(([x,y,h],i)=>(0,A.jsx)("rect",{x,y,width:2.5,height:h,rx:1,fill:"currentColor",opacity:i<level?1:.3},i))})}
function kiUseEdgeShift(ref) {
  const [shift, setShift] = (0, _.useState)(0);
  (0, _.useLayoutEffect)(() => {
    const el = ref.current;
    if (!el) return;
    function fit() {
      const box = el.getBoundingClientRect();
      if (!box.width) return;
      // Menus anchor above the composer. Keep the same 8px gutter on all edges,
      // converting the visible viewport back to the user's zoomed CSS pixels.
      const scale = el.offsetWidth / box.width;
      const left = box.left - shift / scale, right = left + box.width;
      const correction = Math.min(Math.max(0, 8 - left), innerWidth - 8 - right);
      el.style.setProperty("--ki-menu-room", Math.floor((box.bottom - 8) * scale) + "px");
      setShift(Math.round(correction * scale));
    }
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  });
  return shift;
}
function kiEffortLevel(options,current){let n=options.length,i=Math.max(0,options.findIndex(o=>o.effort===current));return n<2?3:1+Math.round(i/(n-1)*2)}

function KiModelCard({r,L,effort,onEffort}){
let idx=effort?Math.max(0,effort.options.findIndex(o=>o.effort===effort.current)):0,max=effort?effort.options.length-1:0,pct=max?idx/max*100:100;
return(0,A.jsxs)("div",{className:"ki-pop ki-mm-card",children:[
(0,A.jsx)("div",{className:"ki-card-name",children:r.name}),
(0,A.jsxs)("div",{className:"ki-card-vendor",children:[(0,A.jsx)(KiGlyph,{vendor:r.vendor,size:14}),(0,A.jsx)("span",{children:r.vendor}),r.conn&&r.conn!==r.vendor&&(0,A.jsx)("span",{className:"ki-card-via",children:"· "+L.via+" "+r.conn})]}),
(0,A.jsxs)("div",{className:"ki-card-facts",children:[
(0,A.jsxs)("div",{children:[(0,A.jsx)("div",{className:"ki-fact-k",children:L.context}),(0,A.jsx)("div",{className:r.m.maxContextTokens?"ki-fact-v":"ki-fact-v is-muted",children:r.m.maxContextTokens?kiTokens(r.m.maxContextTokens)+" "+L.tokens:L.unknown})]}),
(0,A.jsxs)("div",{children:[(0,A.jsx)("div",{className:"ki-fact-k",children:L.id}),(0,A.jsx)("div",{className:"ki-fact-v is-mono",children:r.m.modelId})]})]}),
effort&&(0,A.jsxs)("div",{className:"ki-card-config",children:[
(0,A.jsx)("div",{className:"ki-fact-k",children:L.effort}),
(0,A.jsxs)("div",{className:"ki-range-ends",children:[(0,A.jsx)("span",{children:L.faster}),(0,A.jsx)("span",{children:L.smarter})]}),
(0,A.jsx)("input",{type:"range",min:0,max,step:1,value:idx,className:"ki-range","aria-label":L.effort,style:{"--ki-pct":pct+"%"},onChange:e=>{let o=effort.options[+e.target.value];o&&onEffort(r.m,o)}}),
(0,A.jsx)("div",{className:"ki-range-val",children:effort.label(effort.options[idx])})]})]})}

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
  const [browse, setBrowse] = (0, _.useState)(saved);
  const [showGroups, setShowGroups] = (0, _.useState)(!catalog.flat);
  const [q, setQ] = (0, _.useState)(""), [match, setMatch] = (0, _.useState)(null);
  const [hover, setHover] = (0, _.useState)(null);
  const input = (0, _.useRef)(null), list = (0, _.useRef)(null), box = (0, _.useRef)(null);
  const id = (0, _.useId)(), shift = kiUseEdgeShift(box);
  const query = q.trim().toLowerCase(), key = query ? match : browse;
  const { providers, vendor, options, index } = kiPickerView(catalog, key, query, showGroups, saved);
  const active = options[index], count = options.length;
  const card = !providers && (options.find(row => row.key === hover) || active);
  const optionId = row => id + "-" + encodeURIComponent(row.key);
  const isSelected = row => providers ? catalog.groups.get(row.vendor).some(r => r.key === saved) : row.key === saved;
  const providerLabel = row => row.conn && row.conn !== row.vendor ? row.vendor + " · " + row.conn : row.vendor;
  const label = row => providers ? row.vendor + ", " + L.models(catalog.groups.get(row.vendor).length) : row.name + ", " + providerLabel(row);
  const position = zh ? "第 " + (index + 1) + " 项，共 " + count + " 项" : (index + 1) + " of " + count;
  const status = active ? [label(active), position, isSelected(active) ? (zh ? "已选中" : "selected") : (zh ? "已聚焦" : "focused")].join(", ")
    : L.models(count);
  const lost = !active && key && count > 0;

  function changeSearch(value) {
    const text = value.trim().toLowerCase();
    setQ(value);
    setHover(null);
    if (!text) { setMatch(null); input.current?.focus(); return; }
    const matches = catalog.search(text);
    setMatch((matches.find(row => row.key === key) || matches[0])?.key ?? null);
  }
  function open(row, keyboard) {
    if (!row) return;
    if (providers) { setBrowse(row.key); setShowGroups(false); return; }
    if (keyboard) box.current?.parentElement.querySelector(".wb-mode-toggle")?.focus();
    if (keyboard && row.key === saved) return onClose();
    onSelect(row.m);
  }
  function onKey(event) {
    if (event.nativeEvent?.isComposing) return;
    const k = event.key;
    setHover(null);
    if (k === "ArrowDown" || k === "ArrowUp") {
      event.preventDefault();
      if (!count) return;
      const next = k === "ArrowDown" ? (index + 1) % count : (index <= 0 ? count : index) - 1;
      (query ? setMatch : setBrowse)(options[next].key);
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
      onMouseEnter: () => setHover(row.key), onMouseLeave: () => setHover(null),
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
  return (0, A.jsxs)("div", { ref: box, className: "ki-mm", style: shift ? { right: -shift } : undefined,
    onKeyDown: event => {
      if (event.key === "Escape" && !event.defaultPrevented) box.current?.parentElement.querySelector(".wb-mode-toggle")?.focus();
    }, children: [
      card && (0, A.jsx)(KiModelCard, { r: card, L, effort: effortFor(card.m), onEffort }),
      (0, A.jsxs)("div", { className: "ki-pop ki-mm-menu", children: [
        (0, A.jsxs)("div", { className: "ki-mm-head", children: [
          vendor && (0, A.jsx)("button", { type: "button", className: "ki-mm-back", "aria-label": L.back, title: L.back,
            onClick: () => setShowGroups(true), children: kiSvg("M8.5 3 4.5 7l4 4",10) }),
          (0, A.jsx)("input", { ref: input, role: "searchbox", className: "ki-mm-search", value: q, placeholder: vendor || L.search,
            "aria-label": L.search, "aria-controls": id, "aria-activedescendant": active && optionId(active), spellCheck: false,
            autoComplete: "off", onChange: event => changeSearch(event.target.value), onKeyDown: onKey }),
          q ? (0, A.jsx)("button", { type: "button", className: "ki-mm-back", "aria-label": zh ? "清除搜索" : "Clear search",
            onClick: () => changeSearch(""), children: kiSvg("M3 3l8 8M11 3l-8 8", 12) }) :
            (0, A.jsxs)("svg",{width:12,height:12,viewBox:"0 0 14 14",fill:"none","aria-hidden":!0,className:"ki-mm-glass",children:[(0,A.jsx)("circle",{cx:6.2,cy:6.2,r:4.2,stroke:"currentColor",strokeWidth:1.4}),(0,A.jsx)("path",{d:"M9.4 9.4 12.5 12.5",stroke:"currentColor",strokeWidth:1.4,strokeLinecap:"round"})]}),
        ] }),
        (0, A.jsx)("span", { className: lost ? "ki-mm-empty" : "ki-sr-only", role: "status",
          children: lost ? (zh ? "选项已更改，请重新选择。" : "Options changed. Choose a model.") : status }),
        (0, A.jsx)("div", { ref: list, id, role: "menu", "aria-label": vendor || L.search, className: "ki-mm-list", children }),
        !count && (0, A.jsx)("div", { className: "ki-mm-empty", children: L.none(q.trim()) }),
        footer && (0, A.jsx)("div", { className: "ki-mm-foot", role: "menu", children: footer }),
      ] }),
    ] });
}

// Fast browse switch in the model menu. The worker owns the setting and checks a
// pasted key before keeping it; with no key and no OpenRouter provider the switch
// opens the key box instead. Busy controls ignore clicks rather than going
// disabled, which would drop keyboard focus to the page.
var kiFastCopy={en:{name:"Fast browse",tip:"The agent finishes page tasks like signing in or reaching a form in one step, using a fast model.",off:"Off",add:"Add a key to turn on",key:"TypeSafe or OpenRouter key",on:"Turn on",checking:"Checking…",get:"Get a key:",fastest:"fastest"},
"zh-CN":{name:"快速浏览",tip:"智能体使用快速模型一步完成登录、打开表单等页面任务。",off:"已关闭",add:"添加密钥以开启",key:"TypeSafe 或 OpenRouter 密钥",on:"开启",checking:"正在检查…",get:"获取密钥：",fastest:"最快"}};
function kiFastAsk(op,extra){return chrome.runtime.sendMessage({type:"KI_BROWSE",op,...extra}).then(r=>{if(r?.ok!==!0)throw Error(r?.error||"The extension did not respond.");return r.result})}
function KiFastBrowse({lang}){
let L=kiFastCopy[lang]||kiFastCopy.en,[st,setSt]=(0,_.useState)(null),[open,setOpen]=(0,_.useState)(!1),[key,setKey]=(0,_.useState)(""),[busy,setBusy]=(0,_.useState)(!1),[err,setErr]=(0,_.useState)(""),inp=(0,_.useRef)(null),sw=(0,_.useRef)(null);
(0,_.useEffect)(()=>{let live=!0;kiFastAsk("status").then(s=>{if(!live)return;setSt(s);s.error&&(setErr(s.error),s.available||setOpen(!0))},e=>{live&&setErr(e.message)});return()=>{live=!1}},[]);
(0,_.useEffect)(()=>{open&&inp.current?.focus()},[open]);
let on=!!st?.ready,
save=async change=>{setBusy(!0),setErr("");try{let s=await kiFastAsk("save",change);setSt(s);s.ready&&open&&(sw.current?.focus(),setOpen(!1),setKey(""))}catch(e){setErr(e.message)}finally{setBusy(!1)}},
flip=()=>{if(!st||busy)return;st.ready||st.available?save({on:!st.ready}):setOpen(o=>!o)};
return(0,A.jsxs)("div",{className:"ki-fb",children:[
(0,A.jsxs)("button",{ref:sw,type:"button",role:"switch","aria-checked":on,"aria-expanded":st&&!st.available?open:void 0,"aria-busy":busy||void 0,title:L.tip,className:"ki-mm-row ki-fb-row",onClick:flip,children:[
(0,A.jsx)("span",{className:"ki-fb-glyph",children:kiSvg("M8 1.5 3 8h4l-1 4.5L11 6H7l1-4.5Z",13)}),
(0,A.jsxs)("span",{className:"ki-mm-copy",children:[(0,A.jsx)("span",{className:"ki-mm-name",children:L.name}),(0,A.jsx)("span",{className:"ki-mm-sub",children:!st?"…":on?st.label:st.available?L.off:L.add})]}),
(0,A.jsx)("span",{className:"wb-toggle wb-toggle--sm"+(on?" is-on":""),"aria-hidden":!0,children:(0,A.jsx)("span",{className:"wb-toggle-thumb"})})]}),
open&&(0,A.jsxs)("form",{className:"ki-fb-form",onSubmit:e=>{e.preventDefault(),key.trim()&&!busy&&save({key:key.trim()})},children:[
(0,A.jsxs)("div",{className:"ki-fb-line",children:[
(0,A.jsx)("input",{ref:inp,type:"password",className:"ki-fb-key",value:key,placeholder:L.key,"aria-label":L.key,spellCheck:!1,autoComplete:"off",onChange:e=>setKey(e.target.value)}),
(0,A.jsx)("button",{type:"submit",className:"ki-fb-go","aria-disabled":busy||!key.trim(),children:busy?L.checking:L.on})]}),
(0,A.jsxs)("div",{className:"ki-fb-hint",children:[L.get," ",(0,A.jsx)("a",{href:"https://console.typesafe.ai/keys",target:"_blank",rel:"noopener",children:"TypeSafe"})," (",L.fastest,") · ",(0,A.jsx)("a",{href:"https://openrouter.ai/settings/keys",target:"_blank",rel:"noopener",children:"OpenRouter"})]})]}),
err&&(0,A.jsx)("div",{className:"ki-fb-err",role:"alert",children:err})]})}

function kiStepText(n,lang){return lang==="zh-CN"?n+" 步":n+(n===1?" step":" steps")}
function KiEffortPill({options,current,label,onPick,lang}){
let L=kiCopy[lang]||kiCopy.en,[open,setOpen]=(0,_.useState)(!1),ref=(0,_.useRef)(null),menu=(0,_.useRef)(null),shift=kiUseEdgeShift(menu),sel=options.find(o=>o.effort===current)||options[0];
(0,_.useEffect)(()=>{if(!open)return;let d=e=>{ref.current&&!ref.current.contains(e.target)&&setOpen(!1)},k=e=>{e.key==="Escape"&&setOpen(!1)};return window.addEventListener("mousedown",d),window.addEventListener("keydown",k),()=>{window.removeEventListener("mousedown",d),window.removeEventListener("keydown",k)}},[open]);
return(0,A.jsxs)("div",{ref,className:"wb-pop-anchor ki-effort",children:[
(0,A.jsxs)("button",{type:"button",className:"wb-mode-toggle ki-effort-toggle","aria-haspopup":"menu","aria-expanded":open,title:L.effort,onClick:()=>setOpen(e=>!e),children:[(0,A.jsx)(KiEffortBars,{level:kiEffortLevel(options,current)}),(0,A.jsx)("span",{className:"ki-effort-label",children:label(sel)}),kiSvg("M3 5.5 7 9.5l4-4",9)]}),
open&&(0,A.jsxs)("div",{ref:menu,role:"menu",className:"ki-pop ki-effort-menu",style:shift?{right:-shift}:void 0,children:[(0,A.jsx)("div",{className:"ki-mm-label",children:L.effort}),options.map(o=>{let s=o.effort===current;return(0,A.jsxs)("button",{type:"button",role:"menuitemradio","aria-checked":s,className:"ki-mm-row",onClick:()=>{setOpen(!1),onPick(o)},children:[(0,A.jsxs)("span",{className:"ki-mm-copy",children:[(0,A.jsx)("span",{className:"ki-mm-name",children:label(o)}),o.description&&(0,A.jsx)("span",{className:"ki-mm-sub is-wrap",children:o.description})]}),s&&kiSvg("M2.5 7.5 5.5 10.5 11.5 3.5",12,"ki-mm-check")]},o.effort)})]})]})}
