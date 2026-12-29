const fs = require("node:fs"), path = require("node:path");

function read(name) {
  return fs.readFileSync(path.join(__dirname, name), "utf8").trim();
}

module.exports = function patchPresentation(panel, worker, swap, replaceSpan) {
  // Keep the same UI identity for a ready preview, a completed card and
  // its replay. A provider step, not a user turn, identifies siblings.
  function cardEvents(source) {
    source = swap(source, 'case`loop_event`:return',
      'case "ki_card_ready":return e.map(row=>row.kind==="tool"&&row.status==="running"&&row.toolCallId===t.toolCallId?{...row,kiCardReady:true}:row);case`loop_event`:return');
    source = swap(source, 'toolCallId:t.toolCallId,name:t.name,args:t.args,status:`running`',
      'toolCallId:t.toolCallId,kiResponseId:t.stepUuid,name:t.name,args:t.args,status:`running`');
    return swap(source,'{...i,status:a?`error`:`success`,output:o,images:s,isError:a,',
      '{...i,kiCardReady:false,...(t.result.note===kiDialogNote?{kiDialog:true}:{}),status:a?`error`:`success`,output:o,images:s,isError:a,');
  }
  panel = cardEvents(panel);
  worker = cardEvents(worker);
  const contract = read("ki-card-contract.js");
  const views = ["ki-chat-cards", "ki-present-data", "ki-present-writing", "ki-present-reading", "ki-passage-ui", "ki-packet"];
  const source = [...views, "ki-writing-store", "ki-writing-library"].map(view => read(view + ".js")).join("\n");
  const css = views.map(view => read(view + ".css")).join("\n");
  panel = swap(panel, "function PI(){", contract + "\n" + source + "\nfunction PI(){");
  // Keep completed displays in the transcript, outside collapsed activity
  // groups. The original timeline stays intact for saving and re-opening.
  panel = swap(panel, "uO,{items:e,running:de,", "uO,{chat:Hr,items:e,running:de,");
  panel = swap(panel, "function uO({items:e,running:t,", "function uO({chat:kiChat,items:e,running:t,");
  panel = swap(panel, "_=nr(g),v=t?mO", "kiSelections=e.flatMap(row=>row.kind==='user'?(row.attachments||[]).filter(file=>file.kind==='selection'):[]),kiTimeline=kiReadingTimeline(e),_=nr((g===e?kiTimeline:kiReadingTimeline(g)).map(kiCardRow)),v=t?mO");
  panel = swap(panel, "children:hO(e.item,y.has(e.item.id)",
    'children:e.item.kind==="browser-dialog"?A.jsx(KiDialogHistory,{item:e.item,lang:p}):e.item.kind==="chat-card"?A.jsx(KiChatCard,{item:e.item,chat:kiChat,lang:p,selections:kiSelections,timeline:kiTimeline},kiChat+":"+e.item.id):hO(e.item,y.has(e.item.id)');
  panel = require("./patch-question-ui")(panel, swap);
  panel = swap(panel, "let Ya=nr?.maxContextTokens", "kiUseReadingComposer(Hr,e,n,D,O,ha,ya,Er,C);let Ya=nr?.maxContextTokens");
  panel = swap(panel, "children:[kiDraft.notice,", 'children:[A.jsx(KiReadingReturn,{lang:C}),D.filter(x=>x.kiRevision).map(x=>A.jsx(KiStagedRevision,{file:x,lang:C},x.id)),kiDraft.notice,');
  panel = swap(panel, "files.map(({status:e,pinnedByCard:t,...n})=>n)", "files.map(({status:e,pinnedByCard:t,kiRevision:localOnly,...n})=>n)");
  panel = swap(panel, "fileSize:t.fileSize,status:t.status}):{id:t.id,kind:t.kind", "fileSize:t.fileSize,status:t.status,kiRevision:t.kiRevision}):{id:t.id,kind:t.kind");
  panel = swap(panel, "fileSize:n.fileSize,text:e??void 0,status:n.status", "fileSize:n.fileSize,text:e??void 0,status:n.status,kiRevision:n.kiRevision");
  panel = require("./patch-reading-references")(panel, swap, replaceSpan);

  worker = swap(worker, "var background=(function(){", "var background=(function(){\n" + contract + "\n" + read("ki-writing-store.js") + "\n" + read("ki-presentation-tools.js") + "\n");
  worker = swap(worker, "return kiPolicyTools([...Object.entries(pP)", "const kiCards=kiPresentationTools(i,e);return kiPolicyTools([...kiCards,...Object.entries(pP)");
  worker = require("./patch-reading-contract")(worker, swap);
  worker = swap(worker, "mF(c.getModelSkillListing())+kiContextPrompt(t)",
    "mF(c.getModelSkillListing())+kiPresentationPrompt(t)+kiContextPrompt(t)");
  worker = swap(worker, 'case "KI_CHAT_BACKUP":',
    'case "KI_CHAT_CHOICE":if(t.id!==chrome.runtime.id || t.url?.split("?")[0]!==chrome.runtime.getURL("pages/sidepanel.html")){n({error:"forbidden"});break}n(kiAnswerInChat(e));break;case "KI_CHAT_BACKUP":');
  // Delete edited local copies only after the transcript removal commits.
  worker = swap(worker, "await vk(t,e),t.objectStore(lk).delete(e),await hk(t)}async function Sk",
    "await vk(t,e),t.objectStore(lk).delete(e),await hk(t),await kiClearWriting(e)}async function Sk");
  worker = require("./patch-native-dialog")(worker, swap);
  return { panel, worker, css };
};
