// Give a keyboard user time to reach Undo. A 10-second window also fits
// within a normal extension worker idle interval. A week in Recently deleted
// lets someone returning after a weekend recover the original chat in place.
const kiHistoryUndoMs = 10000;
const kiHistoryRecoveryMs = 7 * 24 * 60 * 60 * 1000;
const kiHistoryAlarm = "ki_history_purge";
let kiHistoryWrites = Promise.resolve(), kiHistoryTimer;
async function kiPendingHistory() {
  return (await chrome.storage.local.get("ki_history_removals")).ki_history_removals || {};
}
function kiScheduleRemoval(pending) {
  clearTimeout(kiHistoryTimer);
  const deadlines = Object.values(pending);
  const undo = Math.min(...deadlines.filter(Number.isFinite));
  const purge = Math.min(...deadlines.map(value => value.expiresAt ?? value + kiHistoryRecoveryMs));
  if (Number.isFinite(undo)) kiHistoryTimer = setTimeout(kiSweepHistory, Math.max(0, undo - Date.now()));
  // Alarms wake a suspended MV3 worker. Include still-undoable rows in case
  // the worker stops before its short timer fires.
  if (Number.isFinite(purge)) void chrome.alarms.create(kiHistoryAlarm, { when: purge });
  else void chrome.alarms.clear(kiHistoryAlarm);
}
function kiHistoryWrite(fn) {
  const next = kiHistoryWrites.then(async () => {
    const pending = await kiPendingHistory();
    const result = await fn(pending);
    // Replace an existing timer only after the new schedule is durable.
    kiScheduleRemoval(pending);
    return result;
  });
  kiHistoryWrites = next.catch(() => {});
  return next;
}
async function kiFinishRemoval(chatId, pending) {
  try {
    if ((await activeHistoryChats()).has(chatId)) return { error: "active" };
    await XL(chatId);
    return { success: true };
  } catch { return { error: "delete" }; }
  finally {
    if (Object.hasOwn(pending, chatId)) {
      delete pending[chatId];
      await chrome.storage.local.set({ ki_history_removals: pending });
    }
  }
}
function kiChangeHistoryRemoval(chatId, action, ids) {
  return kiHistoryWrite(async pending => {
    if (action === "now") return kiFinishRemoval(chatId, pending);
    if (action === "restore") {
      const selection = ids || [chatId], now = Date.now();
      if (!selection.length || !selection.every(id => pending[id]?.expiresAt > now)) return { error: "expired" };
      for (const id of selection) delete pending[id];
    } else if (action === "undo") {
      if (!(pending[chatId] > Date.now())) return { error: "expired" };
      delete pending[chatId];
    } else if (action === "delay") {
      if (!Object.hasOwn(pending, chatId)) pending[chatId] = Date.now() + kiHistoryUndoMs;
    } else return { error: "action" };
    await chrome.storage.local.set({ ki_history_removals: pending });
    return { success: true };
  });
}
function kiSweepHistory() {
  return kiHistoryWrite(async pending => {
    let changed = false;
    for (const [chatId, deadline] of Object.entries(pending)) {
      if (deadline > Date.now()) continue;
      const expiresAt = deadline.expiresAt ?? deadline + kiHistoryRecoveryMs;
      if (expiresAt > Date.now()) {
        if (!Number.isFinite(deadline)) continue;
        if ((await activeHistoryChats()).has(chatId)) {
          delete pending[chatId];
          chrome.runtime.sendMessage({ type: "KI_HISTORY_REMOVE_FAILED", error: "active" }).catch(() => {});
        } else pending[chatId] = { expiresAt };
        changed = true;
        continue;
      }
      const { error } = await kiFinishRemoval(chatId, pending);
      if (error) chrome.runtime.sendMessage({ type: "KI_HISTORY_REMOVE_FAILED", error }).catch(() => {});
    }
    if (changed) await chrome.storage.local.set({ ki_history_removals: pending });
  }).catch(error => console.warn("History deletion could not resume", error));
}
chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === kiHistoryAlarm) void kiSweepHistory();
});
// The side panel can close before the timeout. Recover the schedule even
// if Chromium also restarted and the worker lost its previous timer.
void kiSweepHistory();
