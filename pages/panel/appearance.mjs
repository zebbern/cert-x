const themeKey = "sidepanel_theme";
const zoomKey = "sidepanel_zoom";
export const zoomLevels = Object.freeze([0.8, 0.9, 1, 1.1, 1.25, 1.5]);

function asTheme(value) {
  return value === "light" || value === "dark" ? value : "system";
}

function asZoom(value) {
  return zoomLevels.includes(value) ? value : 1;
}

export function saveTheme(theme, storage = chrome.storage) {
  return storage.local.set({[themeKey]: asTheme(theme)});
}

export function saveZoom(zoom, storage = chrome.storage) {
  return storage.local.set({[zoomKey]: asZoom(zoom)});
}

export function observeAppearance(onChange, storage = chrome.storage) {
  let active = true;
  const changed = new Set();
  function update(values, area) {
    if (area !== "local") return;
    const patch = {};
    for (const [key, field, parse] of [[themeKey,"theme",asTheme],[zoomKey,"zoom",asZoom]]) {
      if (!Object.hasOwn(values, key)) continue;
      changed.add(key);
      patch[field] = parse(values[key].newValue);
    }
    if (Object.keys(patch).length) onChange(patch);
  }
  storage.onChanged.addListener(update);
  // Another panel can update one preference while the initial read is
  // pending. Keep that change and still hydrate the other preference.
  storage.local.get([themeKey, zoomKey]).then(values => {
    if (!active) return;
    const patch = {};
    if (!changed.has(themeKey)) patch.theme = asTheme(values[themeKey]);
    if (!changed.has(zoomKey)) patch.zoom = asZoom(values[zoomKey]);
    if (Object.keys(patch).length) onChange(patch);
  }).catch(() => {});
  return () => {
    active = false;
    storage.onChanged.removeListener(update);
  };
}

export async function initialZoom(storage = chrome.storage) {
  try {
    return asZoom((await storage.local.get(zoomKey))[zoomKey]);
  } catch {
    return 1;
  }
}

export function applyZoom(value, root = document.documentElement) {
  const zoom = asZoom(value);
  root.style.zoom = zoom === 1 ? "" : String(zoom);
  root.style.setProperty("--wb-zoom", String(zoom));
}

export function formatZoom(value) {
  return Math.round(value * 100) + "%";
}

export function nextZoom(value, step) {
  const index = zoomLevels.indexOf(asZoom(value));
  return zoomLevels[Math.max(0, Math.min(index + step, zoomLevels.length - 1))];
}

export function zoomShortcut({ctrlKey, metaKey, altKey, key}, current) {
  if ((!metaKey && !ctrlKey) || altKey) return null;
  if (key === "=" || key === "+") return nextZoom(current, 1);
  if (key === "-" || key === "_") return nextZoom(current, -1);
  return key === "0" ? 1 : null;
}
