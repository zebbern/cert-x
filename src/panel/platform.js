var ReactDOM = interopDefault(loadReactDOM(), 1);
var React = interopDefault(loadReact());
var _ = React;
var settingsRequestPrefix = "panel_settings_request:";
function onSettingsRequest(e, t) {
  const n = settingsRequestPrefix + e;
  let r = false;
  let i;
  const a = (e) => {
    const a = e?.at;
    if (!(r || typeof a != "number" || a === i)) {
      i = a;
      if (Date.now() - a < 3e4) {
        t();
      }
      chrome.storage.session.remove(n).catch(() => {});
    }
  };
  const o = (e, t) => {
    if (t === "session" && e[n]) {
      a(e[n].newValue);
    }
  };
  chrome.storage.onChanged.addListener(o);
  chrome.storage.session
    .get(n)
    .then((e) => a(e[n]))
    .catch(() => {});
  return () => {
    r = true;
    chrome.storage.onChanged.removeListener(o);
  };
}
