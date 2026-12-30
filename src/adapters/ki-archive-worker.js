// The archive reads the same store and replays the same records as the live panel.
const kiDocumentArchive = createChatArchive({
  userId: () => historyOwner(),
  active: () => activeHistoryChats(),
  list: (userId, active) => chatHistory.list(userId, active),
  context: () => kiContextLoad(),
  pending: () => kiPendingHistory(),
  read: id => AI(id),
  replay: records => rI(records),
  insert: (copies,userId) => chatHistory.importCopies(copies,userId),
  get local() { return chrome.storage.local; },
  get runtime() { return chrome.runtime; },
});
const { kiHistoryWithWriting, kiChatPanelSender, kiHistorySearchPort, kiRunBackup } = kiDocumentArchive;
