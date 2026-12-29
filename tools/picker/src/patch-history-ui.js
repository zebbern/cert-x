const fs = require("node:fs"), path = require("node:path");

module.exports = function patchHistoryUI(panel, swap, replaceSpan) {
  const source = fs.readFileSync(path.join(__dirname, "ki-history-ui.js"), "utf8");
  // Retire the three private list, delete and rename wrappers which swallowed
  // rejected writes and made unavailable history look like an empty account.
  panel = replaceSpan(panel, "async function dn(){", "async function fn(e){");
  panel = replaceSpan(panel, "async function pn(e){", "async function hn(e){");
  // Queue a jump only after the existing new-task/discard dialog is accepted.
  panel = swap(panel, 'Hi=(0,_.useCallback)(async e=>{let t=await fn(e.chatId)',
    'kiShowHistoryHit=kiUseHistoryJump(Hr,Qr&&jn.kind===`composer`,e),Hi=(0,_.useCallback)(async e=>{let t=await fn(e.chatId)');
  panel = swap(panel, 'Ue(!1),t===`resumed`&&zi(e.chatId)',
    'Ue(!1),kiShowHistoryHit(t===`missing`?null:e),t===`resumed`&&zi(e.chatId)');
  panel = swap(panel, 'e.chatId===qr.current?Ue(!1):Bi===',
    'e.chatId===qr.current?(kiShowHistoryHit(e),Ue(!1)):Bi===');
  return replaceSpan(panel, "function Un({language:e,currentChatId:t,onOpen:n,onClose:r})",
    "function Wn(e)", source + "\n");
};
