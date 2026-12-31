function kiSettingsTitle(section, lang) {
  if (section === "home") return f(lang, "settings.title");
  return kiSettingsDirectory.title(section, lang);
}

// The last row of a picker menu: it leaves the menu for a settings section.
function KiManageRow({ label, onOpen }) {
  return (0, A.jsxs)("button", {
    type: "button", className: "ki-mm-row ki-manage-row", role: "menuitem", onClick: onOpen,
    children: [
      (0, A.jsx)(ft, { className: "ki-manage-icon", "aria-hidden": true }),
      (0, A.jsx)("span", { className: "ki-mm-name", children: label }),
      (0, A.jsx)(ht, { className: "ki-manage-icon", "aria-hidden": true }),
    ],
  });
}

function KiManageModels({ lang, onOpen }) {
  return (0, A.jsx)(KiManageRow, { label: lang === "zh-CN" ? "管理模型" : "Manage models", onOpen: () => onOpen("models") });
}

// Remember which model shortcut opened the editor before React removes the composer.
function kiSettingsReturnFocus() {
  return [".ki-setup-action", ".ki-context-error > .ki-context-default"].find(selector => document.activeElement?.matches(selector));
}

function KiSettingsPage({ initialSection = "home", initialProvider, returnFocus, session, language, theme, onClose, ...controls }) {
  const [section, setSection] = (0, _.useState)(initialSection);
  const frame = (0, _.useRef)(null), heading = (0, _.useRef)(null), returnRow = (0, _.useRef)(null);
  const body = _.useRef(null), homeScroll = _.useRef(0);
  const title = kiSettingsTitle(section, language);
  const home = section === "home";
  const close = section === initialSection;
  const tabLabel = language === "zh-CN" ? "在新标签页打开已保存的设置" : "Open saved settings in a new tab";
  (0, _.useLayoutEffect)(() => {
    const row = home && returnRow.current && body.current.querySelector('[data-settings-row="' + returnRow.current + '"]');
    if (row) {
      body.current.scrollTop = homeScroll.current;
      row.focus({ preventScroll: true });
    } else heading.current.focus();
  }, [section]);

  async function open(next) {
    if (next === section) return;
    // A failed frame navigation may leave a browser error page with no local document.
    const child = frame.current?.contentDocument?.defaultView;
    if (child && await child.confirmSettingsLeave?.() === false) return;
    if (next) {
      if (home) { returnRow.current = next; homeScroll.current = body.current.scrollTop; }
      setSection(next);
      return;
    }
    onClose();
    // The composer controls remount after closing a directly opened section.
    requestAnimationFrame(() => {
      if (document.activeElement !== document.body) return;
      const target = { profiles: ".ki-profile-control > button", workspaces: ".ki-workspace-control > button", models: ".wb-composer-model .wb-mode-toggle" }[initialSection];
      const opener = returnFocus && document.querySelector(returnFocus);
      (opener || target && document.querySelector(target) || document.querySelector(".wb-topnav-settings > button"))?.focus();
    });
  }
  return (0, A.jsxs)("section", { className: "wb-settings-page", "aria-label": f(language, "settings.aria"), children: [
    (0, A.jsxs)("div", { className: "wb-settings-head", children: [
      (0, A.jsx)("button", { type: "button", className: "wb-icon-button wb-settings-back",
        onClick: () => open(close ? null : initialSection), "aria-label": f(language, close ? "settings.close" : "settings.back"),
        children: (0, A.jsx)(mt, { className: "h-5 w-5", "aria-hidden": true }) }),
      (0, A.jsx)("div", { className: "wb-settings-title", role: "heading", "aria-level": 1, tabIndex: -1, ref: heading, children: title }),
      home && (0, A.jsx)(KiBuildVersion, { lang: language }),
      !home && (0, A.jsx)("a", { className: "ki-settings-tab", target: "_blank", rel: "noopener",
        title: tabLabel, "aria-label": tabLabel,
        href: chrome.runtime.getURL("providers/providers.html?" + new URLSearchParams({ section, theme: theme || "system" })),
        children: kiSvg("M8 2h4v4M12 2 6 8M6 3H2v9h9V8", 16) }),
    ] }),
    (0, A.jsx)("div", { ref: body, className: home ? "wb-settings-body ki-settings-home" : "wb-settings-body", children: home
      ? (0, A.jsx)(KiSettingsHome, { lang: language, theme, onOpen: open, ...controls })
      : (0, A.jsx)(KiSettingsFrame, { frame, section, title, theme, session, initialProvider, onOpen: open }, section) }),
  ] });
}

function KiSettingsFrame({ frame, section, title, theme, session, initialProvider, onOpen }) {
  const [ready, setReady] = (0, _.useState)(false);
  // Opening another tab can change the active chat. An editor owns its document
  // until the user navigates away. Replacing its URL would discard its draft.
  const initial = (0, _.useRef)({ session, theme });
  if (["profiles", "workspaces", "models", "mcp"].includes(section)) {
    ({ session, theme } = initial.current);
  }
  (0, _.useLayoutEffect)(() => {
    function receive({ source, data }) {
      if (source !== frame.current?.contentWindow) return;
      const target = kiSettingsDirectory.find(data?.section);
      if (!target) return;
      if (data.type === "settings-section") onOpen(data.section);
      if (data.type === "settings-ready" && target === kiSettingsDirectory.find(section)) {
        setReady(true);
        // A direct provider link should start in its editor. Respect any interim keyboard navigation.
        if (!ready && !data.failed && section === "models" && initialProvider && document.activeElement?.matches(".wb-settings-title")) {
          frame.current.contentDocument?.querySelector("#editor:not([hidden]) #preset-button")?.focus();
        }
      }
    }
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [onOpen, section, initialProvider, ready]);
  const params = new URLSearchParams({ section, embed: "1", session: session || "", theme: theme || "system" });
  if (section === "models" && initialProvider) params.set("provider", initialProvider);
  return (0, A.jsx)("iframe", { ref: frame, className: "wb-models-frame", "aria-busy": !ready, title, src: chrome.runtime.getURL("providers/providers.html?" + params) });
}

function KiSettingsHome({ lang, onOpen, theme, onThemeChange, onLanguageChange, zoom, onZoomChange }) {
  const zh = lang === "zh-CN", label = key => f(lang, "settings." + key);
  const shortcut = NO();
  const [selection, setSelection] = (0, _.useState)(null);
  const [controller, setController] = (0, _.useState)(undefined);
  (0, _.useEffect)(() => {
    let live = true, sequence = 0;
    async function refreshStatus() {
      const read = ++sequence;
      let response;
      try { response = await chrome.runtime.sendMessage({ type: "KI_BROWSER_CONTROL", op: "status" }); } catch {}
      if (live && read === sequence) setController(response?.ok && response.result ? response.result : null);
    }
    const update = message => {
      if (live && message?.type === "DAEMON_STATUS") void refreshStatus();
    };
    chrome.runtime.onMessage.addListener(update);
    window.addEventListener("focus", refreshStatus);
    void refreshStatus();
    LO().then(value => { if (live) setSelection(value); });
    const unsubscribe = zO(setSelection);
    return () => { live = false; unsubscribe(); chrome.runtime.onMessage.removeListener(update); window.removeEventListener("focus", refreshStatus); };
  }, []);

  const group = (heading, children) => (0, A.jsxs)("div", { className: "wb-set-group", children: [
    (0, A.jsx)("div", { className: "wb-set-group-label", children: heading }),
    (0, A.jsx)("div", { className: "wb-set-card", children }),
  ] });
  const connectionStatus = kiSettingsDirectory.browserStatus(controller, lang);
  const rows = groupId => kiSettingsDirectory.sections.filter(item => item.group === groupId).map(({ id, icon }) => (0, A.jsxs)("button", {
    type: "button", className: "wb-set-row wb-set-navrow", "data-settings-row": id, onClick: () => onOpen(id), children: [
      (0, A.jsx)("svg", { className: "wb-set-row-icon", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, children: (0, A.jsx)("path", { d: icon }) }),
      (0, A.jsx)("span", { className: "wb-set-row-label", children: kiSettingsTitle(id, lang) }),
      id === "browser" && (0, A.jsx)("span", { className: "wb-set-row-value is-secondary", children: connectionStatus }),
      (0, A.jsx)(ht, { className: "wb-set-row-chevron", "aria-hidden": true }),
    ],
  }, id));
  const choice = (id, icon, value, options, onChoose) => (0, A.jsxs)("div", {
    className: "wb-set-row", children: [
      (0, A.jsx)(icon, { className: "wb-set-row-icon", "aria-hidden": true }),
      (0, A.jsx)("span", { className: "wb-set-row-label", children: label(id) }),
      (0, A.jsx)("div", { role: "radiogroup", "aria-label": label(id), className: "ki-choice", children:
        options.map(option => (0, A.jsxs)("label", { title: option.label, children: [
          (0, A.jsx)("input", { type: "radio", name: id, value: option.value, "aria-label": option.label,
            checked: option.value === value, onChange: () => onChoose(option.value) }),
          option.icon && (0, A.jsx)(option.icon, { "aria-hidden": true }),
          (0, A.jsx)("span", { children: option.short || option.label }),
        ] }, option.value)) }),
    ],
  }, id);

  return (0, A.jsxs)(A.Fragment, { children: [
    group(zh ? "智能体" : "Agent", rows("agent")),
    group(zh ? "连接" : "Connections", rows("connections")),
    group(label("groupGeneral"), [
      choice("appearance", _t, theme || "system", [
        { value: "system", label: label("theme.system"), short: zh ? "系统" : "System", icon: yt },
        { value: "light", label: label("theme.light"), short: zh ? "浅色" : "Light", icon: _t },
        { value: "dark", label: label("theme.dark"), short: zh ? "深色" : "Dark", icon: vt },
      ], onThemeChange),
      choice("language", bt, lang, [{ value: "zh-CN", label: label("language.zh") }, { value: "en", label: label("language.en") }], onLanguageChange),
      (0, A.jsx)(xk, { label: label("zoom"), zoom, onChange: onZoomChange, labels: { zoomIn: label("zoom.in"), zoomOut: label("zoom.out"), reset: label("zoom.reset") } }, "zoom"),
      (0, A.jsxs)("div", { className: "wb-set-row", children: [
        (0, A.jsx)(qe, { className: "wb-set-row-icon", "aria-hidden": true }),
        (0, A.jsx)("span", { className: "wb-set-row-label", children: label("shortcut") }),
        (0, A.jsx)("button", { type: "button", className: "wb-btn wb-btn--secondary wb-btn--26", onClick: MO,
          "aria-label": shortcut ? f(lang, "settings.shortcut.ariaLabel", { shortcut }) : label("shortcut"),
          children: shortcut === undefined ? "…" : shortcut || label("shortcut.unset") }),
      ] }, "shortcut"),
      (0, A.jsx)(Sk, { icon: Ht, label: label("selectionCard"), checked: selection ?? true, disabled: selection === null,
        onChange: value => { setSelection(value); RO(value); } }, "selection"),
    ]),
  ] });
}

function KiPolicyIndicator({ lang }) {
  const [active, setActive] = (0, _.useState)(false);
  (0, _.useEffect)(() => {
    let mounted = true;
    const update = policy => { if (mounted) setActive([policy?.groups, policy?.tools].some(bucket => Object.values(bucket || {}).some(value => ["ask", "allow", "disabled"].includes(value)))); };
    chrome.storage.local.get("ki_tool_permissions").then(data => update(data.ki_tool_permissions)).catch(() => {});
    const listener = (changes, area) => { if (area === "local" && changes.ki_tool_permissions) update(changes.ki_tool_permissions.newValue); };
    chrome.storage.onChanged.addListener(listener);
    return () => { mounted = false; chrome.storage.onChanged.removeListener(listener); };
  }, []);
  return active ? (0, A.jsx)("span", { title: lang === "zh-CN" ? "工具权限覆盖了当前模式" : "Tool permissions override the current mode", children: lang === "zh-CN" ? " · 自定义" : " · Overrides" }) : null;
}
