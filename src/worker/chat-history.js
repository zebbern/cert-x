// Keep the historical owner ID so old profiles can still open their chats.
async function WL() {
  try {
    const { userId } = (await chrome.storage.local.get("agentgw.session"))["agentgw.session"] || {};
    return typeof userId === "string" ? userId : "";
  } catch {
    return "";
  }
}
async function GL() {
  const active = await activeSessionIds();
  for (const [chatId, run] of UI) {
    if (run.running || run.ports.size > 0) active.add(chatId);
  }
  return active;
}
async function pruneChatHistory() {
  try {
    await chatHistory.prune(await WL(), await GL());
  } catch (e) {
    console.warn("[history] retention failed", e);
  }
}
async function archiveClosedChat(chatId) {
  try {
    await flushTranscript(chatId);
    await chatHistory.archive(chatId, await WL(), await GL());
  } catch (t) {
    console.warn("[history] archive failed", chatId, t);
  }
}
async function recoverChatHistory() {
  try {
    ensureChatStore();
    const owner = await WL();
    if (owner) await chatHistory.recover(owner, await GL());
  } catch (e) {
    console.warn("[history] housekeeping failed", e);
  }
}
