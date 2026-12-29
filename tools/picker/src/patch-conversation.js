const path = require("node:path"), fs = require("node:fs");
const read = name => fs.readFileSync(path.join(__dirname,name+".js"),"utf8");
module.exports = function patchConversation(panel,worker,swap) {
  const change=(from,to)=>{panel=swap(panel,from,to);};
  const patch=(from,to)=>{worker=swap(worker,from,to);};
  change("function PI(){",["ki-chat-helpers","ki-chat-extras","ki-model-feedback","ki-saved-prompts"]
    .map(read).join("\n")+"\nfunction PI(){");
  change('_.StrictMode,{children:(0,A.jsx)(PI,{})', '_.StrictMode,{children:(0,A.jsx)(kiWideId?KiWideReader:PI,{})');
  change('e.windowId!==Ai.current||Mi(e.tabId)', 'e.windowId!==Ai.current||kiReaderTabs.has(e.tabId)||Mi(e.tabId)');
  change("kiUseReadingComposer(Hr,e,n,D,O,ha,ya,Er,C);",
    'kiUseReadingComposer(Hr,e,n,D,O,ha,ya,Er,C);const kiDialogs=kiUseNativeDialogs(Hr),kiExtra=kiUseChatExtras({session:Hr,ready:!!Hr&&Qr&&jn.kind==="composer",items:e,text:n,change:ha,editor:Er,lang:C,models:Yn,current:nr,connections:Gn});');
  change('KiResponseStatus,{running:de===!0,items:e,lang:C},Hr),za.length===0',
    'KiResponseStatus,{running:de===!0,items:e,lang:C,dialogs:kiDialogs},Hr),kiDialogs?.length?A.jsx(KiNativeDialogBanner,{dialogs:kiDialogs,lang:C,running:de===!0}):za.length===0');
  change('kiAddItems({query:Ia.query,P,lang:C,tabs:h.length,', 'kiAddItems({query:Ia.query,P,lang:C,tabs:h.length,canRead:!!Hr&&e.length>0,');
  change('if(e.ki==="keep"){','if(["keep","prompts","dictate","wide"].includes(e.ki)){');
  change('ha(r.next,r.caret);void kiDraft.keep(r.next);Er.current?.focus();return',
    'ha(r.next,r.caret);if(e.ki==="keep"){void kiDraft.keep(r.next);Er.current?.focus()}else kiExtra.show(e.ki);return');
  change('children:e.ki==="keep"?kiSvg(',
    'children:e.ki==="dictate"?kiSvg("M5 3a2 2 0 0 1 4 0v3a2 2 0 0 1-4 0zM2.5 6a4.5 4.5 0 0 0 9 0M7 10.5V13",15):e.ki==="wide"?kiSvg("M8 1h5v5M13 1 6 8M5 2H1v11h11V9",15):e.ki==="keep"||e.ki==="prompts"?kiSvg(');
  change('r&&i&&(0,A.jsx)(\x60div\x60,{className:\x60wb-user-actions\x60,children:(0,A.jsxs)(\x60button\x60,',
    '(r&&i||e.trim()&&!kiWideId)&&A.jsxs("div",{className:"wb-user-actions",children:[A.jsx(KiSavePrompt,{text:e,lang:c}),r&&i&&(0,A.jsxs)(\x60button\x60,');
  change('role:\x60tooltip\x60,children:i})]})}),p!==null&&(0,A.jsx)(bD,',
    'role:\x60tooltip\x60,children:i})]})]}),p!==null&&(0,A.jsx)(bD,');
  change('kiDraft.notice,kiQuestion&&', 'kiExtra.dialog,kiDraft.notice,kiQuestion&&');
  change('A.jsx(component, { data, lang, chat, item, closed, selections, timeline,',
    'A.jsx(component, { data, lang, chat, item, closed, selections, timeline, shareable:!kiWideId,');
  change('footer:(0,A.jsxs)(A.Fragment,{children:[(0,A.jsx)(KiDefaultModel,',
    'footer:A.jsxs(A.Fragment,{children:[A.jsx(KiProviderWindow,{model:nr,lang:C}),(0,A.jsx)(KiDefaultModel,');
  change('ref:Pt,className:\x60wb-composer\x60,children:[(0,A.jsx)(KiModelNotice,',
    'ref:Pt,className:\x60wb-composer\x60,children:[A.jsx(KiProviderWindow,{model:nr,lang:C,warningsOnly:true}),'+
    'A.jsx(KiRetryModel,{items:e,session:Hr,lang:C,models:Yn,current:nr,connections:Gn,busy:de,enabled:!kiTaskContext.effective?.tools?.groups?.ptk,retry:()=>ai.retry()}),A.jsx(KiModelNotice,');
  patch("var background=(function(){", "var background=(function(){\n"+
    ["ki-chat-helpers","ki-prompt-store","ki-conversation-worker"].map(read).join("\n")+"\n");
  // Only the originating panel can acknowledge a quote insertion. The
  // worker's default "unknown type" reply would race the panel's response.
  patch('let r=e?.type;return r===`RECORD_STEP`', 'let r=e?.type;return r==="KI_INSERT_QUOTE"||r===`RECORD_STEP`');
  patch('case "KI_CHAT_BACKUP":', 'case "KI_SAVED_PROMPT":'+
    'if(t.id!==chrome.runtime.id || t.url?.split("?")[0]!==chrome.runtime.getURL("pages/sidepanel.html")){n({error:"forbidden"});break}'+
    'try{n({value:await kiPromptRequest(e)})}catch(error){n({error:error.message})}break;case "KI_CHAT_BACKUP":');
  patch('systemPrompt:r===\x60quick-translate\x60?',
    'systemPrompt:r==="scheduled-writing"?"Write the requested standalone text. You have no access to pages, files or tools.":r===\x60quick-translate\x60?');
  patch("const type = (response.headers && response.headers.get && response.headers.get('content-type'))",
    "void kiCaptureLimits(url,response).catch(()=>{});const type = (response.headers && response.headers.get && response.headers.get('content-type'))");
  patch('chrome.contextMenus.create({id:Fz,title:chrome.runtime.getManifest().name,contexts:[\x60page\x60,',
    'chrome.contextMenus.create({id:"ki-ask-here",title:e==="zh-CN"?"询问 cert-x":"Ask cert-x",contexts:["link","editable"]}),'+
    'chrome.contextMenus.create({id:Fz,title:chrome.runtime.getManifest().name,contexts:[\x60page\x60,');
  patch('if(t?.id==null||t.windowId==null)return;let n=t.id,r=t.windowId,i=()=>{if(e.mediaType===',
    'if(t?.id==null||t.windowId==null)return;if(e.menuItemId==="ki-ask-here"){vc(t.windowId);const text=kiMenuReference(e);'+
    'if(text)void Uz({kind:"selection",tabId:t.id,text,url:t.url,title:t.title,favIconUrl:t.favIconUrl,at:Date.now()});return}let n=t.id,r=t.windowId,i=()=>{if(e.mediaType===');
  return {panel,worker};
};
