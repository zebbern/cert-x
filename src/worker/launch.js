async function resumeRecordingState() {
  await removeLegacyChatCache();
  await pruneRecordingData();
  const review = await readRecordingReview();
  if (review?.status === "distilling") {
    await saveRecordingReview({...review, status: "distill_failed"});
  }
  const recording = await readRecordingState();
  if (recording) await restoreRecordingBytes(recording.sessionName);
}

async function restoreChats() {
  await removeClosedTabGroupBindings().catch(() => []);
  await sweepOrphanChats();
  await recoverChatHistory();
}

function retireLegacySettings() {
  void removeObsoleteProvider();
  void chrome.storage.local.remove([
    "sidepanel_settings", "sidepanel_last_model", "dev_mode_activated",
    "selection_card_mode", "wb_onboarding_pending", "wb_onboarding_shown_version",
  ]);
}

function startExtension() {
  initializeBrowserEvents();
  initializeLanguage();
  registerRecorder();
  subscribeToRunUpdates();
  chrome.runtime.onConnect.addListener(port => {
    if (port.name === "sidepanel-mirror") connectPanelMirror(port);
  });
  void resumeRecordingState();
  void restoreChats();
  loadSelectionToolbar();
  registerSelectionMenu();
  registerSelectionCards();
  registerPanelCommands();
  chrome.runtime.onInstalled.addListener(retireLegacySettings);
  configurePanel();
  configureWelcomePopup();

  chrome.tabGroups?.onRemoved.addListener(group => void onTabGroupRemoved(group));
  chrome.tabs.onRemoved.addListener(tabId => void onTabRemoved(tabId));
  chrome.tabs.onReplaced.addListener((added, removed) => void replaceSessionTab(removed, added));
  chrome.tabs.onUpdated.addListener(async (tabId, change) => {
    if (change.groupId == null) return;
    const session = await readTabBinding(tabId);
    if (session?.bindingPersisted) await removeTabBinding(tabId);
  });

  XB.start();
  chrome.alarms.onAlarm.addListener(alarm => {
    if (XB.isReconcileAlarm(alarm.name)) XB.reconcile();
  });
  chrome.runtime.onMessage.addListener(onExtensionRequest);
}

startExtension();
