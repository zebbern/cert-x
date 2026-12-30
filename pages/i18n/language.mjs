import en from "./en.mjs";
import zh from "./zh-CN.mjs";

const catalogs = { en, "zh-CN": zh };
const languageKey = "sidepanel_language";
let selected;
let initialization;

export function browserLanguage() {
  return globalThis.chrome?.i18n?.getUILanguage?.().toLowerCase().startsWith("zh") ? "zh-CN" : "en";
}

export async function getLanguage() {
  try {
    const stored = (await chrome.storage.local.get(languageKey))[languageKey];
    if (Object.hasOwn(catalogs, stored)) return stored;
  } catch {
    // A panel can start while the extension's storage is unavailable.
  }
  return browserLanguage();
}

export function onLanguageChange(callback) {
  const listener = (changes, area) => {
    if (area !== "local" || !Object.hasOwn(changes, languageKey)) return;
    const next = changes[languageKey].newValue;
    callback(Object.hasOwn(catalogs, next) ? next : browserLanguage());
  };
  chrome.storage.onChanged.addListener(listener);
  return () => chrome.storage.onChanged.removeListener(listener);
}

export function setLanguage(language) {
  return chrome.storage.local.set({ [languageKey]: language });
}

export function currentLanguage() {
  return selected ?? browserLanguage();
}

export function initializeLanguage() {
  if (!initialization) {
    // Subscribe before the first read. A new preference can arrive while
    // that read is pending, and the older snapshot must not replace it.
    onLanguageChange(next => { selected = next; });
    initialization = getLanguage().then(initial => { selected ??= initial; });
  }
  return initialization;
}

export function translate(language, key, values = {}) {
  const catalog = Object.hasOwn(catalogs, language) ? catalogs[language] : en;
  const template = Object.hasOwn(catalog, key) ? catalog[key] : key;
  return template.replace(/\{(\w+)\}/g, (literal, name) =>
    Object.hasOwn(values, name) ? String(values[name]) : literal
  );
}
