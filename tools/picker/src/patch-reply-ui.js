const fs = require("node:fs"), path = require("node:path");

module.exports = function patchReplyUI(panel, swap, replaceSpan) {
  const change = (from, to) => { panel = swap(panel, from, to); };
  const span = (from, until, to) => { panel = replaceSpan(panel, from, until, to); };
  const source = ["ki-reply-boundary.js", "ki-reply-ui.js"]
    .map(name => fs.readFileSync(path.join(__dirname, name), "utf8")).join("\n");
  change("function PI(){", source + "\nfunction PI(){");
  change('}),i]})}function fO(e){let t=new Map,n;',
    '}),["assistant","user","chat-card"].includes(e.kind)?A.jsx(KiReplyBoundary,{item:e,lang:r,children:i}):i]})}function fO(e){let t=new Map,n;');

  span('function pC({children:e,language:t})', 'var mC={p:({children:e})', '');
  change('pre:({children:e})=>(0,A.jsx)(pC,{children:e})', 'pre:KiCodeBlock');
  change('table:({children:e})=>(0,A.jsx)(`div`,{className:`wb-rt-tablewrap`,children:',
    'table:({children:e})=>(0,A.jsx)(KiOverflow,{lang:m(),children:');

  // Keep the original message rendering and its Export action.
  span('turnId:a,onStartTurnSelect:o}){let s=r??m()', 'let g=xC(e,t),v=t||g.length<e.length;',
    'turnId:a,onStartTurnSelect:o,cutOff}){let s=r??m(),c=(e,t)=>f(s,e,t);');
  span('className:`wb-feedback`,children:[(0,A.jsx', 'a&&o&&(0,A.jsxs)(`button`,{type:`button`,onClick:()=>o(a)',
    'className:"wb-feedback",children:[(0,A.jsx)(KiReplyCopy,{kind:"message",lang:s,getText:()=>cutOff?"> "+c("run.truncatedLength")+"\\n\\n"+e:e}),');
  change('b=fO(e),x=pO(e),S=new Set(', 'b=fO(e),x=pO(e),kiCutOff=kiCutOffReplies(e),S=new Set(');
  change('b.get(e.item.id),x)},e.item.id)', 'b.get(e.item.id),x,kiCutOff.has(e.item.id))},e.item.id)');
  change('function hO(e,t,n,r,i,a,o,s,c,l,d,f,p){', 'function hO(e,t,n,r,i,a,o,s,c,l,d,f,p,cutOff){');
  change('turnId:f,onStartTurnSelect:d});case`reasoning`', 'turnId:f,onStartTurnSelect:d,cutOff});case`reasoning`');

  // A cut-off turn is still selectable. Mark it in the existing Markdown
  // serializer so both clipboard representations and the download agree.
  change('function Kw(e,t){let n=[];', 'function Kw(e,t){let n=[],cutOff=kiCutOffReplies(e);');
  change('e&&n[n.length-1]?.answers.push(e)}let r=n[n.length-1]',
    'e&&n[n.length-1]?.answers.push(e);if(n.length&&cutOff.has(t.id))n[n.length-1].cutOff=true}let r=n[n.length-1]');
  change('d=e=>({source:c(`export.source`)', 'd=e=>({cutOff:c("run.truncatedLength"),source:c(`export.source`)');
  change('n&&n!==r&&i.push(n);for(let n of e.user.attachments', 'if(e.cutOff)i.push("> "+t.cutOff);n&&n!==r&&i.push(n);for(let n of e.user.attachments');
  span('p=async()=>{if(l.length===0)return i(`error`,c(`turnSelect.empty`))', 'm=async()=>{if(l.length===0)return i(`error`,c(`turnSelect.empty`))', '');
  span(',o=new Blob([Jw(n,r,d(e))]', '};return(0,A.jsx)(`div`,{className:`wb-composer wb-turn-bar`',
    ';kiRequestMarkdown(Jw(n,r,d(e)),Yw(n,e),i,o)');
  span('(0,A.jsxs)(`button`,{type:`button`,className:`wb-turn-bar-action`,onClick:()=>void p()',
    '(0,A.jsxs)(`button`,{type:`button`,className:`wb-turn-bar-action`,onClick:()=>void m()',
    '(0,A.jsx)(KiReplyCopy,{kind:"turns",lang:o,count:l.length,onToast:i,getText:()=>qw(l,t,d(new Date))},JSON.stringify(l.map(row=>row.id))),');
  return panel;
};
