var cT = new Map();
var lT = new Set();
function uT(e) {
  for (let t of lT)
    try {
      t(e);
    } catch {}
}
var permissionRequests = {
  request(e, t) {
    return new Promise((n) => {
      const r = cT.get(e.toolCallId);
      if (r) {
        r.settle("deny");
        uT({
          type: "resolved",
          toolCallId: e.toolCallId,
        });
      }
      let i = false;
      const a = () => {
        o("deny");
        uT({
          type: "resolved",
          toolCallId: e.toolCallId,
        });
      };
      function o(r) {
        if (!i) {
          i = true;
          cT.delete(e.toolCallId);
          if (t) {
            t.removeEventListener("abort", a);
          }
          n(r);
        }
      }
      if (t?.aborted) {
        o("deny");
        return;
      }
      if (t) {
        t.addEventListener("abort", a, {
          once: true,
        });
      }
      cT.set(e.toolCallId, {
        request: e,
        settle: o,
      });
      uT({
        type: "requested",
        request: e,
      });
    });
  },
  resolve(e, t) {
    const n = cT.get(e);
    if (n) {
      n.settle(t);
      uT({
        type: "resolved",
        toolCallId: e,
      });
    }
  },
  subscribe(e) {
    lT.add(e);
    return () => {
      lT.delete(e);
    };
  },
  listPending() {
    return Array.from(cT.values()).map((e) => e.request);
  },
};
var fT = new Map();
var pT = new Set();
function mT(e) {
  for (let t of pT)
    try {
      t(e);
    } catch {}
}
var handoffRequests = {
  request(e, t) {
    return new Promise((n) => {
      const r = fT.get(e.id);
      if (r) {
        r.settle("aborted");
        mT({
          type: "resolved",
          id: e.id,
        });
      }
      let i = false;
      const a = () => {
        o("aborted");
        mT({
          type: "resolved",
          id: e.id,
        });
      };
      function o(r) {
        if (!i) {
          i = true;
          fT.delete(e.id);
          if (t) {
            t.removeEventListener("abort", a);
          }
          n(r);
        }
      }
      if (t?.aborted) {
        o("aborted");
        return;
      }
      if (t) {
        t.addEventListener("abort", a, {
          once: true,
        });
      }
      fT.set(e.id, {
        request: e,
        settle: o,
      });
      mT({
        type: "requested",
        request: e,
      });
    });
  },
  resolve(e, t) {
    const n = fT.get(e);
    if (n) {
      n.settle(t);
      mT({
        type: "resolved",
        id: e,
      });
    }
  },
  subscribe(e) {
    pT.add(e);
    return () => {
      pT.delete(e);
    };
  },
  listPending() {
    return Array.from(fT.values()).map((e) => e.request);
  },
};
function gT(e, t = "zh-CN") {
  if (t === "en")
    switch (e) {
      case "navigate":
        return "open pages";
      case "read_page":
        return "read page content";
      case "interact":
        return "click and type";
      case "execute_js":
        return "run scripts on the page";
      default:
        return String(e);
    }
  switch (e) {
    case "navigate":
      return "打开网页";
    case "read_page":
      return "读取页面内容";
    case "interact":
      return "代你点击和输入";
    case "execute_js":
      return "在页面上运行脚本";
    default:
      return String(e);
  }
}
function _T(e, t) {
  return e.length > t ? `${e.slice(0, t)}…` : e;
}
function vT({ request: e, onDecision: t, language: n, origin: r }) {
  const i = n ?? currentLanguage();
  const a = (e, t) => translateMessage(i, e, t);
  const o = () => t("allow_for_domain");
  const s = () => t("allow_once");
  const c = () => t("deny");
  const l = e.policyPrompt
    ? i === "en"
      ? "use this tool"
      : "使用此工具"
    : e.local
      ? i === "en"
        ? "access your local computer"
        : "访问本机"
      : gT(e.action, i);
  const u = e.preview?.url ?? e.preview?.selector ?? e.preview?.text;
  return jsxs("div", {
    className: "wb-permission",
    children: [
      r,
      jsxs("div", {
        className: "wb-permission-head",
        children: [
          jsx(ct, {
            size: 16,
            "aria-hidden": true,
          }),
          jsx("span", {
            className: "wb-permission-title",
            children: a("perm.title", {
              domain: e.domain,
            }),
          }),
        ],
      }),
      jsx("div", {
        className: "wb-permission-sub",
        children: e.policyPrompt
          ? i === "en"
            ? "Review this tool call. Approval applies once."
            : "请检查工具调用。批准仅限本次。"
          : e.local
            ? i === "en"
              ? "Review this local operation. Approval applies once."
              : "请检查本机操作。批准仅限本次。"
            : a("perm.subtitle"),
      }),
      jsx("div", {
        className: "wb-permission-grants",
        children: jsxs("span", {
          className: "wb-permission-grant",
          children: [
            jsx(Ae, {
              size: 13,
              "aria-hidden": true,
            }),
            l,
          ],
        }),
      }),
      u &&
        jsx("div", {
          className: "wb-permission-detail",
          style: e.local
            ? {
                whiteSpace: "pre-wrap",
                maxHeight: "320px",
                overflow: "auto",
                overflowWrap: "anywhere",
              }
            : undefined,
          children: e.local ? u : _T(u, 60),
        }),
      jsxs("div", {
        className: "wb-permission-actions",
        children: [
          jsx("button", {
            type: "button",
            className: "wb-btn wb-btn--secondary",
            onClick: c,
            children: a("perm.deny"),
          }),
          jsx("button", {
            type: "button",
            className: "wb-btn wb-btn--secondary",
            onClick: s,
            children: a("perm.once"),
          }),
          !e.local &&
            jsx("button", {
              type: "button",
              className: "wb-btn wb-btn--primary",
              onClick: o,
              children: a("perm.remember"),
            }),
        ],
      }),
    ],
  });
}
function yT({ request: e, onDecision: t, language: n, origin: r }) {
  const i = n ?? currentLanguage();
  const a = (e, t) => translateMessage(i, e, t);
  return jsxs("div", {
    className: "wb-permission",
    children: [
      r,
      jsxs("div", {
        className: "wb-permission-head",
        children: [
          jsx(ct, {
            size: 16,
            "aria-hidden": true,
          }),
          jsx("span", {
            className: "wb-permission-title",
            children: a("handoff.title"),
          }),
        ],
      }),
      jsx("div", {
        className: "wb-permission-copy",
        children: e.reason,
      }),
      jsx("div", {
        className: "wb-permission-sub",
        children: a("handoff.body"),
      }),
      jsxs("div", {
        className: "wb-permission-actions",
        children: [
          jsx("button", {
            type: "button",
            className: "wb-btn wb-btn--secondary",
            onClick: () => t("cancelled"),
            children: a("handoff.cancel"),
          }),
          jsx("button", {
            type: "button",
            className: "wb-btn wb-btn--primary",
            onClick: () => t("confirmed"),
            children: a("handoff.done"),
          }),
        ],
      }),
    ],
  });
}
