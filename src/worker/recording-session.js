async function RD(e) {
  (ID >= FD && (await new Promise((e) => LD.push(e))), (ID += 1));
  try {
    return await e();
  } finally {
    (--ID, LD.shift()?.());
  }
}
async function zD(e) {
  try {
    await T(e);
    let t;
    try {
      let n = await E(e, `Page.getLayoutMetrics`);
      t = n.cssVisualViewport?.clientWidth ?? n.cssLayoutViewport?.clientWidth;
    } catch {}
    let n = await E(e, `Page.captureScreenshot`, {
      format: `png`,
    });
    return n?.data
      ? {
          base64: n.data,
          mime: `image/png`,
          cssWidth: t,
        }
      : null;
  } catch {
    return null;
  }
}
function BD(e, t, n) {
  let r = t.id,
    i = n
      .then(async (n) =>
        n
          ? (await ms(e, r, `data:${n.mime};base64,${n.base64}`),
            await MD(async () => {
              let e = await readRecordingState();
              e &&
                (await Mo(
                  Bo(e, r, {
                    screenshotRef: r,
                  })
                ));
            }),
            RD(() => kD(e, t, n)))
          : null
      )
      .then(async (e) => {
        if (e) {
          await MD(async () => {
            let t = await readRecordingState();
            t &&
              (await Mo(
                Ho(
                  Bo(t, r, {
                    description: e,
                  })
                )
              ));
          });
          return;
        }
        let t = await readRecordingState();
        if (!t || t.modelDegraded) return;
        let n = await Cu();
        n.allow ||
          (recordProviderFailure({
            source: `recording`,
            cls: n.reason === `no-key` ? `no-api-key` : `auth`,
            bodyExcerpt: `enrichment model-gap: gate denied (${n.reason})`,
          }),
          await MD(async () => {
            let e = await readRecordingState();
            e && !e.modelDegraded && (await Mo(Vo(e)));
          }));
      })
      .catch(() => {})
      .finally(() => {
        ND.delete(r);
      });
  ND.set(r, i);
}
async function VD() {
  let e = [...ND.values()];
  e.length !== 0 && (await Promise.race([Promise.allSettled(e), new Promise((e) => setTimeout(e, PD))]));
}
var HD = 500,
  UD = null;
async function WD(e, t, n) {
  let r = `${t}:react`;
  try {
    if (await hs(e, r)) return;
    let t = await zD(n);
    if (!t || (await hs(e, r))) return;
    await ms(e, r, `data:${t.mime};base64,${t.base64}`);
  } catch {}
}
function GD() {
  if (!UD) return;
  let { timer: e, sessionName: t, stepId: n, tabId: r } = UD;
  (clearTimeout(e), (UD = null), WD(t, n, r));
}
function KD(e, t, n) {
  (GD(),
    (UD = {
      timer: setTimeout(() => {
        ((UD = null), WD(e, t, n));
      }, HD),
      sessionName: e,
      stepId: t,
      tabId: n,
    }));
}
function qD(e) {
  chrome.tabs
    .sendMessage(e, {
      type: `RECORD_ARM`,
    })
    .catch(() => {});
}
function JD(e) {
  chrome.tabs
    .sendMessage(e, {
      type: `RECORD_DISARM`,
    })
    .catch(() => {});
}
function YD(e) {
  for (let t of Object.values(e.tabs)) JD(t.tabId);
}
async function XD(e, t) {
  if (Io(e, t) !== void 0) return !0;
  try {
    let n = await chrome.tabs.get(t);
    return n.windowId === e.scope.windowId && n.groupId === e.scope.groupId;
  } catch {
    return !1;
  }
}
async function ZD(e, t) {
  let n;
  try {
    n = await chrome.tabs.get(e);
  } catch {
    return {
      error: k(A(), `rec.tabGone`),
    };
  }
  if (!(await Cu()).allow)
    return {
      error: k(A(), `rec.noModel`),
    };
  let r = t;
  if (n.groupId == null || n.groupId === AD) {
    ((r ||= xt()), await zt(e, r));
    try {
      n = await chrome.tabs.get(e);
    } catch {
      return {
        error: k(A(), `rec.tabGone`),
      };
    }
  } else {
    let t = await readTabBinding(e);
    t ? (r = t.sessionName) : (r ||= xt());
  }
  return n.groupId == null || n.groupId === AD
    ? {
        error: k(A(), `rec.noGroup`),
      }
    : (await vs(r),
      await Mo(
        Fo({
          sessionName: r,
          groupId: n.groupId,
          windowId: n.windowId,
          startTabId: e,
          startUrl: n.url ?? ``,
        })
      ),
      qD(e),
      {
        ok: !0,
        session: r,
      });
}
async function QD(e) {
  (await MD(async () => {
    let e = await readRecordingState();
    return (e && YD(e), e);
  })) &&
    (GD(),
    await VD(),
    await MD(async () => {
      let t = await readRecordingState(),
        n = t ? await hD(t, e) : !1;
      (await No(), t && !n && (await vs(t.sessionName)));
    }));
}
function $D(e) {
  (async () => {
    let t = await MD(() => readRecordingState());
    !t || t.sessionName !== e || (await QD(`storage_limit`));
  })();
}
async function eO() {
  let e = await MD(async () => {
    let e = await readRecordingState();
    return (e && YD(e), await No(), e);
  });
  e && (await vs(e.sessionName));
}
async function tO(e) {
  let t = await MD(() => readRecordingState());
  return !t || t.sessionName !== e ? !1 : (await eO(), !0);
}
async function nO(e) {
  let t = await readRecordingState();
  if (!(!t || t.status === e))
    if (
      (await Mo({
        ...t,
        status: e,
      }),
      e === `paused`)
    )
      YD(t);
    else for (let e of Object.values(t.tabs)) qD(e.tabId);
}
function rO(e) {
  if (e.id == null) return;
  let t = e.id;
  MD(async () => {
    let n = await readRecordingState();
    if (!n || n.status !== `recording` || e.windowId !== n.scope.windowId || Io(n, t) !== void 0) return;
    (await ut(t, n.sessionName), await zt(t, n.sessionName));
    let { session: r } = Ro(n, t, e.openerTabId);
    await Mo(r);
  });
}
function iO(e, t, n) {
  t.status !== `complete` ||
    !Oo(n.url) ||
    MD(async () => {
      let t = await readRecordingState();
      if (!t || t.status !== `recording` || Io(t, e) === void 0) return;
      let { session: r } = zo(t, e, n.url, n.title);
      (r !== t && (await Mo(r)), qD(e));
    });
}
function aO(e) {
  MD(async () => {
    let t = await readRecordingState();
    if (t)
      if (await XD(t, e.tabId)) {
        let n = t;
        if ((Io(t, e.tabId) === void 0 && (n = await oO(t, e.tabId)), n.status === `paused`)) {
          await Mo({
            ...n,
            status: `recording`,
          });
          for (let e of Object.values(n.tabs)) qD(e.tabId);
        } else (n !== t && (await Mo(n)), qD(e.tabId));
      } else
        t.status === `recording` &&
          (await Mo({
            ...t,
            status: `paused`,
          }),
          YD(t));
  });
}
async function oO(e, t) {
  let { session: n } = Ro(e, t, void 0),
    r = ``,
    i;
  try {
    let e = await chrome.tabs.get(t);
    ((r = e.url ?? ``), (i = e.title));
  } catch {
    return n;
  }
  return zo(n, t, r, i).session;
}
function registerRecorder() {
  (is($D),
    chrome.runtime.onMessage.addListener((e, t, n) => {
      switch (e?.type) {
        case `RECORD_STEP`: {
          let n = t.tab?.id;
          if (n == null || !e.payload) return !1;
          let r = e.payload,
            i = zD(n);
          return (
            GD(),
            MD(async () => {
              let e = await readRecordingState();
              if (!e || e.status !== `recording`) return;
              let t = Lo(e, r, n);
              if (t === e) return;
              await Mo(t);
              let a = t.steps[t.steps.length - 1];
              (BD(t.sessionName, a, i), KD(t.sessionName, a.id, n));
            }),
            !1
          );
        }
        case `RECORD_RRWEB`: {
          let n = t.tab?.id,
            r = e.events;
          if (n == null || !Array.isArray(r) || r.length === 0) return !1;
          let i = typeof e.ts == `number` ? e.ts : 0;
          return (
            MD(async () => {
              let e = await readRecordingState();
              if (!e || e.status !== `recording`) return;
              let t = Io(e, n);
              t !== void 0 && (await gs(e.sessionName, t, i, JSON.stringify(r)));
            }),
            !1
          );
        }
        case `SIGNIFICANT_CHANGE`: {
          let e = t.tab?.id;
          if (e == null) return !1;
          let n = zD(e);
          return (
            MD(async () => {
              let t = await readRecordingState();
              if (!t || t.status !== `recording` || Io(t, e) === void 0) return;
              let r = t.steps[t.steps.length - 1];
              if (!r) return;
              let i = await n;
              i && (await ms(t.sessionName, `${r.id}:react`, `data:${i.mime};base64,${i.base64}`));
            }),
            !1
          );
        }
        case `RECORD_QUERY`: {
          let e = t.tab?.id;
          return e == null
            ? (n({
                armed: !1,
              }),
              !0)
            : (MD(async () => {
                let t = await readRecordingState();
                return !t || t.status !== `recording` ? !1 : XD(t, e);
              }).then((e) =>
                n({
                  armed: !!e,
                })
              ),
              !0);
        }
        case `START_RECORDING`:
          return (MD(() => ZD(e.tabId, e.sessionName)).then(n), !0);
        case `STOP_RECORDING`:
          return (
            QD().then(
              () =>
                n({
                  ok: !0,
                }),
              () =>
                n({
                  ok: !1,
                })
            ),
            !0
          );
        case `CANCEL_RECORDING`:
          return (
            eO().then(() =>
              n({
                ok: !0,
              })
            ),
            !0
          );
        case `PAUSE_RECORDING`:
          return (
            MD(() => nO(`paused`)).then(() =>
              n({
                ok: !0,
              })
            ),
            !0
          );
        case `RESUME_RECORDING`:
          return (
            MD(() => nO(`recording`)).then(() =>
              n({
                ok: !0,
              })
            ),
            !0
          );
        case `RETRY_DISTILL`:
          return (
            _D().then(() =>
              n({
                ok: !0,
              })
            ),
            !0
          );
        case `REDISTILL_REVIEW`:
          return (
            vD().then(() =>
              n({
                ok: !0,
              })
            ),
            !0
          );
        default:
          return !1;
      }
    }),
    chrome.tabs.onCreated.addListener(rO),
    chrome.tabs.onUpdated.addListener(iO),
    chrome.tabs.onActivated.addListener(aO));
}
