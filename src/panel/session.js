const { findChatForTab, readTabSession, bindTab, ensureTabGroup, updateGroupTitle } =
  createChatTabs(chrome, checkQuota);

function isWebPage(e) {
  return e ? e.startsWith("https://") || e.startsWith("http://") : false;
}
function isBlankPage(e) {
  return e ? e === "about:blank" || /^(?:chrome|edge|brave):\/\/(?:newtab|new-tab-page)\/?$/.test(e) : true;
}
function isGroupablePage(e) {
  return e ? !e.startsWith("chrome-extension://") : false;
}
