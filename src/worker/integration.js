const { kiPresentationChat, kiPresentationTools, kiPresentationPrompt, kiAnswerInChat } =
  createPresentationTools({
    context: (id) => kiContextFor(id),
    available: (tools, id) => kiPolicyTools(tools, id),
    ready(id, toolCallId) {
      const chat = UI.get(id);
      if (chat && !chat.discarded)
        Q(chat, {
          type: "ki_card_ready",
          toolCallId,
        });
    },
    clearAnswer: (key) => chrome.storage.session.remove(key).catch(() => {}),
  });
const kiBrowserAgentResult = createBrowserResultFormatter({
  saveOutput: kiWorkspaceOutput,
  browseReady: () => kiBrowseReady(),
});
var kiBrowserChrome = globalThis.certXBrowserChrome || chrome;
