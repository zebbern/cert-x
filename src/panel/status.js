var PanelCancellation = class extends Error {
  userCancelled = true;
  constructor() {
    super("Aborted by the user");
    this.name = "AbortError";
  }
};
function panelCancellation() {
  return new PanelCancellation();
}
var defaultPageTint = {
  red: 83,
  green: 177,
  blue: 255,
};
function colorChannel(e) {
  return Math.min(255, Math.max(0, Math.round(e)));
}
function isColor(e) {
  if (typeof e != "object" || !e) return false;
  const t = e;
  return [t.red, t.green, t.blue].every(
    (e) => typeof e == "number" && Number.isFinite(e) && e >= 0 && e <= 255
  );
}
function cssChannels(e) {
  return `${colorChannel(e.red)}, ${colorChannel(e.green)}, ${colorChannel(e.blue)}`;
}
async function resumeFromHistory(e) {
  return (
    (
      await chrome.runtime.sendMessage({
        type: "HISTORY_OPEN",
        chatId: e,
      })
    )?.status ?? "missing"
  );
}
async function historyTitle(e) {
  try {
    return (
      await chrome.runtime.sendMessage({
        type: "HISTORY_TITLE",
        chatId: e,
      })
    )?.title;
  } catch {
    return;
  }
}
function gn(e, t, n) {
  const r = Math.floor(Math.max(0, t - e) / 6e4);
  if (r < 1)
    return {
      key: "history.justNow",
    };
  if (r < 60)
    return {
      key: "history.minutesAgo",
      n: r,
    };
  const i = Math.floor(r / 60);
  if (i < 24)
    return {
      key: "history.hoursAgo",
      n: i,
    };
  const a = Math.floor(i / 24);
  return a === 1
    ? {
        key: "history.yesterday",
      }
    : a < 7
      ? {
          key: "history.daysAgo",
          n: a,
        }
      : {
          key: "history.onDate",
          date: new Date(e).toLocaleDateString(n, {
            month: "short",
            day: "numeric",
          }),
        };
}
