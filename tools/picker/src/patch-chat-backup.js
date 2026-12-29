const fs = require("node:fs"), path = require("node:path");

module.exports = function patchBackup(worker, swap) {
  const source = fs.readFileSync(path.join(__dirname, "ki-archive-worker.js"), "utf8");
  worker = swap(worker, "async function YL(){", source + "\nchrome.runtime.onConnect.addListener(kiHistorySearchPort);\nasync function YL(){");
  worker = swap(worker, "chatId:e.chatId,title:e.title??e.preview??``,preview:e.preview??``,lastActiveAt:e.lastActiveAt??0",
    "chatId:e.chatId,title:e.title??e.preview??``,preview:e.preview??``,lastActiveAt:e.lastActiveAt??0,...e.archived?{archived:true,archiveSource:e.archiveSource,documentCount:e.documentCount}:{}");
  worker = swap(worker, "async function YL(){return Lk(await WL(),await GL())}", "async function YL(){return kiHistoryWithWriting()}");
  worker = swap(worker, 'case`HISTORY_LIST`:case`HISTORY_OPEN`:', `case "KI_CHAT_BACKUP":
    if (!kiChatPanelSender(t)) { n({error:"forbidden"});break }
    n(await kiRunBackup(e));break;
    case "HISTORY_LIST":case "HISTORY_OPEN":`);
  worker = swap(worker, 'async function $L(e){if(YI(),', 'async function $L(e){if((await Tk(e))?.archived)return{status:"missing"};if(YI(),');
  return swap(worker, 'await MI(e),await xk(e)}async function ZL(',
    'await MI(e),await xk(e),await chrome.storage.local.remove("ki_kept_draft:"+e)}async function ZL(');
};
