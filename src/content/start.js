function startSelection(context) {
  const samplePageColor = () => {
    const e = document.querySelector('meta[name="theme-color"]')?.content;
    const t = document.elementFromPoint(
      Math.max(0, Math.round(window.innerWidth / 2)),
      Math.max(0, Math.round(window.innerHeight / 2))
    );
    const n = document.querySelector('header, nav, [role="banner"]');
    return {
      tint: firstColor([
        e,
        document.body ? getComputedStyle(document.body).backgroundColor : null,
        getComputedStyle(document.documentElement).backgroundColor,
        t instanceof Element ? getComputedStyle(t).backgroundColor : null,
        n instanceof Element ? getComputedStyle(n).backgroundColor : null,
      ]),
    };
  };
  context.onMessage((e, n, r) => {
    if (e?.type === "SELECTION_CAPTURE_PING") {
      r(true);
      return;
    }
    if (e?.type === "WEBBRIDGE_SAMPLE_PAGE_TINT") {
      r(samplePageColor());
    }
  });
  let currentCard = null;
  let activePort = null;
  let language = browserLanguage();
  let theme = effectiveTheme("system");
  let translationLanguage = "sidepanel";
  const languageReady = context.observe(readLanguage, onLanguageChange, value => {language = value;});
  const translationReady = context.observe(readTranslationLanguage, onTranslationLanguage, value => {
    translationLanguage = value;
  });
  void context.observe(readTheme, onThemeChange, value => {theme = value;});
  const dismissCard = (reason = "programmatic") => {
    const t = activePort;
    const n = currentCard;
    activePort = null;
    currentCard = null;
    try {
      t?.postMessage({
        kind: "cancel",
        reason,
      });
      t?.disconnect();
    } catch {}
    n?.dismiss(reason);
  };
  context.addEventListener(window, "pagehide", () => dismissCard("pagehide"));
  const openCard = (text, range, mode) => {
    dismissCard("replaced");
    const locale = language === "en" ? "en" : "zh-CN";
    const labels = cardLabels[locale];
    let target = targetValue(translationLanguage, language);
    let targetChanged = false;
    let card;
    const whenDetected =
      mode === "translate"
        ? Promise.all([languageReady, translationReady, sourceLanguage(text)]).then(([, , e]) => {
            const t = e ? displayLanguage(e, locale) : null;
            if (t && currentCard === card) {
              card.setTranslateSource(t);
            }
            if (!targetChanged) {
              target = targetLanguage(e, targetValue(translationLanguage, language));
            }
          })
        : Promise.resolve();
    const languageItem = (e) => ({
      value: e,
      label: nativeName(e),
    });
    let port;
    try {
      port = chrome.runtime.connect({
        name: answerPort,
      });
    } catch {
      return;
    }
    activePort = port;
    const bounds = range?.getBoundingClientRect() ?? null;
    const anchorY = bounds ? bounds.bottom + 8 : window.innerHeight / 2;
    const below = anchorY + cardHeight <= window.innerHeight - 8;
    card = createSelectionCard({
      x: bounds ? bounds.left : window.innerWidth / 2 - 480 / 2,
      y: below ? anchorY : (bounds ? bounds.top : window.innerHeight / 2) - 8,
      side: below ? "below" : "above",
      anchor: range,
      labels,
      theme: effectiveTheme(theme),
      onFollowUp: (e, t) => {
        send({
          kind: "follow-up",
          text: e,
          mode: t,
        });
        if (e.length > 0) {
          card.dismiss("follow_up");
        }
      },
      onSetup: () => {
        send({
          kind: "setup",
        });
        card.dismiss();
      },
      passage: text,
      mode,
      translateLanguages: () => languageOptions(locale, labels.followSidepanel),
      onTranslateLanguage: (e) => {
        if (isTargetLanguage(e)) {
          targetChanged = true;
          translationLanguage = e;
          saveTranslationLanguage(e);
          target = targetValue(e, language);
          card.setTranslateTarget(languageItem(target));
        }
      },
      onTranslate: (e) =>
        void whenDetected.then(() =>
          send({
            kind: "translate",
            language: target,
            request: e,
          })
        ),
      onDismiss: dismissCard,
    });
    currentCard = card;
    whenDetected.then(() => {
      if (currentCard === card) {
        card.setTranslateTarget(languageItem(target));
      }
    });
    const send = (e) => {
      try {
        port.postMessage(e);
      } catch {}
    };
    port.onMessage.addListener((e) => {
      const t = e;
      if (!(!t || currentCard !== card)) {
        if (t.kind === "delta") {
          card.appendText(t.text, t.mode, t.request);
        } else {
          if (t.kind === "done") {
            card.finish(t.reason, t.mode, t.request);
          }
        }
      }
    });
    port.onDisconnect.addListener(() => {
      if (currentCard === card) {
        card.finish("failed", "explain");
        card.finish("failed", "translate");
      }
    });
    send({
      kind: "start",
      text,
      excerpt: captureQuote(text),
      url: location.href,
      title: document.title,
      explain: mode === "explain",
    });
  };
  const insideSelectionUI = (e) =>
    e?.composedPath().some((e) => {
      const t = e.tagName;
      return typeof t == "string" && t.toLowerCase().startsWith("cert-x-selection-");
    }) === true;
  const onSelectionEnd = (t) => {
    if (context.isInvalid || insideSelectionUI(t) || editableElement(focusedElement())) return;
    const n = selectedText(window.getSelection()?.toString());
    if (n) {
      try {
        chrome.runtime
          .sendMessage({
            type: "PAGE_SELECTION",
            payload: {
              text: n,
              url: location.href,
              title: document.title,
            },
          })
          ?.catch(() => {});
      } catch {}
      showToolbar(
        n,
        t instanceof MouseEvent
          ? {
              x: t.clientX,
              y: t.clientY,
            }
          : null
      );
    }
  };
  let sitePaused = false;
  const pause = pauseSite(location.hostname, (e) => {
    sitePaused = e;
    if (e) {
      closeToolbar();
    }
  });
  context.onInvalidated(() => pause.release());
  context.addEventListener(window, "pageshow", (e) => {
    if (e.persisted) {
      pause.reset();
    }
  });
  let enabled = true;
  let closeToolbar = () => {};
  void context.observe(toolbarEnabled, onToolbarChange, value => {
    enabled = value;
    if (!enabled) closeToolbar();
  });
  const sendToPanel = (e) => {
    try {
      chrome.runtime
        .sendMessage({
          type: "SELECTION_PIN_TO_PANEL",
          payload: {
            text: e,
            url: location.href,
            title: document.title,
          },
        })
        ?.catch(() => {});
    } catch {}
  };
  const selectAction = (e, t, n) => {
    if (e === "pin") {
      sendToPanel(t);
      return;
    }
    openCard(t, n, e);
  };
  context.onMessage((e) => {
    if (e?.type !== "SELECTION_MENU_OPEN_CARD") return;
    const t = window.getSelection();
    const n = currentSelection(t)?.range ?? null;
    const r = n?.getBoundingClientRect() ?? null;
    const a = selectedText(t?.toString());
    const o = selectedText(e.text);
    const s = a !== null && (o === null || a === o);
    const c = s ? a : o;
    if (c) {
      selectAction(
        e.mode === "translate" ? "translate" : "explain",
        c,
        s && r && (r.width > 0 || r.height > 0) ? n : null
      );
    }
  });
  const showToolbar = (e, t) => {
    if (!enabled || sitePaused) return;
    const n = window.getSelection();
    const r = selectedText(n?.toString());
    if (!r || r !== e) return;
    const a = currentSelection(n)?.range ?? null;
    const o = a?.getBoundingClientRect();
    if (!n || !a || !o || (o.width === 0 && o.height === 0)) return;
    const s = t ?? selectionBounds(n, a);
    if (!s) return;
    closeToolbar();
    const c = toolbarLabels[language];
    closeToolbar = createSelectionToolbar({
      end: s,
      anchor: a,
      items: [
        {
          action: "translate",
          label: c.translate,
        },
        {
          action: "explain",
          label: c.explain,
        },
        {
          action: "pin",
          label: c.pin,
        },
      ],
      theme: effectiveTheme(theme),
      onSelect: (t) => selectAction(t, e, a),
      language,
      onHideSite: () => {
        sitePaused = true;
        pause.hide().catch(() => {
          sitePaused = false;
        });
      },
      onOpenSettings: () => {
        chrome.runtime
          .sendMessage({
            type: "OPEN_EXTENSION_SETTINGS",
          })
          .catch(() => {});
      },
      onDisable: () => {
        enabled = false;
        setToolbarEnabled(false);
      },
    });
  };
  context.addEventListener(document, "mouseup", onSelectionEnd);
  context.addEventListener(document, "keyup", (e) => {
    if (isNavigationKey(e.key)) {
      onSelectionEnd(e);
    }
  });
  let hadSelection = false;
  context.addEventListener(document, "selectionchange", () => {
    const e = document.activeElement;
    if (!(e && e.tagName.toLowerCase().startsWith("cert-x-selection-"))) {
      if (!editableElement(focusedElement()) && selectedText(window.getSelection()?.toString())) {
        hadSelection = true;
        return;
      }
      if (hadSelection) {
        hadSelection = false;
        try {
          chrome.runtime
            .sendMessage({
              type: "PAGE_SELECTION_CLEARED",
            })
            ?.catch(() => {});
        } catch {}
      }
    }
  });
  context.onInvalidated(() => {
    closeToolbar();
    dismissCard("context_invalidated");
  });
}
