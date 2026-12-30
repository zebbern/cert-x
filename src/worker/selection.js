var selectionPing = "SELECTION_CAPTURE_PING";
var selectionScript = "content-scripts/selection.js";
async function ensureSelectionToolbar(tabId) {
  try {
    await chrome.tabs.sendMessage(tabId, {
      type: selectionPing,
    });
    return true;
  } catch {}
  try {
    await chrome.scripting.executeScript({
      target: {
        tabId,
      },
      files: [selectionScript],
    });
    return true;
  } catch {
    return false;
  }
}
async function loadSelectionToolbar() {
  const e = await chrome.tabs.query({});
  await Promise.all(
    e.map(async (e) => {
      if (!(e.id == null || !e.url?.startsWith("http"))) {
        await ensureSelectionToolbar(e.id);
      }
    })
  );
}
var selectionLabels = {
  "zh-CN": {
    translate: "翻译",
    explain: "解释",
    pin: "问问 cert-x",
  },
  en: {
    translate: "Translate",
    explain: "Explain",
    pin: "Ask cert-x",
  },
};
var openSelectionCardMessage = "SELECTION_MENU_OPEN_CARD";
var dismissReasons = [
  "escape",
  "outside_click",
  "replaced",
  "follow_up",
  "pagehide",
  "context_invalidated",
  "programmatic",
];
function selectionCancelReason(reason) {
  return typeof reason == "string" &&
    [...dismissReasons, "translation_replaced", "port_disconnected"].includes(reason)
    ? reason
    : "unknown";
}
var pendingSelectionKey = "menu_selection_stash";
async function storePendingSelection(e) {
  try {
    await chrome.storage.session.set({
      [pendingSelectionKey]: e,
    });
  } catch (e) {
    console.warn("[storage] menu-selection save failed", e);
    Be(e);
  }
}
var askMenuId = "zebbern-selection-ask";
var selectionMenuId = "zebbern-selection";
var pinMenuId = "zebbern-selection-pin";
var translateMenuId = "zebbern-selection-translate";
var explainMenuId = "zebbern-selection-explain";
var menuSelectionMessage = "MENU_SELECTION";
async function updateSelectionMenu(language) {
  try {
    await chrome.contextMenus.removeAll();
  } catch {}
  const t = selectionLabels[language];
  try {
    chrome.contextMenus.create({
      id: selectionMenuId,
      title: chrome.runtime.getManifest().name,
      contexts: ["selection"],
    });
    chrome.contextMenus.create({
      id: pinMenuId,
      parentId: selectionMenuId,
      title: t.pin,
      contexts: ["selection"],
    });
    chrome.contextMenus.create({
      id: translateMenuId,
      parentId: selectionMenuId,
      title: t.translate,
      contexts: ["selection"],
    });
    chrome.contextMenus.create({
      id: explainMenuId,
      parentId: selectionMenuId,
      title: t.explain,
      contexts: ["selection"],
    });
    chrome.contextMenus.create({
      id: "ki-ask-here",
      title: language === "zh-CN" ? "询问 cert-x" : "Ask cert-x",
      contexts: ["link", "editable"],
    });
    chrome.contextMenus.create({
      id: askMenuId,
      title: chrome.runtime.getManifest().name,
      contexts: ["page", "image", "video", "audio"],
    });
  } catch (e) {
    console.warn("[selection-menu] create failed", e);
  }
}
function registerSelectionMenu() {
  if (chrome.contextMenus?.onClicked) {
    getLanguage().then((e) => updateSelectionMenu(e));
    onLanguageChange((e) => void updateSelectionMenu(e));
    chrome.contextMenus.onClicked.addListener((e, t) => {
      if (t?.id == null || t.windowId == null) return;
      if (e.menuItemId === "ki-ask-here") {
        vc(t.windowId);
        const text = kiMenuReference(e);
        if (text)
          void notifyPanelSelection({
            kind: "selection",
            tabId: t.id,
            text,
            url: t.url,
            title: t.title,
            favIconUrl: t.favIconUrl,
            at: Date.now(),
          });
        return;
      }
      const n = t.id;
      const r = t.windowId;
      const i = () => {
        if (e.mediaType === "image") {
          if (!e.srcUrl) return;
          notifyPanelSelection({
            kind: "image",
            tabId: n,
            srcUrl: e.srcUrl,
            pageUrl: e.pageUrl ?? t.url,
            pageTitle: t.title,
            at: Date.now(),
          });
          return;
        }
        const r = VP(e.selectionText);
        if (r) {
          notifyPanelSelection({
            kind: "selection",
            tabId: n,
            text: r,
            url: t.url,
            title: t.title,
            favIconUrl: t.favIconUrl,
            at: Date.now(),
          });
        }
      };
      const a = () => {
        vc(r);
        i();
      };
      if (e.menuItemId === "zebbern-selection-translate" || e.menuItemId === "zebbern-selection-explain") {
        const r = e.menuItemId === "zebbern-selection-translate" ? "translate" : "explain";
        const i = e.pageUrl ?? t.url ?? "";
        if (
          !(i.startsWith("http://") || i.startsWith("https://")) ||
          i.startsWith("https://chromewebstore.google.com")
        ) {
          a();
          return;
        }
        const o = {
          type: openSelectionCardMessage,
          mode: r,
          text: e.selectionText ?? "",
        };
        const s = async (e) => {
          try {
            await chrome.tabs.sendMessage(n, o, {
              frameId: e,
            });
            return true;
          } catch {
            return false;
          }
        };
        const c = () => {
          const r = VP(e.selectionText);
          if (r) {
            chrome.runtime
              .sendMessage({
                type: menuSelectionMessage,
                payload: {
                  kind: "selection",
                  tabId: n,
                  text: r,
                  url: t.url,
                  title: t.title,
                  favIconUrl: t.favIconUrl,
                  at: Date.now(),
                },
              })
              ?.catch(() => {});
          }
        };
        (async () => {
          if (!(
            (await s(e.frameId ?? 0)) ||
            (e.frameId && (await s(0))) ||
            ((await ensureSelectionToolbar(n)) && (await s(0)))
          )) {
            c();
          }
        })();
        return;
      }
      if (!(e.menuItemId !== "zebbern-selection-ask" && e.menuItemId !== "zebbern-selection-pin")) {
        a();
      }
    });
  }
}
async function notifyPanelSelection(payload) {
  await storePendingSelection(payload);
  try {
    await chrome.runtime
      .sendMessage({
        type: menuSelectionMessage,
        payload,
      })
      ?.catch(() => {});
  } catch {}
}
var selectionLanguageKey = "selection_translate_language";
async function readTranslationLanguage() {
  try {
    const e = (await chrome.storage.local.get(selectionLanguageKey))[selectionLanguageKey];
    if (_F(e)) return e;
  } catch {}
  return "sidepanel";
}
