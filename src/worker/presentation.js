var bu = 4e3;
async function xu(e, t) {
  let n;
  try {
    return await Promise.race([
      e,
      new Promise((e) => {
        n = setTimeout(() => e(null), t);
      }),
    ]);
  } finally {
    n !== void 0 && clearTimeout(n);
  }
}
async function Su(e, t = bu) {
  try {
    if (!(await e.loadConnections()).length)
      return {
        allow: !1,
        reason: `no-key`,
      };
    let n = await xu(e.discover(), t);
    return !n || n.models.length > 0
      ? {
          allow: !0,
        }
      : n.failures.some((e) => e.kind === `auth`)
        ? {
            allow: !1,
            reason: `auth`,
          }
        : {
            allow: !0,
          };
  } catch {
    return {
      allow: !0,
    };
  }
}
function Cu(e = bu) {
  return Su(
    {
      loadConnections: readConnections,
      discover: chatModelCatalog,
    },
    e
  );
}
function wu(e) {
  switch (e.type) {
    case `navigate`:
      return `Open ${e.url || `the page`}`;
    case `create_tab`:
      return `Open ${e.url || `a new page`} in a new tab`;
    case `click`:
      return `Click "${e.label || e.selector || `element`}"`;
    case `input`:
      return `Type "${e.value ?? ``}" into ${e.label || e.selector || `field`}`;
    case `key`:
      return `Press ${e.key || `key`}`;
    default:
      return `Step`;
  }
}
var Tu = 2e4,
  Eu = 0,
  Du = () => !1,
  Ou = null;
function ku(e) {
  ((Du = e), Au());
}
function Au() {
  let e = Eu > 0 || Du();
  e && Ou === null
    ? (Ou = setInterval(() => {
        chrome.runtime.getPlatformInfo();
      }, Tu))
    : !e && Ou !== null && (clearInterval(Ou), (Ou = null));
}
function ju() {
  ((Eu += 1), Au());
  let e = !1;
  return () => {
    e || ((e = !0), --Eu, Au());
  };
}
