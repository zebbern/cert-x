function usePanelAppearance() {
  const [language, setLanguage] = React.useState(currentLanguage);
  const [theme, setTheme] = React.useState("system");
  const [zoom, setZoom] = React.useState(() => Number(document.documentElement.style.zoom || 1));
  const [zoomToast, setZoomToast] = React.useState(null);
  const [systemDark, setSystemDark] = React.useState(
    () => matchMedia("(prefers-color-scheme: dark)").matches
  );
  const zoomRef = React.useRef(zoom);
  zoomRef.current = zoom;
  React.useEffect(() => {
    let active = true;
    const off = onLanguageChange(setLanguage);
    initializeLanguage().then(() => {
      if (active) setLanguage(currentLanguage());
    });
    return () => {
      active = false;
      off();
    };
  }, []);
  React.useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  React.useEffect(
    () =>
      observeAppearance((patch) => {
        if (patch.theme) setTheme(patch.theme);
        if (patch.zoom) {
          applyZoom(patch.zoom);
          setZoom(patch.zoom);
        }
      }),
    []
  );
  React.useEffect(() => {
    if (theme !== "system") return;
    const query = matchMedia("(prefers-color-scheme: dark)");
    const sync = () => setSystemDark(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, [theme]);
  const changeLanguage = React.useCallback((value) => {
    setLanguage(value);
    saveLanguage(value);
  }, []);
  const changeTheme = React.useCallback((value) => {
    setTheme(value);
    saveTheme(value);
  }, []);
  const changeZoom = React.useCallback((value) => {
    zoomRef.current = value;
    applyZoom(value);
    setZoom(value);
    saveZoom(value);
  }, []);
  React.useEffect(() => {
    const onKey = (event) => {
      const next = zoomShortcut(event, zoomRef.current);
      if (next === null) return;
      event.preventDefault();
      changeZoom(next);
      setZoomToast((previous) => ({
        zoom: next,
        seq: (previous?.seq ?? 0) + 1,
      }));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [changeZoom]);
  const currentTheme = theme === "system" ? (systemDark ? "dark" : "light") : theme;
  return {
    language,
    currentTheme,
    changeLanguage,
    theme,
    changeTheme,
    zoom,
    changeZoom,
    zoomToast,
    setZoomToast,
  };
}
function useComposerNotice() {
  const [composerNotice, setComposerNotice] = React.useState(null);
  const timer = React.useRef(null);
  const showComposerNotice = React.useCallback((message) => {
    clearTimeout(timer.current);
    setComposerNotice(message);
    // Give the user time to read the short message before clearing the composer.
    if (message !== null) timer.current = setTimeout(() => setComposerNotice(null), 5000);
  }, []);
  React.useEffect(() => () => clearTimeout(timer.current), []);
  return {
    showComposerNotice,
    composerNotice,
  };
}
function usePinHint(chatId) {
  const [pinState, dispatchPin] = React.useReducer(reducePinHint, initialPinState);
  React.useEffect(() => {
    let e = false;
    isPinnedToToolbar().then((t) => {
      if (!e) {
        dispatchPin({
          type: "pin-resolved",
          pinned: t,
        });
      }
    });
    isPinHintSilenced().then((t) => {
      if (!e) {
        dispatchPin({
          type: "silence-resolved",
          silenced: t,
        });
      }
    });
    const t = onToolbarPinChange((e) => {
      dispatchPin({
        type: "pin-resolved",
        pinned: e,
      });
    });
    return () => {
      e = true;
      t();
    };
  }, []);
  React.useEffect(() => {
    if (pinState.silenced) {
      silencePinHint();
    }
  }, [pinState.silenced]);
  React.useEffect(() => {
    dispatchPin({
      type: "new-conversation",
    });
  }, [chatId]);
  React.useEffect(() => {
    if (pinState.pin !== false || pinState.dismissed || pinState.silenced || pinState.ready) return;
    const e = window.setTimeout(
      () =>
        dispatchPin({
          type: "beat-elapsed",
        }),
      180
    );
    return () => window.clearTimeout(e);
  }, [pinState.pin, pinState.dismissed, pinState.silenced, pinState.ready]);
  React.useEffect(() => {
    if (!pinState.exiting) return;
    const e = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = window.setTimeout(
      () =>
        dispatchPin({
          type: "exit-finished",
        }),
      e ? 0 : 100
    );
    return () => window.clearTimeout(t);
  }, [pinState.exiting]);
  const dismissPin = () =>
    dispatchPin({
      type: "dismiss-requested",
    });
  return {
    pinState,
    dismissPin,
  };
}
function usePageColor(activeTabId) {
  const [pageColor, setPageColor] = React.useState(() => cssChannels(defaultPageTint));
  React.useEffect(() => {
    if (activeTabId == null) return;
    let e = false;
    const t = cssChannels(defaultPageTint);
    const n = () => {
      chrome.tabs
        .sendMessage(activeTabId, {
          type: "WEBBRIDGE_SAMPLE_PAGE_TINT",
        })
        .then((n) => {
          if (e) return;
          const r = n?.tint;
          setPageColor(isColor(r) ? cssChannels(r) : t);
        })
        .catch(() => {
          if (!e) {
            setPageColor(t);
          }
        });
    };
    n();
    const r = (e, t) => {
      if (e === activeTabId && (t.status === "complete" || t.url !== undefined)) {
        n();
      }
    };
    chrome.tabs.onUpdated.addListener(r);
    return () => {
      e = true;
      chrome.tabs.onUpdated.removeListener(r);
    };
  }, [activeTabId]);
  return pageColor;
}
function useAvailableTabs(activeTabRef, activeTabId, language) {
  const [availableTabs, setAvailableTabs] = React.useState([]);
  const refreshTabs = React.useCallback(async () => {
    const e = activeTabRef.current;
    if (e == null) {
      setAvailableTabs([]);
      return;
    }
    try {
      const [t, n] = await Promise.all([readTabSession(e), chrome.tabs.get(e)]);
      if (activeTabRef.current !== e) return;
      const r =
        t?.groupId ??
        (n.groupId != null && n.groupId !== chrome.tabGroups.TAB_GROUP_ID_NONE ? n.groupId : null);
      if (r == null) {
        setAvailableTabs([]);
        return;
      }
      const i = await chrome.tabs.query({
        groupId: r,
      });
      if (activeTabRef.current !== e) return;
      const o = i
        .filter((e) => e.id != null)
        .filter((e) => isWebPage(e.url) || isBlankPage(e.url))
        .sort((e, t) => (e.index ?? 0) - (t.index ?? 0))
        .map((e) => ({
          id: e.id,
          title: e.title?.trim() || e.url || translateMessage(language, "tab.untitled"),
          url: e.url ?? "about:blank",
          favIconUrl: e.favIconUrl,
          active: e.active,
          index: e.index,
        }));
      setAvailableTabs(o);
    } catch {
      setAvailableTabs([]);
    }
  }, [language]);
  React.useEffect(() => {
    refreshTabs();
    const e = () => void refreshTabs();
    const t = () => void refreshTabs();
    const n = () => void refreshTabs();
    chrome.tabs.onActivated.addListener(e);
    chrome.tabs.onUpdated.addListener(t);
    chrome.tabs.onRemoved.addListener(n);
    chrome.tabs.onMoved.addListener(n);
    return () => {
      chrome.tabs.onActivated.removeListener(e);
      chrome.tabs.onUpdated.removeListener(t);
      chrome.tabs.onRemoved.removeListener(n);
      chrome.tabs.onMoved.removeListener(n);
    };
  }, [activeTabId, refreshTabs]);
  return availableTabs;
}
function useModelMenu() {
  const [modelMenuOpen, setModelMenuOpen] = React.useState(false);
  const modelMenuAnchor = React.useRef(null);
  React.useEffect(() => {
    if (!modelMenuOpen) return;
    const e = (e) => {
      if (outsideMenu(e.target, modelMenuAnchor.current)) {
        setModelMenuOpen(false);
      }
    };
    const t = (e) => {
      if (e.key === "Escape") {
        setModelMenuOpen(false);
      }
    };
    window.addEventListener("mousedown", e);
    window.addEventListener("keydown", t);
    return () => {
      window.removeEventListener("mousedown", e);
      window.removeEventListener("keydown", t);
    };
  }, [modelMenuOpen]);
  return {
    modelMenuOpen,
    setModelMenuOpen,
    modelMenuAnchor,
  };
}
function usePendingRequests(dispatchTimeline) {
  const [pendingRequests, setPendingRequests] = React.useState(0);
  React.useEffect(
    () =>
      permissionRequests.subscribe((e) => {
        if (e.type === "requested" && e.request) {
          const n = e.request;
          dispatchTimeline({
            type: "permission_requested",
            id: `p-${n.toolCallId}`,
            request: n,
          });
          setPendingRequests((e) => e + 1);
          return;
        }
        if (e.type === "resolved" && e.toolCallId) {
          dispatchTimeline({
            type: "permission_resolved",
            toolCallId: e.toolCallId,
          });
          setPendingRequests((e) => Math.max(0, e - 1));
        }
      }),
    []
  );
  React.useEffect(
    () =>
      handoffRequests.subscribe((e) => {
        if (e.type === "requested" && e.request) {
          dispatchTimeline({
            type: "handoff_requested",
            id: `h-${e.request.id}`,
            request: e.request,
          });
          setPendingRequests((e) => e + 1);
          return;
        }
        if (e.type === "resolved" && e.id) {
          dispatchTimeline({
            type: "handoff_resolved",
            handoffId: e.id,
          });
          setPendingRequests((e) => Math.max(0, e - 1));
        }
      }),
    []
  );
  return pendingRequests;
}
