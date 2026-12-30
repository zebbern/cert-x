function _C(e, t, n) {
  if (e >= t) return t;
  const r = 420 + (t - e) * 1;
  return Math.min(t, e + Math.max(1, (r * n) / 1e3));
}
function vC(e, t) {
  if (t <= 0 || t >= e.length) return t;
  const n = e.charCodeAt(t - 1);
  return n >= 55296 && n <= 56319 ? t - 1 : t;
}
function yC(e) {
  let t = 0;
  let n = null;
  if (typeof requestAnimationFrame == "function") {
    t = requestAnimationFrame((r) => {
      t = 0;
      if (n !== null) {
        clearTimeout(n);
        n = null;
      }
      e(r);
    });
  }
  n = setTimeout(() => {
    n = null;
    t &&= (cancelAnimationFrame(t), 0);
    e(performance.now());
  }, 250);
  return () => {
    if (t) {
      cancelAnimationFrame(t);
    }
    if (n !== null) {
      clearTimeout(n);
    }
  };
}
var bC = 30;
function xC(e, t) {
  const [n, r] = React.useState(e);
  const i = React.useRef(e);
  const a = React.useRef(e.length);
  i.current = e;
  React.useEffect(() => {
    if (!t && a.current >= e.length) {
      a.current = e.length;
      r(e);
      return;
    }
    if (a.current > e.length) {
      a.current = 0;
      r("");
    }
    let n = () => {};
    let o = performance.now();
    let s = 0;
    const c = (e) => {
      const n = Math.min(100, e - o);
      o = e;
      const c = i.current.length;
      if (a.current < c) {
        a.current = _C(a.current, c, n);
        if (e - s >= bC || a.current >= c) {
          s = e;
          r(i.current.slice(0, vC(i.current, Math.floor(a.current))));
        }
      }
      if (t || a.current < i.current.length) {
        l();
      }
    };
    const l = () => {
      n = yC(c);
    };
    l();
    return () => n();
  }, [t, e]);
  return n;
}
