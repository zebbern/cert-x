const fs = require("node:fs"), path = require("node:path");

module.exports = function patchReadingReferences(panel, swap, replaceSpan) {
  const change = (before, after) => { panel = swap(panel, before, after); };
  const source = fs.readFileSync(path.join(__dirname, "ki-tab-references.js"), "utf8");
  change("function PI(){", source + "\nfunction PI(){");
  change("[x,S]=(0,_.useState)(0),[C,w]", "[x,S]=(0,_.useState)(null),[C,w]");
  change("fa=da.length>0?Math.min(x,da.length-1):0", "fa=kiReferenceIndex(da,x)");
  change("b(!0),S(0)},ma=t=>{if(da.length>0)", "b(!0),S(null)},ma=t=>{if(ua&&!v&&!yn)");
  change("S(t=>(t+e+da.length)%da.length)", "da.length&&S(da[fa<0?(e>0?0:da.length-1):(fa+e+da.length)%da.length].id)");
  change("Sn(0),S(0)},_a=", "Sn(0),S(null)},_a=");
  panel = replaceSpan(panel, 'da.length>0&&(0,A.jsxs)(`div`,{ref:Tn,className:`wb-tab-mention-menu`',
    'za.length>0&&(0,A.jsxs)(`div`,{ref:wn,className:`wb-command-menu`',
    `ua&&!v&&!yn&&A.jsx(KiTabMenu,{rows:da,tabs:h,current:fa,pick:pa,focus:S,selected:i,query:ua.query,lang:C,menu:Tn,
      clear:()=>{const caret=ua.start+1;ha(n.slice(0,caret)+n.slice(ua.end),caret);requestAnimationFrame(()=>{Er.current?.setCaret(caret);Er.current?.focus()})}}),`);
  // A chip represents the page the reader picked, even if its tab changes.
  // Replacing it or keeping the original link is an explicit composer edit.
  change("g(o),a(e=>{let t=e.map(e=>o.find(t=>t.id===e.id)??e).filter(e=>o.some(t=>t.id===e.id));for(let e of t)m.current.set(e.id,e);return t})","g(o)");
  change("chrome.tabs.onRemoved.addListener(n),()=>{chrome.tabs.onActivated.removeListener(e),chrome.tabs.onUpdated.removeListener(t),chrome.tabs.onRemoved.removeListener(n)}},[Ar,Pr])",
    "chrome.tabs.onRemoved.addListener(n),chrome.tabs.onMoved.addListener(n),()=>{chrome.tabs.onActivated.removeListener(e),chrome.tabs.onUpdated.removeListener(t),chrome.tabs.onRemoved.removeListener(n),chrome.tabs.onMoved.removeListener(n)}},[Ar,Pr])");
  change('r.dataset.mentionId=String(e.id),r.title=e.title;', 'r.dataset.mentionId=String(e.id),r.title=kiReferenceLabel(e);');
  change('s.textContent=e.title,r.appendChild(s),r}function dI', 's.textContent=e.title,kiChipReview(s,e),r.appendChild(s),r}function dI');
  change('className:`wb-msg-tab-chip`,title:e.title,children:', 'className:`wb-msg-tab-chip`,title:kiReferenceLabel(e),children:');
  change('className:`wb-msg-tab-chip-label`,children:e.title})]})}function oO',
    'className:`wb-msg-tab-chip-label`,children:kiArticleUrl(e.url)?A.jsx("a",{className:"ki-tab-anchor",href:e.url,target:"_blank",rel:"noopener noreferrer",onClick:event=>kiReadingBookmark(event.currentTarget),children:e.title}):e.title})]})}function oO');
  change("A.jsx(KiReadingReturn,{lang:C}),",`A.jsx(KiReadingReturn,{lang:C}),!!i.length&&A.jsx(KiReferenceReview,{
    selected:i,tabs:h,lang:C,useCurrent:(at,tab)=>{m.current.set(tab.id,tab);a(old=>old.map((t,j)=>j===at?tab:t))},
    keepLink:(at,tab)=>{const next=kiReferenceAsText(n,at,tab);if(!next)return;
      m.current.delete(tab.id);a(old=>old.filter((_,j)=>j!==at));ha(next.text,next.caret,i.filter((_,j)=>j!==at).map(t=>t.id))}
  }),`);
  change("return n&&kD(n.text,t.text)?e:[...e.filter", "return n&&kiSameQuotation(n,t)?e:[...e.filter");
  change("return r&&kD(r.text,t.text)?e.map", "return r&&kiSameQuotation(r,t)?e.map");
  change("e.pinned===!0&&kD(e.text,t.text)", "e.pinned===!0&&kiSameQuotation(e,t)");
  change("e.pinned===!0||!kD(e.text,t.text)", "e.pinned===!0||!kiSameQuotation(e,t)");
  change("MD(e,{card:l,text:n})", "MD(e,{card:l,text:n,url:i})");
  change("kr.current=t?{tabId:n.tab.id,text:t}:null", "kr.current=t?{tabId:n.tab.id,text:t,url:i}:null");
  change("t&&t.tabId===Or.current?t.text:null;O(t=>ND(t,e,n))", "t&&t.tabId===Or.current?t:null;O(t=>ND(t,e,n))");
  change("r.pinned?n&&kD(r.text,n)?", "r.pinned?n&&kiSameQuotation(r,n)?");
  change('className:`wb-att-quote-row`,children:(0,A.jsx)(rO,{text:e.text??``,sourceLabel:OD(e.source),favIconUrl:e.source?.favIconUrl})',
    'className:`wb-att-quote-row`,children:A.jsx(KiQuotedSource,{item:e,lang:c})');
  change('sourceLabel:OD(e.source),favIconUrl:e.source?.favIconUrl,pinned:', 'sourceLabel:kiReferencePath(e.source)||OD(e.source),favIconUrl:e.source?.favIconUrl,pinned:');
  return panel;
};
