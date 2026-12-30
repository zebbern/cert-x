// These are model-supplied references. Rendering a citation never visits it.
function kiReadingUrl(raw) {
  try {
    const url = new URL(raw);
    if (url.username || url.password || !["https:", "http:"].includes(url.protocol)) return null;
    return url;
  } catch { return null; }
}

// Quoted text and scroll positions stay inside the panel. Only explicit Save
// actions persist a title and ordinary article URL. No page content is fetched.
export function kiArticleUrl(raw) {
  const url = kiReadingUrl(raw);
  if (url) url.hash = url.hash.split(":~:")[0];
  return url;
}

// A model may transcribe a supplied HTTPS citation as HTTP. Resolve only
// that exact difference against this turn's own text or selected excerpts.
// Keep the provider transcript intact and use the same links in the packet.
export function kiReadingTimeline(rows) {
  let prompt, links;
  return rows.map(row => {
    if (row.kind === "user") { prompt = row; links = null; return row; }
    if (row.kind !== "tool") return row;
    const field = row.name === "show_sources" ? "sources" : row.name === "compare_passages" ? "passages"
      : row.name === "reading_outline" ? "sections" : null;
    if (!field || !Array.isArray(row.args?.[field])) return row;
    const shared = field === "sections" && typeof row.args.url === "string" ? row.args.url : null;
    let corrected = false, inherited = false;
    const entries = row.args[field].map(source => {
      if (shared && source && source.url === undefined) {
        source = { ...source, url: shared };
        inherited = true;
      }
      const url = source?.url;
      if (!prompt || typeof url !== "string" || !url.startsWith("http://")) return source;
      if (!links) {
        const typed = (prompt.text || "").match(/https?:\/\/[^\s<>"'()\[\]]+/g) || [];
        links = new Set(typed.flatMap(s => [s, s.replace(/[.,;:!?]+$/, "")]));
        for (const file of prompt.attachments || []) if (file.kind === "selection") links.add(file.source?.url);
      }
      const supplied = "https" + url.slice(4);
      if (links.has(url) || !links.has(supplied)) return source;
      corrected = true;
      return { ...source, url: supplied };
    });
    return corrected || inherited ? { ...row, args: { ...row.args, [field]: entries }, keptHttps: corrected } : row;
  });
}

export function kiPassageHref(source) {
  const url = kiArticleUrl(source.url);
  if (!url || !source.quote?.trim()) return null;
  // Text fragments use comma and hyphen as separators. Keep them literal
  // inside the passage by percent-encoding both, including leading hyphens.
  const quote = source.quote.trim().replace(/\s+/gu, " ");
  const encoded = encodeURIComponent(quote.toWellFormed()).replaceAll("-", "%2D");
  url.hash += ":~:text=" + encoded;
  return url.href;
}

export function kiPassageMatch(source, selections = []) {
  const url = kiArticleUrl(source.url);
  if (!url || !source.quote?.trim()) return false;
  return selections.some(item => (item.quote ?? item.text) === source.quote &&
    kiArticleUrl(item.url ?? item.source?.url)?.href === url.href);
}

export function kiQuotedSource(source) {
  const url = kiArticleUrl(source.url);
  return [source.quote, [source.title, url?.href].filter(Boolean).join(" · ")].filter(Boolean).join("\n");
}

export function kiReadingMatches(text, quote) {
  const starts = [];
  if (!quote) return starts;
  for (let i = text.indexOf(quote); i >= 0; i = text.indexOf(quote, i + quote.length)) starts.push(i);
  return starts;
}

// Keep the identity chosen by the user. A list refresh may move a row,
// but it must not redirect Enter to whatever occupies its previous position.
export function kiReferenceIndex(items, id) {
  return id == null ? (items.length ? 0 : -1) : items.findIndex(tab => tab.id === id);
}
export function kiReferencePath(tab) {
  const url = kiArticleUrl(tab?.url);
  if (!url) return "";
  const path = url.pathname === "/" ? "" : url.pathname;
  try { return url.host + decodeURI(path); } catch { return url.host + path; }
}
export function kiReferenceLabel(tab) {
  return [tab.title, kiReferencePath(tab)].filter(Boolean).join(" · ");
}
function normalizeSelection(text) {
  return (text ?? "").replace(/\s+/g," ").trim();
}

export function kiQuotationMatches(a,b,compareText=(left,right)=>normalizeSelection(left)===normalizeSelection(right)) {
  const first = a.source?.url || a.url, second = b.source?.url || b.url;
  return (first || second ? first === second : a.source?.title === b.source?.title) && compareText(a.text,b.text);
}

const temporary = item => item.kind === "selection" && !item.pinned;

export function clearTemporary(items) {
  return items.filter(item=>!temporary(item));
}

export function stageSelection(items,quote) {
  const current = items.find(temporary);
  if (current && kiQuotationMatches(current,quote)) return items;
  return [...clearTemporary(items),quote];
}

export function pinSelection(items,quote,capacity) {
  const current = items.find(temporary);
  if (current && kiQuotationMatches(current,quote)) {
    const pinned = {...current,pinned:true};
    if (quote.context !== undefined) pinned.context=quote.context;
    if (quote.pinnedByCard !== undefined) pinned.pinnedByCard=quote.pinnedByCard;
    return items.map(item=>item===current ? pinned : item);
  }
  if (items.length>=capacity || items.some(item=>item.kind==="selection" && item.pinned && kiQuotationMatches(item,quote))) return items;
  return [...items,{...quote,pinned:true}];
}

export function clearSelection(items,quote) {
  const keep=items.filter(item=>item.kind!=="selection" ||
    (item.pinnedByCard!==quote.card && (item.pinned || !kiQuotationMatches(item,quote))));
  return keep.length===items.length ? items : keep;
}

export function toggleSelection(items,id,current) {
  const selected=items.find(item=>item.id===id && item.kind==="selection");
  if (!selected) return items;
  if (!selected.pinned) return items.map(item=>item===selected ? {...item,pinned:true} : item);
  if (!current || !kiQuotationMatches(selected,current)) return items.filter(item=>item!==selected);
  return clearTemporary(items).map(item=>item===selected ? {...item,pinned:false} : item);
}

export function kiReferenceAsText(value,index,source) {
  let at=-1;
  for(let i=0;i<=index;i++) {
    at=value.indexOf("\uFFFC",at+1);
    if(at===-1)return null;
  }
  const link=source.title+" ("+source.url+")";
  return {text:value.slice(0,at)+link+value.slice(at+1),caret:at+link.length};
}
export function kiChipReview(label,tab) {
  label.setAttribute("role","button");
  label.tabIndex=0;
  label.setAttribute("aria-label",kiReferenceLabel(tab));
  const review=event=>{
    event.preventDefault();event.stopPropagation();
    document.dispatchEvent(new CustomEvent("ki-review-reference",{detail:String(tab.id)}));
  };
  label.onclick=review;
  label.onkeydown=event=>{if(event.key==="Enter"||event.key===" ")review(event);};
}

// Inject the existing panel's view primitives without depending on one
// particular bundler, React build or translation implementation.
export function kiCreateReferenceViews({React,jsx,translate,PageIcon,CheckIcon,PassageLink,PassageActions}) {
  function TabMenu({ rows, tabs, current, pick, focus, selected, query, clear, lang, menu }) {
    const zh = lang === "zh-CN", target = rows[current];
    const message = !rows.length ? (zh ? "此标签组中没有匹配的页面。" : "No matching pages in this tab group.")
      : !target ? (zh ? "页面已关闭，请重新选择。" : "Page unavailable. Choose another page.") : "";
    const id = React.useId();
    React.useLayoutEffect(() => {
      if (target) focus(target.id);
      const editor = menu.current?.closest(".wb-composer")?.querySelector(".wb-editor");
      if (!editor) return;
      editor.setAttribute("aria-controls", id);
      if (target) {
        editor.setAttribute("aria-activedescendant", id+"-"+target.id);
        document.getElementById(id+"-"+target.id)?.scrollIntoView({block:"nearest"});
      }
      return () => { editor.removeAttribute("aria-controls"); editor.removeAttribute("aria-activedescendant"); };
    }, [target?.id, current, id]);
    return jsx.jsxs("div", { ref: menu, className:"wb-tab-mention-menu", children:[
      jsx.jsx("div",{className:"wb-tab-mention-hint",children:translate(lang,"composer.tabMentionHint")}),
      jsx.jsxs("div",{role:"status",className:message?"ki-tab-state":"ki-sr-only",children:[
        message || kiReferenceLabel(target),
        !!query && !rows.length && jsx.jsx("button",{className:"ki-clear-tab",type:"button",onMouseDown:e=>e.preventDefault(),
          onClick:clear,children:zh?"清除搜索":"Clear search"}),
      ]}),
      jsx.jsx("div",{id,role:"listbox","aria-label":translate(lang,"composer.tabMentionTitle"),children:rows.map((tab,i)=>{
        const description=kiReferencePath(tab);
        const duplicate=tabs.some(other=>other.id!==tab.id && other.title===tab.title);
        const samePath=duplicate && tabs.some(other=>other.id!==tab.id && kiReferenceLabel(other)===kiReferenceLabel(tab));
        const detail=description+(samePath ? " · "+(zh?"标签页 ":"Tab ")+(tab.index+1) : "");
        return jsx.jsxs("div",{id:id+"-"+tab.id,role:"option","aria-selected":i===current,
          "aria-label":[tab.title,detail].filter(Boolean).join(" · "),title:kiReferenceLabel(tab),
          className:"wb-tab-mention-item"+(i===current?" is-highlighted":""),
          onMouseMove:()=>focus(tab.id),onMouseDown:event=>{event.preventDefault();pick(tab);},children:[
            jsx.jsx(PageIcon,{tab}),
            jsx.jsxs("div",{className:"ki-tab-option",children:[
              jsx.jsx("span",{className:"wb-tab-mention-name",children:tab.title}),
              (duplicate||query&&!tab.title.toLowerCase().includes(query.toLowerCase())) &&
                jsx.jsx("span",{className:"ki-tab-description",children:detail}),
            ]}),
            selected.some(item=>item.id===tab.id)&&jsx.jsx(CheckIcon,{className:"wb-tab-mention-check","aria-hidden":true}),
          ]},tab.id);
      })}),
    ]});
  }

  function QuotedSource({ item, lang }) {
    const source={title:item.source?.title||kiReferencePath(item.source),url:item.source?.url,quote:item.text};
    return jsx.jsxs("div",{className:"ki-quoted-text",children:[
      jsx.jsx("blockquote",{dir:"auto",children:source.quote}),
      jsx.jsx(PassageLink,{source,lang}),
      jsx.jsx(PassageActions,{source,lang,selectedByUser:true}),
    ]});
  }

  function ReferenceReview({selected,tabs,lang,useCurrent,keepLink}) {
    const zh=lang==="zh-CN", ref=React.useRef(null);
    const pages=selected.map(source=>({source,now:tabs.find(tab=>tab.id===source.id)}));
    const changed=pages.filter(({source,now})=>!now || source.url!==now.url);
    // The contenteditable editor reuses a chip when the tab ID stays the same.
    // Sync its label only when the user has accepted a new page reference.
    React.useLayoutEffect(()=>{
      for (const chip of ref.current.closest(".wb-composer").querySelectorAll(".wb-editor-chip")) {
        const source = selected.find(t=>String(t.id)===chip.dataset.mentionId);
        const label = chip.querySelector(".wb-editor-chip-label");
        if (!source || !label) continue;
        chip.title = kiReferenceLabel(source);
        if (label.textContent !== source.title) label.textContent = source.title;
        kiChipReview(label,source);
      }
    },[selected]);
    React.useEffect(()=>{
      const details=ref.current;
      if(!details)return;
      function open(event){
        details.open=true;
        const row=Array.from(details.querySelectorAll(".ki-reference-row")).find(el=>el.dataset.ref===event.detail);
        row?.focus();
      }
      document.addEventListener("ki-review-reference",open);
      return ()=>document.removeEventListener("ki-review-reference",open);
    },[]);
    React.useEffect(()=>{
      if(changed.length) ref.current.open=true;
    },[changed.length]);
    return jsx.jsxs("details",{className:"ki-reference-review",ref,children:[
      jsx.jsx("summary",{children:(zh?"查看引用页":"Review referenced pages")+" · "+pages.length+
        (changed.length?(zh?" · 页面已更改":" · Check changes"):"")}),
      pages.map(({source,now},index)=>{
        const different = !now || source.url!==now.url;
        return jsx.jsxs("div",{className:"ki-reference-row","data-ref":String(source.id),tabIndex:-1,children:[
          jsx.jsx(PassageLink,{source,lang}),
          different && jsx.jsx("div",{role:"status",children:now?
            (zh?"当前页面已更改 · ":"Page changed · ")+kiReferenceLabel(now):
            (zh?"原页面已不在此标签组中。":"No longer in this tab group.")}),
          different && kiArticleUrl(source.url) && jsx.jsx("button",{type:"button",onClick:()=>keepLink(index,source),
            children:zh?"保留原链接":"Keep original link"}),
          different && now && jsx.jsx("button",{type:"button",onClick:()=>useCurrent(index,now),
            children:zh?"使用当前页面":"Use current page"}),
          jsx.jsx(PassageActions,{source,lang,selectedByUser:true}),
        ]},source.id);
      }),
    ]});
  }
  return {TabMenu,QuotedSource,ReferenceReview};
}
