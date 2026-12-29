const fs = require("node:fs"), path = require("node:path");

module.exports = function patchReadingContract(worker, swap) {
  const patch = (before,after) => { worker = swap(worker,before,after); };
  const source = fs.readFileSync(path.join(__dirname,"ki-reading-contract.js"),"utf8");
  // Only the ordinary main chat has presentation cards. Adapt arguments
  // before its existing policy wrappers receive their input.
  patch("function kP(e,t,n){",source+"\nfunction kP(e,t,n,kiChatReader){");
  patch(":kP(i,a,e)),...kiMcpToolDefs",":kP(i,a,e,!!kiCards.length)),...kiMcpToolDefs");
  patch("const kiCards=kiPresentationTools(i,e);return kiPolicyTools(",
    "const kiCards=kiPresentationTools(i,e);return (kiCards.length?kiChatReaderCatalog:kiPolicyTools)(");
  // Both provider formats enter this loop after argument decoding. Reuse
  // the native scheduler and its cancellation and ordered result handling.
  patch("function TM(e,t){return e.kind===",
    'function TM(e,t){if(e.kind==="chat-page"||t.kind==="chat-page")return kiPageConflict(e,t);return e.kind===');
  patch("let n=t.toolCalls.map(t=>WM(e,t)),r=new LM,i=[],a=!1;try{",
    "let n=t.toolCalls.map(t=>WM(e,t)),r=new LM,i=[],a=!1;kiPlanChatReads(n,i);try{");
  const range = 'if(o&&(typeof a.tab!=\x60number\x60||!Number.isInteger(a.tab)||a.tab<1||a.tab>2147483647))';
  patch(range, 'if(o&&kiChatReader){const issue=kiTabIssue(a.tab);if(issue)return{output:"Tool "+e+" failed: "+issue,isError:true}}else '+range);

  // Keep the current text collector, permission path, frame handling and
  // pagination. Distinguish scan coverage from a changing document.
  patch('o._tabId=u),f!==void 0&&(o._payloads=f)', 'o._tabId=u),kiChatReader&&e==="read_page"&&(o._kiReading=true),f!==void 0&&(o._payloads=f)');
  patch('expression:Ir(u),returnByValue:!0,awaitPromise:!0',
    'expression:e._kiReading?"("+kiCheckPageRead.toString()+")(()=>"+Ir(u)+")":Ir(u),returnByValue:!0,awaitPromise:!0');
  patch("if(f.startOutOfRange)return{text:Lr(", "if(f.startOutOfRange)return kiReadingStatus({freshness:f.freshness,text:Lr(");
  patch('chars). Nothing left to read.\x60};let p;', 'chars). Nothing left to read.\x60});let p;');
  patch('{text:Lr(f.text,l),complete:f.complete', 'kiReadingStatus({freshness:f.freshness,buttonLabel:f.buttonLabel,text:Lr(f.text,l),complete:f.complete');
  patch('...p===void 0?{}:{note:p}}}async readPdfFrame','...p===void 0?{}:{note:p}})}async readPdfFrame');
  return worker;
};
