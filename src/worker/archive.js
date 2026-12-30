chrome.runtime.onConnect.addListener(kiHistorySearchPort);
async function listChatHistory() {
  return kiHistoryWithWriting();
}
