var jN = `sidepanel_permissions`,
  MN = new Set([`navigate`, `interact`, `read_page`, `execute_js`]);
function NN(e) {
  if (!e || typeof e != `object` || Array.isArray(e)) return {};
  let t = {};
  for (let [n, r] of Object.entries(e)) {
    if (typeof n != `string` || !n || !Array.isArray(r)) continue;
    let e = r.filter((e) => typeof e == `string` && MN.has(e));
    t[n] = Array.from(new Set(e));
  }
  return t;
}
async function PN() {
  return NN((await chrome.storage.local.get(jN))[jN]);
}
async function FN(e, t) {
  if (!e) return !1;
  let n = (await PN())[e];
  return Array.isArray(n) && n.includes(t);
}
async function IN(e, t) {
  if (!e) return;
  let n = await PN(),
    r = n[e] ?? [];
  r.includes(t) ||
    ((n[e] = [...r, t]),
    await chrome.storage.local.set({
      [jN]: n,
    }));
}
function LN(e) {
  if (e == null) return `recipe is required`;
  if (typeof e != `object` || Array.isArray(e)) return `recipe must be an object`;
  let t = e;
  if (typeof t.entry_url != `string` || !/^https?:\/\//.test(t.entry_url))
    return `recipe.entry_url must be an absolute http(s) URL`;
  if (typeof t.script != `string` || !t.script.trim()) return `recipe.script must be a non-empty string`;
  if (!Array.isArray(t.params)) return `recipe.params must be an array`;
  let n = [];
  for (let e of t.params) {
    if (typeof e != `object` || !e) return `recipe.params entries must be objects`;
    let { name: t, description: r, required: i } = e;
    if (typeof t != `string` || !t.trim()) return `recipe.params entries need a name`;
    if (typeof r != `string` || !r.trim()) return `recipe.params["${t.trim()}"] needs a description`;
    n.push({
      name: t.trim(),
      description: r.trim(),
      required: i === !0,
    });
  }
  return {
    version: 1,
    channel: `in-page`,
    entryUrl: t.entry_url,
    script: t.script,
    params: n,
    verifiedAt: Date.now(),
  };
}
function RN(e) {
  return e
    .replaceAll(`&`, `&amp;`)
    .replaceAll(`<`, `&lt;`)
    .replaceAll(`>`, `&gt;`)
    .replaceAll(`"`, `&quot;`)
    .replaceAll(`'`, `&apos;`);
}
function zN(e) {
  return [`Skill tool loaded instructions for this request. Follow them.`, ``, BN(e, `model-tool`)].join(`
`);
}
function BN(e, t) {
  return [
    `<zebbern-skill-loaded${[
      [`name`, e.skillName],
      [`trigger`, t],
      [`source`, e.skillSource],
      [`args`, e.skillArgs || void 0],
    ]
      .filter((e) => e[1] !== void 0)
      .map(([e, t]) => ` ${e}="${RN(t)}"`)
      .join(``)}>`,
    e.skillContent,
    `</zebbern-skill-loaded>`,
  ].join(`
`);
}
var VN = /^(chrome|chrome-extension|chrome-search|chrome-untrusted|edge|about|devtools|view-source):/i;
function HN(e) {
  return typeof e == `string` && VN.test(e);
}
var UN = new Map(),
  WN = new Set();
function GN(e) {
  for (let t of WN)
    try {
      t(e);
    } catch {}
}
var KN = {
    request(e, t) {
      return new Promise((n) => {
        let r = UN.get(e.toolCallId);
        r &&
          (r.settle(`deny`),
          GN({
            type: `resolved`,
            toolCallId: e.toolCallId,
          }));
        let i = !1,
          a = () => {
            (o(`deny`),
              GN({
                type: `resolved`,
                toolCallId: e.toolCallId,
              }));
          };
        function o(r) {
          i || ((i = !0), UN.delete(e.toolCallId), t && t.removeEventListener(`abort`, a), n(r));
        }
        if (t?.aborted) {
          o(`deny`);
          return;
        }
        (t &&
          t.addEventListener(`abort`, a, {
            once: !0,
          }),
          UN.set(e.toolCallId, {
            request: e,
            settle: o,
          }),
          GN({
            type: `requested`,
            request: e,
          }));
      });
    },
    resolve(e, t) {
      let n = UN.get(e);
      n &&
        (n.settle(t),
        GN({
          type: `resolved`,
          toolCallId: e,
        }));
    },
    subscribe(e) {
      return (
        WN.add(e),
        () => {
          WN.delete(e);
        }
      );
    },
    listPending() {
      return Array.from(UN.values()).map((e) => e.request);
    },
  },
  qN = ej;
function JN(e) {
  qN = e;
}
function YN(e) {
  return e === `interact` || e === `execute_js`;
}
var XN = !1;
function ZN(e) {
  return XN;
}
function QN(e) {
  return ZN(e.session) || qN === `full_access` ? !0 : !YN(e.action);
}
var $N = new Map(),
  eP = new Set();
function tP(e) {
  for (let t of eP)
    try {
      t(e);
    } catch {}
}
var nP = {
    request(e, t) {
      return new Promise((n) => {
        let r = $N.get(e.id);
        r &&
          (r.settle(`aborted`),
          tP({
            type: `resolved`,
            id: e.id,
          }));
        let i = !1,
          a = () => {
            (o(`aborted`),
              tP({
                type: `resolved`,
                id: e.id,
              }));
          };
        function o(r) {
          i || ((i = !0), $N.delete(e.id), t && t.removeEventListener(`abort`, a), n(r));
        }
        if (t?.aborted) {
          o(`aborted`);
          return;
        }
        (t &&
          t.addEventListener(`abort`, a, {
            once: !0,
          }),
          $N.set(e.id, {
            request: e,
            settle: o,
          }),
          tP({
            type: `requested`,
            request: e,
          }));
      });
    },
    resolve(e, t) {
      let n = $N.get(e);
      n &&
        (n.settle(t),
        tP({
          type: `resolved`,
          id: e,
        }));
    },
    subscribe(e) {
      return (
        eP.add(e),
        () => {
          eP.delete(e);
        }
      );
    },
    listPending() {
      return Array.from($N.values()).map((e) => e.request);
    },
  },
  rP = 2e4,
  iP = rP - ln;
function aP(e) {
  return e.length <= 2e4
    ? e
    : e.slice(0, rP) +
        `\n[truncated: total ${e.length} chars, showing first ${rP}. The page is still live — re-query with a narrower probe (return counts/lengths/slices instead of raw text), or use find/snapshot to locate elements.]`;
}
