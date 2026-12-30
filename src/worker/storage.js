var Me = 0.9;
function Ne(e) {
  const t = e instanceof Error ? e.message : String(e);
  return /quota/i.test(t);
}
var Pe = false;
var Fe = null;
function Ie(e) {
  Fe = e;
}
function Le() {
  return Pe;
}
function reportStorageQuota() {
  if (!Pe) {
    Pe = true;
    Fe?.(true);
  }
}
function ze() {
  if (Pe) {
    Pe = false;
    Fe?.(false);
  }
}
function Be(e) {
  if (Ne(e) && (reportStorageQuota(), !Fe))
    try {
      chrome.runtime
        .sendMessage({
          type: "STORAGE_QUOTA_REPORT",
        })
        .catch(() => undefined);
    } catch {}
}
async function Ve() {
  if (Pe)
    try {
      if ((await chrome.storage.session.getBytesInUse(null)) < chrome.storage.session.QUOTA_BYTES * 0.9) {
        ze();
      }
    } catch {}
}
