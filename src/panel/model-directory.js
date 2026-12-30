const panelModels = createModelSettings(chrome.storage);
const {
  preferred: AA,
  onDefaultChange: onDefaultModelChange,
  choose: saveChatModel,
  thinking: VA,
  setThinking: saveThinking,
  onThinkingChange,
} = panelModels;
const kiPanelModels = createModelDiscovery({
  store: panelModels.store,
  cached: panelModels.cached,
  report: recordProviderFailure,
});
