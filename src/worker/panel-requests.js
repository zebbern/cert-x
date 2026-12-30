// Claim only this entry point's messages. Other listeners handle recording,
// provider settings, the page toolbar and the installed service adapters.
const panelRequests = {
  async KI_NATIVE_DIALOG_STATE({session}) {
    if (!openPageDialogs.size || !UI.has(session)) return {dialogs: []};
    const {dialogs = []} = await getBrowserContext(session, true);
    return {dialogs};
  },
  KI_CHAT_CHOICE: message => kiAnswerInChat(message),
  KI_CHAT_BACKUP: message => kiRunBackup(message),
  async KI_SAVED_PROMPT(message) {
    return {value: await kiPromptRequest(message)};
  },
};

const historyRequests = {
  async HISTORY_LIST() {
    return {entries: await listChatHistory()};
  },
  HISTORY_OPEN: ({chatId}) => openSavedChat(String(chatId)),
  HISTORY_DELETE: ({chatId, action, ids}) => kiChangeHistoryRemoval(String(chatId), action || "now", ids),
  async HISTORY_RENAME({chatId, title}) {
    return {title: await renameSavedChat(String(chatId), String(title ?? ""))};
  },
  async HISTORY_TITLE({chatId}) {
    return {title: await QL(String(chatId))};
  },
};

const extensionRequests = {
  GET_STATUS: () => XB.status(),
  async RECONCILE_NOW(_message, sender) {
    if (sender.id !== chrome.runtime.id || !sender.url?.startsWith(chrome.runtime.getURL(""))) {
      return {error: "forbidden"};
    }
    await XB.reconcile();
    return {connected: XB.isConnected()};
  },
  async SWEEP_ORPHAN_CONVERSATIONS() {
    await sweepOrphanChats();
    return {success: true};
  },
  STORAGE_QUOTA_REPORT() {
    reportStorageQuota();
    return {success: true};
  },
};

function onExtensionRequest(message, sender, respond) {
  const type = message?.type;
  let handlers;
  if (Object.hasOwn(panelRequests, type)) {
    if (!kiChatPanelSender(sender)) {
      respond({error: "forbidden"});
      return false;
    }
    handlers = panelRequests;
  } else if (Object.hasOwn(historyRequests, type)) {
    if (!sender.url?.startsWith(chrome.runtime.getURL(""))) {
      respond({error: "forbidden"});
      return false;
    }
    handlers = historyRequests;
  } else if (Object.hasOwn(extensionRequests, type)) {
    handlers = extensionRequests;
  } else {
    return false;
  }
  Promise.resolve().then(() => handlers[type](message, sender))
    .then(respond, error => respond({error: errorMessage(error)}));
  return true;
}
