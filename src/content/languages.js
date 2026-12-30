var supportedLanguages =
  "zh-Hans.zh-Hant.en.ja.ko.fr.de.es.pt.ru.it.ar.hi.id.ms.th.vi.tr.nl.pl.uk.sv.da.fi.no.cs.el.he.hu.ro.bn.fa.fil".split(
    "."
  );
function isLanguageCode(e) {
  return typeof e == "string" && supportedLanguages.includes(e);
}
function isTargetLanguage(e) {
  return e === "sidepanel" || isLanguageCode(e);
}
function targetValue(e, t) {
  return e === "sidepanel" ? panelLocale(t) : e;
}
var localeAliases = {
  nb: "no",
  nn: "no",
  iw: "he",
  in: "id",
  tl: "fil",
};
function normalizeLanguage(e) {
  const t = e.toLowerCase().split(/[-_]/)[0] ?? "";
  return localeAliases[t] ?? t;
}
function panelLocale(e) {
  return e === "zh-CN" ? "zh-Hans" : "en";
}
function languageName(e, t) {
  try {
    return (
      new Intl.DisplayNames([t], {
        type: "language",
      }).of(e) ?? e
    );
  } catch {
    return e;
  }
}
var specialNames = {
  "zh-Hans": "中文（简体）",
  "zh-Hant": "中文（繁體）",
};
function nativeName(e) {
  const t = specialNames[e] ?? languageName(e, e);
  return t.charAt(0).toLocaleUpperCase(e) + t.slice(1);
}
function languageOptions(e, t) {
  return [
    {
      value: "sidepanel",
      label: t,
    },
    ...supportedLanguages.map((t) => {
      const n = nativeName(t);
      const r = languageName(t, e);
      return r === n
        ? {
            value: t,
            label: n,
          }
        : {
            value: t,
            label: n,
            detail: r,
          };
    }),
  ];
}
var chinesePattern = /\p{Script=Han}/gu;
var japanesePattern = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;
var koreanPattern = /\p{Script=Hangul}/u;
var latinPattern = /\p{Script=Latin}+/gu;
var minLetters = 4;
var minConfidence = 60;
function detectLanguage(e) {
  return new Promise((t) => {
    try {
      chrome.i18n.detectLanguage(e, (e) => t(e ?? null));
    } catch {
      t(null);
    }
  });
}
async function sourceLanguage(e) {
  if (japanesePattern.test(e)) return "ja";
  if (koreanPattern.test(e)) return "ko";
  const t = e.match(chinesePattern)?.length ?? 0;
  if (t > 0 && t >= (e.match(latinPattern)?.length ?? 0)) return "zh";
  if (e.trim().split(/\s+/).length < minLetters) return null;
  const n = (await detectLanguage(e))?.languages[0];
  return n && n.percentage >= minConfidence ? normalizeLanguage(n.language) : null;
}
function targetLanguage(e, t) {
  return e === normalizeLanguage(t) ? (t === "en" ? "zh-Hans" : "en") : t;
}
function displayLanguage(e, t) {
  try {
    const n = new Intl.DisplayNames([t], {
      type: "language",
    }).of(e);
    return n && n.toLowerCase() !== e.toLowerCase() ? n : null;
  } catch {
    return null;
  }
}
var translationKey = "selection_translate_language";
async function readTranslationLanguage() {
  try {
    const e = (await chrome.storage.local.get(translationKey))[translationKey];
    if (isTargetLanguage(e)) return e;
  } catch {}
  return "sidepanel";
}
async function saveTranslationLanguage(e) {
  try {
    await chrome.storage.local.set({
      [translationKey]: e,
    });
  } catch (e) {
    console.warn("[storage] selection translate language save failed", e);
  }
}
function onTranslationLanguage(e) {
  const t = (t, n) => {
    if (n !== "local") return;
    const r = t[translationKey];
    if (!r) return;
    const i = r.newValue;
    e(isTargetLanguage(i) ? i : "sidepanel");
  };
  chrome.storage.onChanged.addListener(t);
  return () => chrome.storage.onChanged.removeListener(t);
}
