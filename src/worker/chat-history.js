// Keep the historical owner ID so old profiles can still open their chats.
async function historyOwner() {
  // A failed storage read must stop housekeeping. An absent account is
  // normal and uses the empty owner ID stored by accountless profiles.
  const legacy = (await chrome.storage.local.get("agentgw.session"))["agentgw.session"];
  return typeof legacy?.userId === "string" ? legacy.userId : "";
}
async function activeHistoryChats() {
  const active = await activeSessionIds();
  for (const [chatId, run] of UI) {
    if (run.running || run.ports.size > 0) active.add(chatId);
  }
  return active;
}
async function pruneChatHistory() {
  try {
    await chatHistory.prune(await historyOwner(), await activeHistoryChats());
  } catch (e) {
    console.warn("[history] retention failed", e);
  }
}
async function archiveClosedChat(chatId) {
  try {
    await flushTranscript(chatId);
    await chatHistory.archive(chatId, await historyOwner(), await activeHistoryChats());
  } catch (t) {
    console.warn("[history] archive failed", chatId, t);
  }
}
async function recoverChatHistory() {
  try {
    ensureChatStore();
    await chatHistory.recover(await historyOwner(), await activeHistoryChats());
  } catch (e) {
    console.warn("[history] housekeeping failed", e);
  }
}
