var wM = {
  none() {
    return [];
  },
  all() {
    return [
      {
        kind: `all`,
      },
    ];
  },
  file(e, t, n = {}) {
    return [
      {
        kind: `file`,
        operation: e,
        path: t,
        recursive: n.recursive,
      },
    ];
  },
  readFile(e) {
    return wM.file(`read`, e);
  },
  readTree(e) {
    return wM.file(`read`, e, {
      recursive: !0,
    });
  },
  writeFile(e) {
    return wM.file(`write`, e);
  },
  writeTree(e) {
    return wM.file(`write`, e, {
      recursive: !0,
    });
  },
  readWriteFile(e) {
    return wM.file(`readwrite`, e);
  },
  readWriteTree(e) {
    return wM.file(`readwrite`, e, {
      recursive: !0,
    });
  },
  searchTree(e) {
    return wM.file(`search`, e, {
      recursive: !0,
    });
  },
  conflict(e, t) {
    return e.some((e) => t.some((t) => TM(e, t)));
  },
};
function TM(e, t) {
  if (e.kind === "chat-page" || t.kind === "chat-page") return kiPageConflict(e, t);
  return e.kind === `all` || t.kind === `all` ? !0 : EM(e.operation, t.operation) ? OM(e, t) : !1;
}
function EM(e, t) {
  return DM(e) || DM(t);
}
function DM(e) {
  switch (e) {
    case `read`:
    case `search`:
      return !1;
    case `write`:
    case `readwrite`:
      return !0;
  }
}
function OM(e, t) {
  let n = kM(e.path),
    r = kM(t.path);
  if (n === r) return !0;
  let i = n.endsWith(`/`) ? n : `${n}/`,
    a = r.endsWith(`/`) ? r : `${r}/`;
  return (e.recursive === !0 && r.startsWith(i)) || (t.recursive === !0 && n.startsWith(a));
}
function kM(e) {
  let t = e.replaceAll(`\\`, `/`).replaceAll(/\/+/g, `/`).toLowerCase();
  return t.length > 1 && t.endsWith(`/`) ? t.slice(0, -1) : t;
}
