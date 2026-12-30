async function xo() {
  try {
    return (await chrome.storage.session.getBytesInUse(null)) >= chrome.storage.session.QUOTA_BYTES * Me;
  } catch (e) {
    return (console.warn(`[storage] quota probe failed`, e), !1);
  }
}
var So = (e) => `runmark:${e}`;
async function Co(e) {
  try {
    await chrome.storage.session.set({
      [So(e)]: Date.now(),
    });
  } catch (t) {
    console.warn(`[storage] run marker set failed`, e, t);
  }
}
async function wo(e) {
  try {
    await chrome.storage.session.remove(So(e));
  } catch (t) {
    console.warn(`[storage] run marker clear failed`, e, t);
  }
}
async function To(e) {
  try {
    let t = So(e);
    return (await chrome.storage.session.get(t))[t] === void 0
      ? !1
      : (await chrome.storage.session.remove(t), !0);
  } catch (t) {
    return (console.warn(`[storage] run marker read failed`, e, t), !1);
  }
}
async function Eo(e) {
  try {
    await chrome.storage.session.remove(go(e));
  } catch (t) {
    console.warn(`[storage] timeline clear failed`, e, t);
  }
}
async function removeLegacyChatCache() {
  try {
    let e = (await ho()).filter((e) => e.startsWith(`conv:`));
    e.length > 0 && (await chrome.storage.local.remove(e));
  } catch (e) {
    console.warn(`[storage] legacy local conversation purge failed`, e);
  }
}
[
  `button`,
  `a[href]`,
  `input`,
  `textarea`,
  `select`,
  `summary`,
  `label`,
  `[role="button"]`,
  `[role="link"]`,
  `[role="menuitem"]`,
  `[role="menuitemradio"]`,
  `[role="menuitemcheckbox"]`,
  `[role="option"]`,
  `[role="tab"]`,
  `[role="treeitem"]`,
  `[role="radio"]`,
  `[role="checkbox"]`,
  `[role="switch"]`,
  `[role="combobox"]`,
  `[contenteditable="true"]`,
].join(`, `);
function Oo(e) {
  return e
    ? !(
        e.startsWith(`chrome://`) ||
        e.startsWith(`chrome-extension://`) ||
        e.startsWith(`about:`) ||
        e.startsWith(`edge://`) ||
        e.startsWith(`brave://`)
      )
    : !1;
}
var ko = `recording_session`,
  Ao = 3e3;
async function readRecordingState() {
  try {
    let e = (await chrome.storage.session.get(ko))[ko];
    return e && typeof e == `object` ? e : null;
  } catch (e) {
    return (console.warn(`[storage] recording-session load failed`, e), null);
  }
}
async function Mo(e) {
  try {
    await chrome.storage.session.set({
      [ko]: e,
    });
  } catch (e) {
    (console.warn(`[storage] recording-session save failed`, e), Be(e));
  }
}
async function No() {
  try {
    await chrome.storage.session.remove(ko);
  } catch (e) {
    console.warn(`[storage] recording-session clear failed`, e);
  }
}
function Po(e) {
  return {
    ...e,
    id: crypto.randomUUID(),
    ts: Date.now(),
  };
}
function Fo(e) {
  let t = Oo(e.startUrl),
    n = t
      ? [
          Po({
            type: `navigate`,
            url: e.startUrl,
            tabHandle: 0,
          }),
        ]
      : [];
  return {
    status: `recording`,
    sessionName: e.sessionName,
    scope: {
      groupId: e.groupId,
      windowId: e.windowId,
    },
    nextHandle: 1,
    tabs: {
      0: {
        tabId: e.startTabId,
        lastUrl: t ? e.startUrl : ``,
        createTabEmitted: !0,
      },
    },
    steps: n,
    startedAt: Date.now(),
  };
}
function Io(e, t) {
  for (let [n, r] of Object.entries(e.tabs)) if (r.tabId === t) return Number(n);
}
function Lo(e, t, n) {
  let r = Io(e, n);
  return r === void 0
    ? e
    : {
        ...e,
        steps: [
          ...e.steps,
          Po({
            ...t,
            tabHandle: r,
          }),
        ],
      };
}
function Ro(e, t, n) {
  let r = e.nextHandle,
    i = e.steps;
  if (n !== void 0) {
    let t = Io(e, n);
    if (t !== void 0)
      for (let e = i.length - 1; e >= 0; e--) {
        let n = i[e];
        if (n.type === `click` && (n.tabHandle ?? 0) === t) {
          i = [...i.slice(0, e), ...i.slice(e + 1)];
          break;
        }
      }
  }
  return {
    session: {
      ...e,
      nextHandle: r + 1,
      tabs: {
        ...e.tabs,
        [r]: {
          tabId: t,
          lastUrl: ``,
          createTabEmitted: !1,
        },
      },
      steps: i,
    },
    handle: r,
  };
}
function zo(e, t, n, r) {
  let i = Io(e, t);
  if (i === void 0 || !Oo(n))
    return {
      session: e,
      emitted: null,
    };
  let a = r?.trim() || void 0,
    o = e.tabs[i];
  if (!o.createTabEmitted)
    return {
      session: {
        ...e,
        tabs: {
          ...e.tabs,
          [i]: {
            ...o,
            lastUrl: n,
            createTabEmitted: !0,
          },
        },
        steps: [
          ...e.steps,
          Po({
            type: `create_tab`,
            url: n,
            title: a,
            tabHandle: i,
          }),
        ],
      },
      emitted: `create_tab`,
    };
  if (n === o.lastUrl)
    return {
      session: e,
      emitted: null,
    };
  let s = e.steps[e.steps.length - 1];
  return s && s.type === `click` && (s.tabHandle ?? 0) === i && Date.now() - s.ts <= Ao
    ? {
        session: {
          ...e,
          tabs: {
            ...e.tabs,
            [i]: {
              ...o,
              lastUrl: n,
            },
          },
        },
        emitted: null,
      }
    : {
        session: {
          ...e,
          tabs: {
            ...e.tabs,
            [i]: {
              ...o,
              lastUrl: n,
            },
          },
          steps: [
            ...e.steps,
            Po({
              type: `navigate`,
              url: n,
              title: a,
              tabHandle: i,
            }),
          ],
        },
        emitted: `navigate`,
      };
}
function Bo(e, t, n) {
  let r = e.steps.findIndex((e) => e.id === t);
  if (r < 0) return e;
  let i = e.steps.slice();
  return (
    (i[r] = {
      ...i[r],
      ...n,
    }),
    {
      ...e,
      steps: i,
    }
  );
}
function Vo(e) {
  return e.modelDegraded && e.hadModelGap
    ? e
    : {
        ...e,
        modelDegraded: !0,
        hadModelGap: !0,
      };
}
function Ho(e) {
  return e.modelDegraded
    ? {
        ...e,
        modelDegraded: !1,
      }
    : e;
}
var Uo = [`no-model`, `analysis-failed`, `partial-enrichment`];
function Wo(e) {
  if (!e || typeof e != `object`) return null;
  let t = e;
  if (t.degradeReason !== void 0 && !Uo.includes(t.degradeReason)) {
    let { degradeReason: e, ...n } = t;
    return n;
  }
  return t;
}
var Go = `recording_review`;
async function readRecordingReview() {
  try {
    return Wo((await chrome.storage.session.get(Go))[Go]);
  } catch (e) {
    return (console.warn(`[storage] recording-review load failed`, e), null);
  }
}
async function saveRecordingReview(e) {
  try {
    await chrome.storage.session.set({
      [Go]: e,
    });
  } catch (e) {
    (console.warn(`[storage] recording-review save failed`, e), Be(e));
  }
}
