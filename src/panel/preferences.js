const { createPortal, flushSync } = loadPortals();
var defaultApproval = "approve_for_me";
var approvalKey = "sidepanel_approval_mode";
function asApprovalMode(e) {
  return e === "full_access" || e === "approve_for_me" ? e : defaultApproval;
}
async function loadApproval() {
  return asApprovalMode((await chrome.storage.local.get(approvalKey))[approvalKey]);
}
async function saveApproval(e) {
  await chrome.storage.local.set({
    [approvalKey]: e,
  });
}
var initialPinState = {
  pin: null,
  dismissed: false,
  silenced: false,
  ready: false,
  exiting: false,
};
function pinHintReady(e) {
  return e.pin === false && !e.dismissed && !e.silenced && e.ready && !e.exiting;
}
function showPinHint(e) {
  return (e.pin === false && !e.dismissed && !e.silenced && e.ready) || e.exiting;
}
function reducePinHint(e, t) {
  switch (t.type) {
    case "pin-resolved":
      return t.pinned
        ? pinHintReady(e)
          ? {
              ...e,
              pin: true,
              exiting: true,
            }
          : {
              ...e,
              pin: true,
              dismissed: true,
            }
        : {
            ...e,
            pin: false,
          };
    case "silence-resolved":
      return e.silenced
        ? e
        : {
            ...e,
            silenced: t.silenced,
          };
    case "beat-elapsed":
      return e.pin !== false || e.dismissed || e.silenced
        ? e
        : {
            ...e,
            ready: true,
          };
    case "dismiss-requested":
      return pinHintReady(e)
        ? {
            ...e,
            exiting: true,
            dismissed: true,
            silenced: true,
          }
        : {
            ...e,
            dismissed: true,
            silenced: true,
          };
    case "exit-finished":
      return {
        ...e,
        exiting: false,
        dismissed: true,
      };
    case "new-conversation":
      return {
        ...initialPinState,
        pin: e.pin,
        silenced: e.silenced,
      };
  }
}
var pinHintKey = "sidepanel_pin_guide_silenced";
async function isPinHintSilenced() {
  try {
    return (await chrome.storage.local.get(pinHintKey))[pinHintKey] === true;
  } catch {
    return false;
  }
}
async function silencePinHint() {
  try {
    await chrome.storage.local.set({
      [pinHintKey]: true,
    });
  } catch {}
}
async function isPinnedToToolbar() {
  try {
    return (await chrome.action.getUserSettings()).isOnToolbar !== false;
  } catch {
    return true;
  }
}
function onToolbarPinChange(e) {
  const t = chrome.action.onUserSettingsChanged;
  if (!t) return () => {};
  const n = (t) => {
    if (t.isOnToolbar !== undefined) {
      e(t.isOnToolbar);
    }
  };
  t.addListener(n);
  return () => t.removeListener(n);
}
