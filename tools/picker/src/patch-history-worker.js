const fs = require("node:fs"), path = require("node:path");

module.exports = function patchHistoryWorker(worker, swap) {
  const source = fs.readFileSync(path.join(__dirname, "ki-history-worker.js"), "utf8");
  worker = swap(worker, "async function XL(e){", source + "\nasync function XL(e){");
  return swap(worker, '(await XL(String(e.chatId)),n({success:!0}))',
    'n(await kiChangeHistoryRemoval(String(e.chatId),e.action||"now",e.ids))');
};
