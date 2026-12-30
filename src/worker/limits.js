function hd(e, t) {
  let n = t
    .filter((e) => e.default && e.default.length >= 2)
    .map((e) => ({
      value: e.default,
      label: `「${e.label}」`,
    }));
  return n.length === 0
    ? e
    : e.map((e) => {
        let t = e.description;
        for (let { value: e, label: r } of n) t = t.split(e).join(r);
        return {
          description: t,
        };
      });
}
function gd(e, t, n = !1) {
  let r = n || e.steps.length === 0 ? t : e.steps;
  return {
    ...e,
    steps: hd(r, e.inputs),
  };
}
function _d(e, t = A()) {
  let n =
    e
      .split(/[\n。!?!?]/)
      .map((e) => e.trim())
      .find(Boolean) ?? ``;
  n = n.replace(/^\d{1,2}[.、)）]\s*/, ``);
  let r = n.match(/^Open\s+(https?:\/\/\S+?)(?:\s+in a new tab)?$/i);
  if (r)
    try {
      return k(t, `rec.openHost`, {
        host: new URL(r[1]).hostname.replace(/^www\./, ``),
      });
    } catch {}
  return n.length > 80 ? `${n.slice(0, 80)}…` : n;
}
function vd(e) {
  return Zu(e);
}
