var attachmentKey = (e, t) => `att:${e}:${t}`;
async function saveAttachment(e, t, n) {
  try {
    await chrome.storage.session.set({
      [attachmentKey(e, t)]: n,
    });
  } catch (n) {
    console.warn("[byte-store] put failed", e, t, n);
    checkQuota(n);
  }
}
async function loadAttachment(e, t) {
  try {
    const n = attachmentKey(e, t);
    const r = (await chrome.storage.session.get(n))[n];
    return typeof r == "string" ? r : null;
  } catch (n) {
    console.warn("[storage] attachment bytes get failed", e, t, n);
    return null;
  }
}
async function deleteAttachment(e, t) {
  try {
    await chrome.storage.session.remove(attachmentKey(e, t));
  } catch (n) {
    console.warn("[storage] attachment bytes delete failed", e, t, n);
  }
}
[
  "button",
  "a[href]",
  "input",
  "textarea",
  "select",
  "summary",
  "label",
  '[role="button"]',
  '[role="link"]',
  '[role="menuitem"]',
  '[role="menuitemradio"]',
  '[role="menuitemcheckbox"]',
  '[role="option"]',
  '[role="tab"]',
  '[role="treeitem"]',
  '[role="radio"]',
  '[role="checkbox"]',
  '[role="switch"]',
  '[role="combobox"]',
  '[contenteditable="true"]',
].join(", ");
var recordingSessionKey = "recording_session";
async function readRecording() {
  try {
    const e = (await chrome.storage.session.get(recordingSessionKey))[recordingSessionKey];
    return e && typeof e == "object" ? e : null;
  } catch (e) {
    console.warn("[storage] recording-session load failed", e);
    return null;
  }
}
function onRecordingChange(e) {
  const t = (t, n) => {
    if (n !== "session" || !(recordingSessionKey in t)) return;
    const r = t[recordingSessionKey].newValue;
    e(r && typeof r == "object" ? r : null);
  };
  chrome.storage.onChanged.addListener(t);
  return () => chrome.storage.onChanged.removeListener(t);
}
var recordingIssues = ["no-model", "analysis-failed", "partial-enrichment"];
function validateReview(e) {
  if (!e || typeof e != "object") return null;
  const t = e;
  if (t.degradeReason !== undefined && !recordingIssues.includes(t.degradeReason)) {
    const { degradeReason: e, ...n } = t;
    return n;
  }
  return t;
}
var recordingReviewKey = "recording_review";
async function readReview() {
  try {
    return validateReview((await chrome.storage.session.get(recordingReviewKey))[recordingReviewKey]);
  } catch (e) {
    console.warn("[storage] recording-review load failed", e);
    return null;
  }
}
async function saveReview(e) {
  try {
    await chrome.storage.session.set({
      [recordingReviewKey]: e,
    });
  } catch (e) {
    console.warn("[storage] recording-review save failed", e);
    checkQuota(e);
  }
}
async function discardReview() {
  try {
    await chrome.storage.session.remove(recordingReviewKey);
  } catch (e) {
    console.warn("[storage] recording-review clear failed", e);
    checkQuota(e);
  }
}
function onReviewChange(e) {
  const t = (t, n) => {
    if (!(n !== "session" || !(recordingReviewKey in t))) {
      e(validateReview(t[recordingReviewKey].newValue));
    }
  };
  chrome.storage.onChanged.addListener(t);
  return () => chrome.storage.onChanged.removeListener(t);
}
