var DO = "wb_video_welcome_first_message_v1";
function useOnboarding() {
  const [e, t] = React.useState(false);
  const n = React.useRef(false);
  React.useEffect(() => {
    let e = false;
    chrome.storage.local
      .get(DO)
      .then((r) => {
        if (!e && !n.current) {
          t(r[DO] !== true);
        }
      })
      .catch(() => {});
    const r = (e, r) => {
      if (r === "local" && e.wb_video_welcome_first_message_v1?.newValue === true) {
        n.current = true;
        t(false);
      }
    };
    chrome.storage.onChanged.addListener(r);
    return () => {
      e = true;
      chrome.storage.onChanged.removeListener(r);
    };
  }, []);
  return {
    open: e,
    completeOnFirstMessage: React.useCallback(() => {
      n.current = true;
      t(false);
      chrome.storage.local
        .set({
          [DO]: true,
        })
        .catch(() => {});
    }, []),
  };
}
var kO = 3e3;
function Toast({ type: e, message: t, restartKey: n, onClosed: r }) {
  const [i, a] = React.useState(false);
  const o = React.useRef(null);
  const s = React.useRef(null);
  const c = React.useRef(0);
  const l = React.useRef(kO);
  const u = React.useRef(r);
  u.current = r;
  const d = React.useRef(false);
  const f = (e) => {
    c.current = Date.now() + e;
    o.current = window.setTimeout(() => {
      a(true);
      s.current = window.setTimeout(() => u.current(), 300);
    }, e);
  };
  React.useEffect(
    () => (
      a(false),
      (l.current = kO),
      d.current || f(kO),
      () => {
        if (o.current !== null) {
          window.clearTimeout(o.current);
        }
        if (s.current !== null) {
          window.clearTimeout(s.current);
        }
        o.current = null;
      }
    ),
    [t, n]
  );
  const p = () => {
    d.current = true;
    if (o.current !== null) {
      window.clearTimeout(o.current);
      o.current = null;
      l.current = Math.max(0, c.current - Date.now());
    }
  };
  const m = () => {
    d.current = false;
    if (!(o.current !== null || i)) {
      f(l.current);
    }
  };
  const h = document.querySelector(".wb-stage");
  return h
    ? createPortal(
        jsxs("div", {
          className: `wb-ktoast${e === "info" ? " wb-ktoast--info" : ""}${i ? " wb-ktoast--exiting" : ""}`,
          role: "alert",
          onMouseEnter: p,
          onMouseLeave: m,
          children: [
            e === "success" &&
              jsx(Nt, {
                className: "wb-ktoast-icon wb-ktoast-icon--success",
                "aria-hidden": true,
              }),
            e === "error" &&
              jsx(Dt, {
                className: "wb-ktoast-icon wb-ktoast-icon--error",
                "aria-hidden": true,
              }),
            jsx("span", {
              className: "wb-ktoast-text",
              children: t,
            }),
          ],
        }),
        h
      )
    : null;
}
function jO(e) {
  const t = e.find((e) => e.name === "_execute_action")?.shortcut?.trim() ?? "";
  return t.length > 0 ? t : null;
}
function MO() {
  chrome.tabs
    ?.create?.({
      url: "chrome://extensions/shortcuts",
    })
    ?.catch((e) => {
      console.warn("[shortcut] could not open the shortcut editor:", e);
    });
}
function NO() {
  const [e, t] = React.useState(undefined);
  React.useEffect(() => {
    let e = false;
    const n = () => {
      chrome.commands?.getAll?.((n) => {
        if (!e) {
          t(jO(n));
        }
      });
    };
    n();
    window.addEventListener("focus", n);
    return () => {
      e = true;
      window.removeEventListener("focus", n);
    };
  }, []);
  return e;
}
function PO({ checked: e, onChange: t, size: n = "lg", disabled: r = false, id: i, "aria-label": a }) {
  return jsx("button", {
    type: "button",
    role: "switch",
    id: i,
    "aria-checked": e,
    "aria-disabled": r || undefined,
    "aria-label": a,
    disabled: r,
    className: `wb-toggle wb-toggle--${n}${e ? " is-on" : ""}`,
    onClick: () => {
      if (!r) {
        t(!e);
      }
    },
    children: jsx("span", {
      className: "wb-toggle-thumb",
      "aria-hidden": true,
    }),
  });
}
