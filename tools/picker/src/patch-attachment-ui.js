const fs = require("node:fs"), path = require("node:path");

module.exports = function patchAttachmentUI(panel, swap, replaceSpan) {
  const source = ["ki-attachments.js", "ki-attachments-pdf.js"].map(name =>
    fs.readFileSync(path.join(__dirname, name), "utf8")).join("\n");
  const change = (from, to) => { panel = swap(panel, from, to); };
  change("function PI(){", source + "\nfunction PI(){");
  // Keep the existing file validation, size limits and ordinary file format.
  change('".pdf":e=>h(()=>import(`./pdf-D8moGJ91.js`).then(t=>t.extractPdf(e)),__vite__mapDeps([8,9]))', '".pdf":kiExtractPdf');
  change("async function MF(e,t=bF){", "async function MF(e,t=bF,kiRead){");
  change("try{n=await r(e)}catch(t){throw t instanceof gF", "try{n=await kiReadDocument(e,r,kiRead)}catch(t){throw kiTransientFileError(t)||t instanceof gF");
  change("return jF(e,n)}if(e.size>2097152)", "return n?.kiPdf?{...jF(e,n.text),kiPdf:n.kiPdf}:jF(e,n)}if(e.size>2097152)");
  change('kind:`file`,fileName:n.fileName,mimeType:n.mimeType,fileSize:n.fileSize,text:e??void 0',
    'kind:`file`,kiPdf:n.kiPdf,fileName:n.fileName,mimeType:n.mimeType,fileSize:n.fileSize,text:e??void 0');
  change('kind:`file`,fileName:t.fileName,mimeType:t.mimeType,fileSize:t.fileSize,status:t.status}',
    'kind:`file`,kiPdf:t.kiPdf,fileName:t.fileName,mimeType:t.mimeType,fileSize:t.fileSize,status:t.status}');
  change("function eO({fileName:e,fileSize:t,", "function eO({kiReview,fileName:e,fileSize:t,");
  change("r]}):(o||s)&&(0,A.jsxs)(`span`,{className:`wb-file-card-meta`", "r]}):kiReview||(o||s)&&(0,A.jsxs)(`span`,{className:`wb-file-card-meta`");
  change('parsingText:P(`attach.parsing`),onRemove:()=>ya(e.id)',
    'kiReview:e.kiPdf&&A.jsx(KiPdfReview,{item:e,lang:C,onPageImage:kiPageImage}),' +
    'parsingText:e.kiProgress?kiPdfProgress(e.kiProgress,C):P(`attach.parsing`),onRemove:()=>ya(e.id)');
  // File-size errors preformat their message in the current language. Keep the
  // same formatter available for the other language while building the draft.
  change('let a=m();super(r===`bytes`?f(a,`attach.tooLargeBytes`', 'const describe=a=>r===`bytes`?f(a,`attach.tooLargeBytes`');
  change('})),this.fileName=e,this.name=`FileTooLargeError`', '});super(describe(m()));this.describe=describe,this.fileName=e,this.name=`FileTooLargeError`');
  change('t instanceof yF?t.message:t instanceof vF?', 't instanceof yF?t.describe(e):t instanceof vF?');
  panel = replaceSpan(panel, 'let va=(0,_.useCallback)(async e=>{if(e.length===0)return;', ',ya=(0,_.useCallback)(e=>{ii(e)',
    'let kiTray=D.filter(item=>item.status!=="error"),kiFailed=D.filter(item=>item.status==="error"),' +
    'kiPageImage=kiTray.length<6?file=>va([file],undefined,true):null,' +
    'va=(0,_.useCallback)((files,retryId,pageImage)=>{' +
    'if(!files.length)return;if(yn?.kind==="compact"){k(f(C,"notice.slashNoAttachment"));return}' +
    'k(null);return kiAddFiles(files,retryId,{pageImage,ready:ei.current.pending,used:kiTray.length,session:qr,removed:ne,previews:ri,release:ii,' +
    'stage:(id,original)=>ai.stageOriginal(id,original),update:O})},[C,kiTray.length,yn,ii,ai])');
  change('full:D.length>=6', 'full:kiTray.length>=6');

  // Save only the name and explanation for failed or interrupted files. Never
  // restore a stale preview URL, or load missing bytes as a sendable attachment.
  change('i=t.pending.map(t=>t.kind===`image`&&t.imageUrl?',
    'i=t.pending.map(t=>t.status==="error"||t.status==="parsing"?kiPendingFile(t):t.kind===`image`&&t.imageUrl?');
  change('for(let n of e)if(n.kind===`image`){let e=await lN(t,n.id);',
    'for(let n of e)if(n.status==="error"||n.status==="parsing")r.push(kiPendingFile(n));else if(n.kind===`image`){let e=await lN(t,n.id);');
  for (const kind of ["file", "image"]) {
    const read = 'if(n.kind===`' + kind + '`){let e=await lN(t,n.id);';
    change(read, read + 'if(e===null){r.push(kiPendingFile(n));continue}');
  }

  // Enter and the ordinary Send button require a fully ready tray. The explicit
  // partial-send action uses the same composer submission path for ready files.
  change('N=(0,_.useCallback)(()=>{let e=n.trim(),t=In(n).trim();if(D.some(e=>e.status===`parsing`))return;let o=D.map(',
    'N=(0,_.useCallback)((skipFailed=false)=>{let e=n.trim(),t=In(n).trim(),files=kiFilesForSend(D,skipFailed);if(!files)return;let o=files.map(');
  change('disabled:!Oa||er||D.some(e=>e.status===`parsing`)||n.trim().length===0&&D.length===0&&!yn,',
    'disabled:!Oa||er||!kiFilesForSend(D,false)||n.trim().length===0&&D.length===0&&!yn,');
  change('onDragOver:Ca,onDrop:Sa,children:[D.length>0&&',
    'onDragOver:Ca,onDrop:Sa,children:[(0,A.jsx)(KiAttachmentFailures,{failed:kiFailed,lang:C,onRemove:ya,onPageImage:kiPageImage,' +
    'onRetry:item=>va([item.retryFile],item.id,item.pageImage),onSkip:kiFailed.length&&!de&&Oa&&!er&&(n.trim()||kiTray.length)&&kiFilesForSend(D,true)?()=>N(true):null}),' +
    'kiTray.length>0&&');
  change('ref:re,onScroll:se,children:D.map(', 'ref:re,onScroll:se,children:kiTray.map(');
  return panel;
};
