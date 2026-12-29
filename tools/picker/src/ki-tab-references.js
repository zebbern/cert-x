// Keep the identity chosen by the user. A list refresh may move a row,
// but it must not redirect Enter to whatever occupies its previous position.
function kiReferenceIndex(items, id) {
  return id == null ? (items.length ? 0 : -1) : items.findIndex(tab => tab.id === id);
}
function kiReferencePath(tab) {
  const url = kiArticleUrl(tab?.url);
  if (!url) return "";
  const path = url.pathname === "/" ? "" : url.pathname;
  try { return url.host + decodeURI(path); } catch { return url.host + path; }
}
function kiReferenceLabel(tab) {
  return [tab.title, kiReferencePath(tab)].filter(Boolean).join(" · ");
}
function kiSameQuotation(a,b) {
  const first = a.source?.url || a.url, second = b.source?.url || b.url;
  return (first || second ? first === second : a.source?.title === b.source?.title) && kD(a.text,b.text);
}
function KiTabMenu({ rows, tabs, current, pick, focus, selected, query, clear, lang, menu }) {
  const zh = lang === "zh-CN", target = rows[current];
  const message = !rows.length ? (zh ? "此标签组中没有匹配的页面。" : "No matching pages in this tab group.")
    : !target ? (zh ? "页面已关闭，请重新选择。" : "Page unavailable. Choose another page.") : "";
  const id = _.useId();
  _.useLayoutEffect(() => {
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
  return A.jsxs("div", { ref: menu, className:"wb-tab-mention-menu", children:[
    A.jsx("div",{className:"wb-tab-mention-hint",children:f(lang,"composer.tabMentionHint")}),
    A.jsxs("div",{role:"status",className:message?"ki-tab-state":"ki-sr-only",children:[
      message || kiReferenceLabel(target),
      !!query && !rows.length && A.jsx("button",{className:"ki-clear-tab",type:"button",onMouseDown:e=>e.preventDefault(),
        onClick:clear,children:zh?"清除搜索":"Clear search"}),
    ]}),
    A.jsx("div",{id,role:"listbox","aria-label":f(lang,"composer.tabMentionTitle"),children:rows.map((tab,i)=>{
      const description=kiReferencePath(tab);
      const duplicate=tabs.some(other=>other.id!==tab.id && other.title===tab.title);
      const samePath=duplicate && tabs.some(other=>other.id!==tab.id && kiReferenceLabel(other)===kiReferenceLabel(tab));
      const detail=description+(samePath ? " · "+(zh?"标签页 ":"Tab ")+(tab.index+1) : "");
      return A.jsxs("div",{id:id+"-"+tab.id,role:"option","aria-selected":i===current,
        "aria-label":[tab.title,detail].filter(Boolean).join(" · "),title:kiReferenceLabel(tab),
        className:"wb-tab-mention-item"+(i===current?" is-highlighted":""),
        onMouseMove:()=>focus(tab.id),onMouseDown:event=>{event.preventDefault();pick(tab);},children:[
          A.jsx(CI,{tab}),
          A.jsxs("div",{className:"ki-tab-option",children:[
            A.jsx("span",{className:"wb-tab-mention-name",children:tab.title}),
            (duplicate||query&&!tab.title.toLowerCase().includes(query.toLowerCase())) &&
              A.jsx("span",{className:"ki-tab-description",children:detail}),
          ]}),
          selected.some(item=>item.id===tab.id)&&A.jsx(Nt,{className:"wb-tab-mention-check","aria-hidden":true}),
        ]},tab.id);
    })}),
  ]});
}

function KiQuotedSource({ item, lang }) {
  const source={title:item.source?.title||kiReferencePath(item.source),url:item.source?.url,quote:item.text};
  return A.jsxs("div",{className:"ki-quoted-text",children:[
    A.jsx("blockquote",{dir:"auto",children:source.quote}),
    A.jsx(KiPassageLink,{source,lang}),
    A.jsx(KiPassageActions,{source,lang,selectedByUser:true}),
  ]});
}

function KiReferenceReview({selected,tabs,lang,useCurrent,keepLink}) {
  const zh=lang==="zh-CN", ref=_.useRef(null);
  const pages=selected.map(source=>({source,now:tabs.find(tab=>tab.id===source.id)}));
  const changed=pages.filter(({source,now})=>!now || source.url!==now.url);
  // The contenteditable editor reuses a chip when the tab ID stays the same.
  // Sync its label only when the user has accepted a new page reference.
  _.useLayoutEffect(()=>{
    for (const chip of ref.current.closest(".wb-composer").querySelectorAll(".wb-editor-chip")) {
      const source = selected.find(t=>String(t.id)===chip.dataset.mentionId);
      const label = chip.querySelector(".wb-editor-chip-label");
      if (!source || !label) continue;
      chip.title = kiReferenceLabel(source);
      if (label.textContent !== source.title) label.textContent = source.title;
      kiChipReview(label,source);
    }
  },[selected]);
  _.useEffect(()=>{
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
  _.useEffect(()=>{
    if(changed.length) ref.current.open=true;
  },[changed.length]);
  return A.jsxs("details",{className:"ki-reference-review",ref,children:[
    A.jsx("summary",{children:(zh?"查看引用页":"Review referenced pages")+" · "+pages.length+
      (changed.length?(zh?" · 页面已更改":" · Check changes"):"")}),
    pages.map(({source,now},index)=>{
      const different = !now || source.url!==now.url;
      return A.jsxs("div",{className:"ki-reference-row","data-ref":String(source.id),tabIndex:-1,children:[
        A.jsx(KiPassageLink,{source,lang}),
        different && A.jsx("div",{role:"status",children:now?
          (zh?"当前页面已更改 · ":"Page changed · ")+kiReferenceLabel(now):
          (zh?"原页面已不在此标签组中。":"No longer in this tab group.")}),
        different && kiArticleUrl(source.url) && A.jsx("button",{type:"button",onClick:()=>keepLink(index,source),
          children:zh?"保留原链接":"Keep original link"}),
        different && now && A.jsx("button",{type:"button",onClick:()=>useCurrent(index,now),
          children:zh?"使用当前页面":"Use current page"}),
        A.jsx(KiPassageActions,{source,lang,selectedByUser:true}),
      ]},source.id);
    }),
  ]});
}
function kiReferenceAsText(value,index,source) {
  let at=-1;
  for(let i=0;i<=index;i++) {
    at=value.indexOf("\uFFFC",at+1);
    if(at===-1)return null;
  }
  const link=source.title+" ("+source.url+")";
  return {text:value.slice(0,at)+link+value.slice(at+1),caret:at+link.length};
}
function kiChipReview(label,tab) {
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
