// Local diagnostics are shared by the panel and worker. The stored format
// is also used by the model recovery UI. Don't copy provider responses here.
export async function recordProviderFailure(event) {
  const key = "diag:failures";
  try {
    const row = {...event, ts:Date.now(), extVersion:chrome.runtime.getManifest().version};
    const saved = (await chrome.storage.local.get(key))[key];
    const history = Array.isArray(saved) ? saved : [];
    // Keep the existing rolling window of the last 50 failures.
    await chrome.storage.local.set({[key]:[...history,row].slice(-50)});
  } catch {
    // Diagnostics must not replace the original provider failure.
  }
}
