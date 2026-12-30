var pc = `pages/sidepanel.html`;
async function configurePanel() {
  if (chrome.sidePanel) {
    try {
      await chrome.sidePanel.setOptions({
        path: pc,
        enabled: !0,
      });
    } catch {}
    try {
      await chrome.sidePanel.setPanelBehavior({
        openPanelOnActionClick: !0,
      });
    } catch (e) {
      console.warn(`[sidepanel] setPanelBehavior failed:`, e);
    }
  }
}
async function vc(e) {
  try {
    return (
      await chrome.sidePanel.open({
        windowId: e,
      }),
      !0
    );
  } catch (r) {
    console.warn(`[sidepanel] open failed for window`, e, r);
    return !1;
  }
}
