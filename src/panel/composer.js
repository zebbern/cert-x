var VF = "menu_selection_stash";
function HF(e, t, n = Date.now()) {
  return e != null && t != null && e.tabId === t && n - e.at < 3e5;
}
function pendingSelectionAction(e, t, n = Date.now()) {
  return e
    ? n - e.at >= 3e5
      ? {
          action: "clear",
        }
      : HF(e, t, n)
        ? {
            action: "stage",
            stash: e,
          }
        : {
            action: "skip",
          }
    : {
        action: "skip",
      };
}
async function readPendingSelection() {
  try {
    return (await chrome.storage.session.get(VF))[VF] ?? null;
  } catch (e) {
    console.warn("[storage] menu-selection load failed", e);
    return null;
  }
}
async function clearPendingSelection() {
  try {
    await chrome.storage.session.remove(VF);
  } catch (e) {
    console.warn("[storage] menu-selection clear failed", e);
    checkQuota(e);
  }
}
function slashAt(e, t = e.length) {
  const n = e.slice(0, t);
  const r = Math.max(n.lastIndexOf("/"), n.lastIndexOf("、"));
  if (r < 0) return null;
  if (r > 0) {
    const e = n[r - 1];
    if (!/\s/u.test(e) && e !== "￼") return null;
  }
  const i = n.slice(r + 1);
  return /\s/u.test(i) || i.includes("￼")
    ? null
    : {
        start: r,
        end: t,
        query: i,
      };
}
function replaceSlash(e, t, n) {
  const r = t ?? slashAt(e, n);
  return !r || r.start >= e.length || (e[r.start] !== "/" && e[r.start] !== "、")
    ? null
    : {
        next: `${e.slice(0, r.start)}${e.slice(r.end)}`,
        caret: r.start,
      };
}
var JF = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>`;
var YF = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;
function XF(e) {
  return e instanceof HTMLElement && (e.tagName === "DIV" || e.tagName === "P");
}
var ZF = "​";
function QF(e) {
  return e.includes(ZF) ? e.replaceAll(ZF, "") : e;
}
function $F(e, t) {
  if (!e.includes(ZF)) return t;
  let n = t;
  let r = 0;
  for (; r < e.length && n > 0;) {
    if (e[r] !== ZF) {
      --n;
    }
    r += 1;
  }
  for (; r < e.length && e[r] === ZF;) r += 1;
  return r;
}
function eI(e) {
  return e instanceof HTMLElement && e.tagName === "BR" && e.nextSibling === null;
}
function tI(e) {
  return e instanceof HTMLElement && (e.dataset.mentionId != null || e.dataset.prefixChip != null);
}
function nI(e) {
  const t = e.querySelectorAll("[data-mention-id], [data-prefix-chip]");
  for (let n of Array.from(t)) {
    if (n.parentNode !== e) continue;
    const t = (t, n) => {
      if (t?.nodeType === Node.TEXT_NODE) {
        const e = t;
        if (e.data.length === 0) {
          e.data = ZF;
        }
        return;
      }
      e.insertBefore(e.ownerDocument.createTextNode(ZF), n);
    };
    n.dataset.prefixChip ?? t(n.previousSibling, n);
    t(n.nextSibling, n.nextSibling);
  }
}
function rI(e) {
  const t = [];
  let n = "";
  const r = (e) => {
    t.push(e);
    if (e.text) {
      n = e.text.slice(-1);
    }
  };
  const i = (e) => {
    if (e.nodeType === Node.TEXT_NODE) {
      const t = e.textContent ?? "";
      r({
        text: QF(t),
        textNode: e,
        raw: t,
      });
      return;
    }
    if (e instanceof HTMLElement && e.dataset.prefixChip == null) {
      if (e.dataset.mentionId != null) {
        r({
          text: "￼",
          element: e,
          mentionId: Number(e.dataset.mentionId),
        });
        return;
      }
      if (e.tagName === "BR") {
        if (!eI(e)) {
          r({
            text: `
`,
            element: e,
          });
        }
        return;
      }
      for (let t of Array.from(e.childNodes)) i(t);
    }
  };
  let a = true;
  for (let t of Array.from(e.childNodes)) {
    if (
      !a &&
      XF(t) &&
      n !==
        `
`
    ) {
      r({
        text: `
`,
        blockBefore: t,
      });
    }
    i(t);
    a = false;
  }
  return t;
}
function iI(e) {
  let t = "";
  const n = [];
  for (let r of rI(e)) {
    t += r.text;
    if (r.mentionId != null) {
      n.push(r.mentionId);
    }
  }
  return {
    value: t,
    mentionIds: n,
  };
}
function aI(e) {
  const t = e.ownerDocument.getSelection();
  if (!t || t.rangeCount === 0) return -1;
  const n = t.getRangeAt(0);
  if (!e.contains(n.startContainer)) return -1;
  const r = n.cloneRange();
  r.selectNodeContents(e);
  r.setEnd(n.startContainer, n.startOffset);
  const i = e.ownerDocument.createElement("div");
  i.appendChild(r.cloneContents());
  return iI(i).value.length;
}
function oI(e, t) {
  const n = e.ownerDocument.getSelection();
  if (!n) return;
  const r = e.ownerDocument.createRange();
  const i = rI(e);
  let a = Math.max(0, t);
  let o = false;
  for (let e of i) {
    if (e.textNode) {
      if (a <= e.text.length) {
        r.setStart(e.textNode, $F(e.raw ?? "", a));
        o = true;
        break;
      }
      a -= e.text.length;
      continue;
    }
    if (a === 0) {
      const t = e.element ?? e.blockBefore;
      if (t) {
        r.setStartBefore(t);
      }
      o = true;
      break;
    }
    a -= e.text.length;
  }
  if (!o) {
    const t = i[i.length - 1];
    if (t?.textNode) {
      r.setStart(t.textNode, $F(t.raw ?? "", t.text.length));
    } else {
      if (t?.element) {
        r.setStartAfter(t.element);
      } else {
        if (t?.blockBefore) {
          r.setStartBefore(t.blockBefore);
        } else {
          r.selectNodeContents(e);
          r.collapse(false);
        }
      }
    }
  }
  r.collapse(true);
  n.removeAllRanges();
  n.addRange(r);
}
function sI(e) {
  if (e.ownerDocument.activeElement !== e) return;
  const t = e.ownerDocument.getSelection();
  if (!t || t.rangeCount === 0) return;
  const n = t.getRangeAt(0);
  if (!(!n.collapsed || !e.contains(n.startContainer))) {
    if (n.startContainer.nodeType !== Node.TEXT_NODE) {
      oI(e, aI(e));
    }
  }
}
function cI(e) {
  const t = e.querySelector("[data-prefix-chip]");
  if (!t) return;
  const n = e.ownerDocument.getSelection();
  if (!n || n.rangeCount === 0) return;
  const r = n.getRangeAt(0);
  if (!r.collapsed || !e.contains(r.startContainer)) return;
  const i = e.ownerDocument.createRange();
  i.setStartAfter(t);
  i.collapse(true);
  if (r.compareBoundaryPoints(Range.START_TO_START, i) >= 0) return;
  const a = t.nextSibling;
  if (a?.nodeType === Node.TEXT_NODE) {
    const e = a;
    i.setStart(e, $F(e.data, 0));
    i.collapse(true);
  }
  n.removeAllRanges();
  n.addRange(i);
}
function lI(e) {
  const t = e.ownerDocument.getSelection();
  if (!t || t.rangeCount === 0) return null;
  const n = t.getRangeAt(0);
  if (!n.collapsed || !e.contains(n.startContainer)) return null;
  const r = n.startContainer;
  if (r.nodeType !== Node.TEXT_NODE) return null;
  const i = r;
  const a = i.data.slice(0, n.startOffset);
  if (a.length === 0) return null;
  for (let e of a) if (e !== ZF) return null;
  const o = i.previousSibling;
  return tI(o) ? o : null;
}
function uI(e, t, n) {
  const r = document.createElement("span");
  r.className = "wb-editor-chip";
  r.contentEditable = "false";
  r.dataset.mentionId = String(e.id);
  r.title = kiReferenceLabel(e);
  const i = document.createElement("span");
  i.className = "wb-editor-chip-icon";
  if (e.favIconUrl) {
    const t = document.createElement(`img`);
    ((t.src = e.favIconUrl),
      (t.alt = ``),
      (t.onerror = () => {
        t.outerHTML = JF;
      }),
      i.appendChild(t));
  } else i.innerHTML = JF;
  const a = () => {
    if (r.isConnected) {
      r.remove();
      n();
    }
  };
  const o = document.createElement("button");
  o.type = "button";
  o.className = "wb-editor-chip-x";
  o.tabIndex = -1;
  o.setAttribute("aria-label", t(e.title));
  o.title = t(e.title);
  o.innerHTML = YF;
  o.onmousedown = (e) => {
    e.preventDefault();
    a();
  };
  o.onclick = (e) => {
    e.preventDefault();
    a();
  };
  i.appendChild(o);
  r.appendChild(i);
  const s = document.createElement("span");
  s.className = "wb-editor-chip-label";
  s.textContent = e.title;
  kiChipReview(s, e);
  r.appendChild(s);
  return r;
}
function dI(e) {
  const t = document.createElement("span");
  t.className = "wb-editor-chip-slash";
  t.contentEditable = "false";
  t.dataset.prefixChip = "1";
  t.dataset.label = e.label;
  t.title = e.label;
  t.appendChild(t.ownerDocument.createTextNode(`/${e.label}`));
  return t;
}
function fI(e, t) {
  return e === "" && (t == null || t.placeholder !== undefined);
}
var MessageEditor = React.forwardRef(function (
  {
    value: e,
    mentions: t,
    prefixChip: n,
    onPrefixChipRemove: r,
    disabled: i,
    placeholder: a,
    ariaDescribedBy: o,
    removeChipLabel: s,
    onChange: c,
    onKeyDown: l,
    onPasteFiles: u,
  },
  d
) {
  const f = React.useRef(null);
  const p = React.useRef(false);
  const m = React.useRef(null);
  const h = React.useRef(e);
  h.current = e;
  const g = React.useRef(n);
  g.current = n;
  const v = n != null;
  const y = React.useRef(r);
  y.current = r;
  const b = React.useCallback(() => {
    const e = f.current;
    if (!e) return;
    if (g.current && !e.querySelector("[data-prefix-chip]")) {
      y.current?.();
    }
    const t = iI(e);
    if (t.value.length === 0 && t.mentionIds.length === 0)
      for (let t of Array.from(e.childNodes))
        if (!(t instanceof HTMLElement) || t.dataset.prefixChip == null) {
          t.remove();
        }
    nI(e);
    sI(e);
    const n = aI(e);
    c(t.value, n < 0 ? t.value.length : n, t.mentionIds);
  }, [c]);
  const x = React.useCallback(
    (e, n) => {
      e.replaceChildren();
      const r = g.current;
      if (r) {
        e.appendChild(dI(r));
      }
      let i = "";
      let a = 0;
      const o = () => {
        if (i) {
          e.appendChild(e.ownerDocument.createTextNode(i));
        }
        i = "";
      };
      for (let r of n)
        if (r === "￼") {
          o();
          const n = t[a];
          a += 1;
          if (n) {
            e.appendChild(uI(n, s, b));
          }
        } else if (
          r ===
          `
`
        ) {
          o();
          e.appendChild(e.ownerDocument.createElement("br"));
        } else {
          i += r;
        }
      o();
      nI(e);
    },
    [t, s, b]
  );
  React.useLayoutEffect(() => {
    const t = f.current;
    if (!t || p.current) return;
    const n = iI(t);
    if (n.value === e) return;
    const r = t.ownerDocument.activeElement === t ? aI(t) : -1;
    x(t, e);
    const i = n.mentionIds.length > iI(t).mentionIds.length;
    const a = m.current ?? (r < 0 ? e.length : Math.min(r, e.length));
    m.current = null;
    oI(t, a);
    if (i) {
      b();
    }
  }, [e, x, b]);
  React.useLayoutEffect(() => {
    const e = f.current;
    if (!e) return;
    const t = e.querySelector("[data-prefix-chip]");
    if (n && !t) {
      e.prepend(dI(n));
      nI(e);
      cI(e);
      return;
    }
    if (!n && t) {
      t.remove();
      return;
    }
    if (n && t && t.dataset.label !== n.label) {
      t.replaceWith(dI(n));
      nI(e);
      return;
    }
    if (n && t && e.firstChild !== t) {
      e.prepend(t);
      nI(e);
    }
  }, [n]);
  React.useLayoutEffect(() => {
    const e = f.current;
    if (!e || !v) return;
    const t = e.ownerDocument;
    const n = () => {
      if (!(p.current || t.activeElement !== e)) {
        cI(e);
      }
    };
    t.addEventListener("selectionchange", n);
    return () => t.removeEventListener("selectionchange", n);
  }, [v]);
  React.useLayoutEffect(() => {
    const e = f.current;
    if (!e) return;
    const t = (t) => {
      if (p.current || t.inputType !== "deleteContentBackward") return;
      const n = lI(e);
      if (!n) return;
      t.preventDefault();
      const r = Math.max(0, aI(e) - 1);
      n.remove();
      nI(e);
      oI(e, r);
      b();
    };
    e.addEventListener("beforeinput", t);
    return () => e.removeEventListener("beforeinput", t);
  }, [b]);
  React.useImperativeHandle(
    d,
    () => ({
      focus() {
        const e = f.current;
        if (e) {
          e.focus();
          if (aI(e) < 0) {
            oI(e, iI(e).value.length);
          }
        }
      },
      getCaret() {
        const e = f.current;
        if (!e) return 0;
        const t = aI(e);
        return t < 0 ? iI(e).value.length : t;
      },
      setCaret(e) {
        const t = f.current;
        if (t && iI(t).value === h.current) {
          oI(t, e);
        } else {
          m.current = e;
        }
      },
      getValue() {
        const e = f.current;
        return e ? iI(e).value : h.current;
      },
    }),
    []
  );
  const S = (e) => {
    const t = [];
    for (let n of Array.from(e.clipboardData.items))
      if (n.kind === "file") {
        const e = n.getAsFile();
        if (e) {
          t.push(e);
        }
      }
    if (t.length > 0) {
      e.preventDefault();
      u(t);
      return;
    }
    const n = e.clipboardData.getData("text/plain");
    if (n) {
      e.preventDefault();
      document.execCommand("insertText", false, n);
    }
  };
  return jsx("div", {
    ref: f,
    className: "wb-editor",
    role: "textbox",
    "aria-multiline": "true",
    "aria-describedby": o,
    "aria-disabled": i || undefined,
    "data-placeholder": n?.placeholder ?? a,
    "data-empty": fI(e, n) ? "true" : undefined,
    contentEditable: i ? undefined : "plaintext-only",
    suppressContentEditableWarning: true,
    onInput: () => {
      if (!p.current) {
        b();
      }
    },
    onCompositionStart: () => {
      p.current = true;
      if (f.current) {
        f.current.dataset.empty = "false";
      }
    },
    onCompositionEnd: () => {
      p.current = false;
      if (f.current) {
        f.current.dataset.empty = String(fI(iI(f.current).value, g.current));
      }
      b();
    },
    onKeyDown: l,
    onPaste: S,
  });
});
function mI(e, t, n) {
  return t instanceof gF
    ? translateMessage(e, "attach.scan", {
        name: n,
      })
    : t instanceof _F
      ? translateMessage(e, "attach.password", {
          name: n,
        })
      : t instanceof yF
        ? t.describe(e)
        : t instanceof vF
          ? translateMessage(e, "attach.parseFailed", {
              name: n,
            })
          : t instanceof hF
            ? translateMessage(e, t.target === "csv" ? "attach.convertCsv" : "attach.convertDocx")
            : t instanceof mF
              ? translateMessage(e, "attach.unsupported")
              : translateMessage(e, "attach.unreadable", {
                  name: n,
                });
}
