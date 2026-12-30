// Cards already visible in this chat are the only packet inputs. The model
// can suggest titles, never supply storage keys or initiate a download.
function kiPacketTitle(data) {
  return data.title || data.question || data.questions?.[0]?.question;
}

function kiPacketPending(timeline, item, wanted=item.args?.items, lang) {
  for (const row of timeline) {
    if (row.id === item.id) break;
    if (row.kind !== "tool" || row.status !== "running" || row.isError ||
        row.name === "prepare_packet" || !Object.hasOwn(kiCardLabels,row.name)) continue;
    // A packet without a list includes everything. A named subset can be
    // reviewed as soon as its own content is available, even during a form.
    if (!wanted?.length || !row.args) return true;
    if (row.name !== "ask_user" && row.kiCardReady) continue;
    if (wanted.includes(kiPacketTitle(kiCardData(row, lang)))) return true;
  }
  return false;
}

function kiPacketCards(timeline, chat, item, wanted, lang) {
  const cards = [], counts = new Map();
  for (const event of timeline) {
    if (event.id === item.id) break;
    if (event.name === "prepare_packet" || kiCardRow(event).kind !== "chat-card") continue;
    if (event.name === "ask_user" && event.status !== "success") continue;
    const data = kiCardData(event, lang), title = kiPacketTitle(data);
    const ordinal = (counts.get(title) || 0) + 1;
    counts.set(title, ordinal);
    cards.push({ id: chat + ":" + event.toolCallId, name:event.name, data, title, ordinal, output:event.output });
  }
  // Resolve each suggestion once, in chat order. Two cards can have the
  // same title, so selection and refresh must be keyed by their identities.
  const ordered = [], selected = new Set();
  for (const title of wanted || []) {
    const next = cards.find(c=>c.title === title && !selected.has(c.id));
    if (next) selected.add(next.id);
    ordered.push(next || { title, missing: true, id: "missing-" + ordered.length });
  }
  return ordered.concat(cards.filter(c=>!selected.has(c.id))).map(card=>{
    const total = counts.get(card.title);
    const duplicate = !card.missing && total > 1;
    // A suggested title alone cannot disambiguate two versions. Leave them
    // unselected unless the request explicitly covers every occurrence.
    const ambiguous = duplicate && (wanted || []).filter(t => t === card.title).length < total;
    return { ...card, duplicate, ambiguous,
      include: !card.missing && !ambiguous && (!wanted?.length || selected.has(card.id)),
      label: duplicate ? card.title + " · " + card.ordinal + "/" + total : card.title };
  });
}

function kiPacketRows(row, view = row.view) {
  if (row.range === "all") return row.full;
  if (row.range === "selected") return { columns:view.columns, rows:view.selectedRows || [] };
  return view;
}

function kiPacketViewChanged(row, next) {
  // A restored or newly checked selection can narrow the export even when
  // the matching rows did not change. Wait for the saved view before export.
  if (!next || next.ready === false) return true;
  if (row.range === "view" && !row.view.selectedCount && next.selectedCount) return true;
  return JSON.stringify(kiPacketRows(row,next).rows) !== JSON.stringify(kiPacketRows(row).rows);
}

function kiPacketExcerpt(row) {
  const data = row.data;
  const first = (data.sections || data.passages || data.sources)?.[0];
  if (row.view) return kiPacketRows(row).rows[0]?.join(" · ") || row.full.columns.join(" · ");
  return row.text || data.text || data.after || first?.summary || first?.quote || first?.claim || first?.title || "";
}

// Transcript inclusion is a separate user choice. Only visible message text
// before this packet belongs here, never attachments or other card arguments.
function kiPacketMessages(timeline, item, lang) {
  const end = timeline.findIndex(row => row.id === item.id);
  if (end < 0) return [];
  const earlier = timeline.slice(0, end);
  const cutOff = kiCutOffReplies(earlier);
  return earlier.flatMap(row => {
    if (row.kind !== "user" && row.kind !== "assistant") return [];
    const text = (row.text || "").replaceAll("\uFFFC", "");
    if (!text.trim()) return [];
    return [{ label: row.kind === "user" ? (lang === "zh-CN" ? "你" : "You") : "cert-x",
      text: cutOff.has(row.id) ? f(lang,"run.truncatedLength") + "\n\n" + text : text }];
  });
}

function kiPacketData(card) {
  const {name, data} = card;
  if (name === "present_table") return data;
  return { columns:kiChartColumns(data, "en"),
    rows:data.labels.map((label,i)=>[label,...data.series.map(s=>s.values[i])]) };
}

function kiPacketGrid(card) {
  let view;
  document.dispatchEvent(new CustomEvent("ki-table-query", {detail: {id:card.id, receive: value => { view = value; }}}));
  return view;
}

function kiPacketEdition(row) {
  if (row.edition === "original") return { text: row.data.text, label:"Original" };
  if (row.edition && row.edition !== "current") {
    const version = row.doc.versions[Number(row.edition)];
    return { text: version.text, label:version.name };
  }
  return { text:row.text, label:"Revision " + row.revision };
}

// Build a portable, printable file with literal text. No external assets,
// executable content, hidden rows, or unselected versions are embedded.
function kiPacketHtml(title, selected, lang, messages = []) {
  const doc = document.implementation.createHTMLDocument(title), zh = lang === "zh-CN";
  doc.documentElement.lang = lang;
  function append(parent, tag, value) {
    const el = doc.createElement(tag);
    if (value != null) el.textContent = value;
    parent.append(el);
    return el;
  }
  const meta = doc.createElement("meta");
  meta.setAttribute("charset","UTF-8"); doc.head.prepend(meta);
  const viewport = append(doc.head, "meta");
  viewport.name = "viewport"; viewport.content = "width=device-width,initial-scale=1";
  append(doc.head,"style",`
    body{max-width:52rem;margin:2rem auto;padding:0 1.1rem;color:#193838;font:16px/1.6 system-ui;overflow-wrap:anywhere}
    h1,h2,h3{line-height:1.2;break-after:avoid}section{border-top:1px solid #ccd8d6;padding:1rem 0}
    p,blockquote,td{white-space:pre-wrap}a,small{color:#166354}blockquote{border-inline-start:3px solid #79b9a9;margin:1em 0;padding-inline:1em}
    div{overflow-x:auto}table{width:100%;border-collapse:collapse}td,th{border:1px solid #cddcd8;padding:7px;text-align:start}
    th{background:#eff6f2}svg{display:block;width:100%;max-height:250px}tr,svg{break-inside:avoid}
    @media print{div{overflow:visible}table{table-layout:fixed;font-size:10pt}}
  `);
  append(doc.body,"h1",title);
  if (messages.length) {
    const section = append(doc.body,"section");
    append(section, "h2", zh ? "对话文本" : "Chat text");
    for (const message of messages) {
      append(section, "h3", message.label);
      append(section, "p", message.text);
    }
  }
  for(const row of selected){
    const section=append(doc.body,"section"), d=row.data;
    append(section,"small",kiCardLabels[row.name][zh?1:0]);
    append(section,"h2",row.label || row.title);
    if(row.full){
      const view=kiPacketRows(row);
      if(row.name==="present_chart" && view.rows.length) kiPacketChart(section,view,d.type);
      const table=append(append(section,"div"),"table"), head=append(append(table,"thead"),"tr"), body=append(table,"tbody");
      for(const column of view.columns)append(head,"th",column);
      for(const cells of view.rows){
        const tr=append(body,"tr");
        for(const cell of cells)append(tr,"td",cell??"—");
      }
    } else if(row.name==="create_document"){
      const edition=kiPacketEdition(row);
      append(section,"small",edition.label);
      append(section,"p",edition.text);
    } else if(row.name==="ask_user"){
      let answer={};
      try{answer=JSON.parse(row.output);}catch{}
      if(d.questions) d.questions.forEach((q,i)=>{
        append(section,"h3",q.question);
        append(section,"p",answer.answers?.[i]??(zh?"未回答":"Unanswered"));
      });
      else append(section,"p",answer.answer??(zh?"未回答":"Unanswered"));
    } else if(row.name==="compare_drafts"||row.name==="propose_revision"){
      append(section,"h3",d.beforeLabel||(zh?"之前":"Before"));
      append(section,"p",d.before);
      append(section,"h3",d.afterLabel||(zh?"建议稿":"Proposed text"));
      append(section,"p",d.after);
    } else if(d.text)append(section,"p",d.text);
    else {
      append(section,"small",zh?"请核实引用内容。":"Check supplied references before relying on them.");
      for(const source of d.passages||d.sources||d.sections||[]){
        append(section,"h3",source.title);
        if(source.quote)append(section,"blockquote",source.quote);
        if(source.claim||source.summary||source.note)append(section,"p",source.claim||source.summary||source.note);
        const url=kiArticleUrl(source.url);
        if(url){const a=append(section,"a",url.href);a.href=url.href;a.rel="noopener noreferrer";}
      }
    }
  }
  return "<!doctype html>\n"+doc.documentElement.outerHTML;
}
function kiPacketChart(parent, view, type) {
  const node=(host,tag,attrs)=>{
    const el=host.ownerDocument.createElementNS("http://www.w3.org/2000/svg",tag);
    for(const [name,value] of Object.entries(attrs))el.setAttribute(name,value);
    host.append(el);return el;
  };
  const svg=node(parent,"svg",{viewBox:"0 0 700 200",role:"img","aria-label":view.columns.join(", ")});
  const n=view.columns.length-1,step=700/view.rows.length;
  const series=view.columns.slice(1).map((name,i)=>({name,values:view.rows.map(r=>r[i+1])}));
  const scale=kiPresentScale(series), y=v=>10+150*scale.y(v);
  node(svg,"line",{x1:0,x2:700,y1:y(0),y2:y(0),stroke:"#839b94"});
  series.forEach((s,i)=>{
    const color=["#145e50","#cc6612","#3452aa","#942a67"][i%4];
    if(type==="line"){
      const points=s.values.map((v,j)=>[(j+.5)*step,y(v)]);
      node(svg,"polyline",{points:points.map(p=>p.join(",")).join(" "),stroke:color,"stroke-width":2,fill:"none"});
      for(const [cx,cy] of points) node(svg,"circle",{cx,cy,r:2,fill:color});
    }else s.values.forEach((v,j)=>node(svg,"rect",{x:step*(j+.1+.8*i/n),y:Math.min(y(0),y(v)),width:.8*step/n,height:Math.abs(y(0)-y(v)),fill:color}));
    const label=parent.ownerDocument.createElement("span");
    label.textContent="● "+s.name+"   ";
    label.style.color=color;
    parent.append(label);
  });
  const stride=Math.ceil(88/step);
  view.rows.forEach((r,i)=>{if(i%stride===0)node(svg,"text",{x:(i+.5)*step,y:188,"text-anchor":"middle","font-size":13}).textContent=String(r[0]).slice(0,10);});
}

async function kiPacketPreview(card) {
  if (card.missing) return card;
  const {name,data} = card;
  if (name === "create_document") {
    const doc = await kiWritingRead(card.id);
    return { ...card, doc, text:doc?.text ?? data.text, revision:doc?.revision ?? 0 };
  }
  if (name === "present_table" || name === "present_chart") {
    const full = kiPacketData(card);
    const view = kiPacketGrid(card) || full;
    return { ...card, full, view, range: view.selectedCount ? "selected" : "view" };
  }
  return card;
}

// Read all selected documents in a single storage snapshot, then check live
// table views synchronously. Nothing should change between that check and export.
async function kiPacketDocumentsChanged(selected) {
  const docs = selected.filter(row => row.name === "create_document");
  if (!docs.length) return false;
  const values = await chrome.storage.local.get(docs.flatMap(({id}) => [kiWritingPrefix + id, kiWritingMetaPrefix + id]));
  return docs.some(({id, doc}) => {
    const saved = kiWritingRecord(id, values);
    return saved?.updatedAt !== doc?.updatedAt || saved?.revision !== doc?.revision || saved?.text !== doc?.text;
  });
}

function KiPreparePacket({ data, lang, chat, item, timeline, closed }) {
  const zh = lang === "zh-CN", [list, setList] = _.useState(null);
  const [notice, report] = _.useState(""), [error, fail] = _.useState(false);
  const [changes, setChanges] = _.useState(0);
  const [includeText, setIncludeText] = _.useState(false);
  const messages = _.useMemo(() => kiPacketMessages(timeline, item, lang), [timeline, item.id, lang]);
  const selections=_.useRef(new Map());
  const pending = kiPacketPending(timeline, item, data.items, lang);
  const otherPending = !pending && !!data.items?.length && kiPacketPending(timeline,item,null);
  const request = _.useRef(0);
  // A change of selection or preview supersedes any in-flight download.
  _.useLayoutEffect(() => () => { request.current++; }, [list, includeText, closed, pending]);
  _.useEffect(() => {
    if (pending) { setList(null); return; }
    let active=true;
    const cards=kiPacketCards(timeline,chat,item,data.items,lang);
    Promise.all(cards.map(kiPacketPreview)).then(items=>{
      if (active) setList(items.map(card=>({...card,...selections.current.get(card.id)})));
    }).catch(()=>{if(active)fail(true);});
    return ()=>{active=false;};
  },[chat,item.id,changes,lang,pending,otherPending]);
  function refresh() { setList(null);fail(false);report("");setChanges(n=>n+1); }
  if (closed) return null;
  if (pending) return A.jsx("p",{role:"status",children:zh?"正在等待此前的卡片完成…":"Waiting for earlier cards to finish…"});
  if(error) return A.jsx("button",{type:"button",onClick:refresh,children:zh?"重新加载":"Retry loading packet"});
  if(!list)return A.jsx("p",{role:"status",children:zh?"正在准备…":"Preparing preview…"});
  function change(i,patch){
    const key=list[i].id;
    selections.current.set(key,{...selections.current.get(key),...patch});
    setList(old=>old.map((row,j)=>j===i?{...row,...patch}:row));report("");
  }
  const selected=list.filter(row=>row.include);
  const count=selected.length + (includeText && messages.length ? 1 : 0);
  async function download(){
    const ticket = ++request.current;
    try{
      const changed = await kiPacketDocumentsChanged(selected);
      if (ticket !== request.current) return;
      if (changed) return report(zh?"文档已更改。请刷新预览。":"A document changed. Refresh the preview first.");
      for(const row of selected){
        if(row.view && row.range !== "all"){
          const next=kiPacketGrid(row);
          if(row.range === "selected" && !row.view.selectedRows?.length)
            return report(zh?"请选择行或更改导出范围。":"Select rows or choose another export range.");
          if(kiPacketViewChanged(row,next))return report(zh?"表格已更改。请刷新预览。":"A table changed. Refresh the preview first.");
        }
      }
      const content=kiPacketHtml(data.title,selected,lang,includeText ? messages : []);
      const a=document.createElement("a");
      a.download="cert-x-packet.html";
      a.href=URL.createObjectURL(new Blob([content],{type:"text/html;charset=utf-8"}));
      try {a.click();}finally{setTimeout(()=>URL.revokeObjectURL(a.href),40000);}
      report(zh?"已请求下载。":"Download requested.");
    }catch{if(ticket === request.current)report(zh?"无法导出。请重试。":"Couldn’t export the packet. Try again.");}
  }
  return A.jsxs("div",{className:"ki-packet",children:[
    A.jsx("p",{children:zh?"检查要导出的内容。仅在本地生成 HTML 文件。":"Review what to include in one local HTML file."}),
    list.some(row=>row.ambiguous) && A.jsx("p",{children:zh?"发现重名项目，请选择所需的版本。":"Some titles repeat. Choose which versions to include."}),
    messages.length > 0 && A.jsxs("div",{className:"ki-packet-row",children:[
      A.jsxs("label",{children:[
        A.jsx("input",{type:"checkbox",checked:includeText,onChange:e=>{setIncludeText(e.target.checked);report("");}}),
        zh?"包括此前的对话文本":"Include earlier chat text",
      ]}),
      A.jsxs("details",{className:"ki-packet-messages",children:[
        A.jsx("summary",{children:(zh?"预览消息 · ":"Preview messages · ")+messages.length}),
        A.jsx("div",{children:messages.map((message,i)=>A.jsxs("p",{dir:"auto",children:[
          A.jsx("strong",{children:message.label}),"\n",message.text,
        ]},i))}),
      ]}),
    ]}),
    list.map((row,i)=>A.jsxs("div",{className:"ki-packet-row",children:[
      A.jsxs("label",{children:[
        A.jsx("input",{type:"checkbox",disabled:!!row.missing,checked:row.include,onChange:e=>change(i,{include:e.target.checked})}),
        A.jsx("span",{children:row.label}),
      ]}),
      row.missing ? A.jsx("small",{children:zh?"找不到该项目":"Missing from this chat"}) :
        A.jsx("small",{children:kiCardLabels[row.name][zh?1:0]}),
      row.duplicate && A.jsx("small",{className:"ki-packet-excerpt",dir:"auto",children:kiPacketExcerpt(row)}),
      row.view && A.jsxs("select",{"aria-label":(zh?"导出行 · ":"Rows for ")+row.label,value:row.range,onChange:e=>change(i,{range:e.target.value}),children:[
        (!!row.view.selectedRows?.length || row.range === "selected") && A.jsx("option",{value:"selected",children:(zh?"已选行 · ":"Selected rows · ")+(row.view.selectedRows?.length || 0)}),
        A.jsx("option",{value:"view",children:(zh?"匹配行 · ":"Matching rows · ")+row.view.rows.length}),
        A.jsx("option",{value:"all",children:(zh?"所有行 · ":"All rows · ")+row.full.rows.length}),
      ]}),
      row.name==="create_document" && A.jsxs("select",{"aria-label":(zh?"文档版本 · ":"Edition of ")+row.label,value:row.edition||"current",onChange:e=>change(i,{edition:e.target.value}),children:[
        A.jsx("option",{value:"current",children:(zh?"当前版本 · ":"Current revision · ")+row.revision}),
        row.doc && A.jsx("option",{value:"original",children:zh?"原文":"Original"}),
        row.doc?.versions.map((v,j)=>A.jsx("option",{value:String(j),children:v.name},j)),
      ]}),
    ]},row.id)),
    !list.length && A.jsx("p",{children:zh?"此处没有可导出的卡片。":"No earlier cards to export in this chat."}),
    A.jsxs("div",{className:"ki-writing-actions",children:[
      A.jsx("button",{type:"button",onClick:refresh,children:zh?"刷新预览":"Refresh preview"}),
      A.jsx("button",{className:"ki-writing-primary",type:"button",disabled:!count,onClick:download,children:(zh?"下载资料包":"Download packet")+" ("+count+")"}),
    ]}),
    A.jsx("div",{role:"status",children:notice}),
  ]});
}
