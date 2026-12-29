module.exports = function patchKeptDrafts(panel, swap) {
  function change(from, to) { panel = swap(panel, from, to); }
  change("function PI(){", `function PI(){
    const kiSubmittedDraft=_.useRef(null),kiNoteSend=_.useRef(null),kiPlusSpace=_.useRef(null);`);
  change("n=(await chrome.storage.session.get(t))[t];return n?FM(n):null",
    "n=(await chrome.storage.session.get(t))[t];return n?FM(n):await kiReadDraftView(e)");
  // Reuse the initial view's loading state on chat switches. Otherwise the
  // new editor accepts typing that its still-pending draft read will erase.
  // The outgoing chat was already saved explicitly before switching.
  change("gi.current=null,Xr.current=!1,Zr.current=!1,dA(i,s)",
    "clearTimeout(_i.current),gi.current=null,Xr.current=!1,Zr.current=!1,$r(!1),dA(i,s)");
  change("zM(e).then(e=>{gi.current=e,hi(e??FM(null))})",
    "zM(e).then(view=>{if(qr.current!==e)return;gi.current=view;hi(view??FM(null))})");
  change("zM(e).then(e=>{gi.current=e,hi(e,!0)})",
    "zM(e).then(view=>{if(qr.current!==e)return;gi.current=view;hi(view,!0)})");
  change("let kiTray=D.filter(", `const kiDraft=kiUseKeptDraft({
    session:Hr,text:n,files:D,timeline:e,change:ha,setFiles:O,ready:!!Hr&&Qr&&!yn,lang:C,pending:kiSubmittedDraft
  });
  kiNoteSend.current=kiDraft.submitting;
  let kiTray=D.filter(`);
  change('r(``),O([]),Qi(e,o,t)', 'kiNoteSend.current(e),r(``),O([]),Qi(e,o,t)');
  change('kiAddItems({query:Ia.query,P,lang:C,tabs:h.length,full:kiTray.length>=6})',
    'kiAddItems({query:Ia.query,P,lang:C,tabs:h.length,full:kiTray.length>=6,canKeep:Hr&&((qF(n,Ia)?.next||"").replaceAll("\\uFFFC","").trim()||D.some(file=>file.fileName))})');
  // The plus button can insert a separating space before its slash. Remove
  // that space only if it was added by this exact menu invocation.
  change('i=e+r.length;ha(`${t}${r}${n.slice(e)}`,i)',
    'i=e+r.length;kiPlusSpace.current=r.length===2?{start:e,original:n}:null;ha(`${t}${r}${n.slice(e)}`,i)');
  change('if(e.ki===`clip`)', `if(e.ki==="keep"){
    const pad=kiPlusSpace.current;
    if(pad && r.caret===pad.start+1 && r.next.slice(0,pad.start)+r.next.slice(r.caret)===pad.original) {
      r.next=pad.original;r.caret--;
    }
    kiPlusSpace.current=null;
    ha(r.next,r.caret);void kiDraft.keep(r.next);Er.current?.focus();return
  }if(e.ki==="clip")`);
  change('children:e.ki?(0,A.jsx)(`span`,{className:`wb-composer-glyph wb-composer-glyph--`+e.ki})',
    'children:e.ki==="keep"?kiSvg("M3 2h8v10L7 9l-4 3z",15):e.ki?(0,A.jsx)(`span`,{className:`wb-composer-glyph wb-composer-glyph--`+e.ki})');
  change('onDragOver:Ca,onDrop:Sa,children:[(0,A.jsx)(KiAttachmentFailures,',
    'onDragOver:Ca,onDrop:Sa,children:[kiDraft.notice,(0,A.jsx)(KiAttachmentFailures,');
  change('Un,{language:C,currentChatId:Hr,onOpen:Ui','Un,{language:C,currentChatId:Hr,composer:kiDraft,onOpen:Ui');
  return panel;
};
