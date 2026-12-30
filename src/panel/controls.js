var FO = "selection_trigger_enabled";
async function IO() {
  return (await chrome.storage.local.get(FO))[FO] !== false;
}
async function LO() {
  try {
    return await IO();
  } catch {
    return true;
  }
}
async function RO(e) {
  try {
    await chrome.storage.local.set({
      [FO]: e,
    });
  } catch (e) {
    console.warn("[storage] selection-trigger setting save failed", e);
  }
}
function zO(e) {
  const t = (t, n) => {
    if (n !== "local") return;
    const r = t[FO];
    if (!(!r || (r.oldValue !== false) == (r.newValue !== false))) {
      e(r.newValue !== false);
    }
  };
  chrome.storage.onChanged.addListener(t);
  return () => chrome.storage.onChanged.removeListener(t);
}
function vk() {
  try {
    return chrome.runtime.getManifest().version;
  } catch {
    return "0.0.0";
  }
}
function xk({ label: e, zoom: t, labels: n, onChange: r }) {
  const i = t === zoomLevels[0];
  const a = t === zoomLevels[zoomLevels.length - 1];
  return jsxs("div", {
    className: "wb-set-row wb-set-zoomrow",
    children: [
      jsx(It, {
        className: "wb-set-row-icon",
        "aria-hidden": true,
      }),
      jsx("span", {
        className: "wb-set-row-label",
        children: e,
      }),
      jsxs("div", {
        className: "wb-set-stepper",
        role: "group",
        "aria-label": e,
        children: [
          jsx("button", {
            type: "button",
            className: "wb-set-stepper-btn",
            "aria-label": n.zoomOut,
            title: n.zoomOut,
            disabled: i,
            onClick: () => r(nextZoom(t, -1)),
            children: jsx(Lt, {
              "aria-hidden": true,
            }),
          }),
          jsx("button", {
            type: "button",
            className: "wb-set-stepper-value",
            "aria-label": n.reset,
            title: n.reset,
            onClick: () => r(1),
            children: formatZoom(t),
          }),
          jsx("button", {
            type: "button",
            className: "wb-set-stepper-btn",
            "aria-label": n.zoomIn,
            title: n.zoomIn,
            disabled: a,
            onClick: () => r(nextZoom(t, 1)),
            children: jsx(Rt, {
              "aria-hidden": true,
            }),
          }),
        ],
      }),
    ],
  });
}
