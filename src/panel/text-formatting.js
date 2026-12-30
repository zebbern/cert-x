var Ym = {
  "＋": "+",
  "－": "-",
  "＝": "=",
  "＾": "^",
  "＿": "_",
  "（": "(",
  "）": ")",
  "｛": "{",
  "｝": "}",
  "［": "[",
  "］": "]",
  "｜": "|",
  "＼": "\\",
  "／": "/",
  "．": ".",
  "，": ",",
  "：": ":",
  "；": ";",
};
var Xm = {
  "⁰": "0",
  "¹": "1",
  "²": "2",
  "³": "3",
  "⁴": "4",
  "⁵": "5",
  "⁶": "6",
  "⁷": "7",
  "⁸": "8",
  "⁹": "9",
  "⁺": "+",
  "⁻": "-",
  "⁼": "=",
  "⁽": "(",
  "⁾": ")",
  ⁿ: "n",
  ᵃ: "a",
  ᵇ: "b",
  ᶜ: "c",
  ᵈ: "d",
  ᵉ: "e",
  ᶠ: "f",
  ᵍ: "g",
  ʰ: "h",
  ⁱ: "i",
  ʲ: "j",
  ᵏ: "k",
  ˡ: "l",
  ᵐ: "m",
  ᵒ: "o",
  ᵖ: "p",
  ʳ: "r",
  ˢ: "s",
  ᵗ: "t",
  ᵘ: "u",
  ᵛ: "v",
  ʷ: "w",
  ˣ: "x",
  ʸ: "y",
  ᶻ: "z",
  ᴬ: "A",
  ᴮ: "B",
  ᴰ: "D",
  ᴱ: "E",
  ᴳ: "G",
  ᴴ: "H",
  ᴵ: "I",
  ᴶ: "J",
  ᴷ: "K",
  ᴸ: "L",
  ᴹ: "M",
  ᴺ: "N",
  ᴼ: "O",
  ᴾ: "P",
  ᴿ: "R",
  ᵀ: "T",
  ᵁ: "U",
  ⱽ: "V",
  ᵂ: "W",
};
var Zm = {
  "₀": "0",
  "₁": "1",
  "₂": "2",
  "₃": "3",
  "₄": "4",
  "₅": "5",
  "₆": "6",
  "₇": "7",
  "₈": "8",
  "₉": "9",
  "₊": "+",
  "₋": "-",
  "₌": "=",
  "₍": "(",
  "₎": ")",
  ₐ: "a",
  ₑ: "e",
  ₒ: "o",
  ₓ: "x",
  ₕ: "h",
  ₖ: "k",
  ₗ: "l",
  ₘ: "m",
  ₙ: "n",
  ₚ: "p",
  ₛ: "s",
  ₜ: "t",
};
var Qm = {
  π: "\\pi",
  ι: "\\iota",
  α: "\\alpha",
  β: "\\beta",
  γ: "\\gamma",
  δ: "\\delta",
  ε: "\\epsilon",
  ζ: "\\zeta",
  η: "\\eta",
  θ: "\\theta",
  κ: "\\kappa",
  λ: "\\lambda",
  μ: "\\mu",
  ν: "\\nu",
  ξ: "\\xi",
  ρ: "\\rho",
  σ: "\\sigma",
  τ: "\\tau",
  υ: "\\upsilon",
  φ: "\\phi",
  χ: "\\chi",
  ψ: "\\psi",
  ω: "\\omega",
  Γ: "\\Gamma",
  Δ: "\\Delta",
  Θ: "\\Theta",
  Λ: "\\Lambda",
  Ξ: "\\Xi",
  Π: "\\Pi",
  Σ: "\\Sigma",
  Φ: "\\Phi",
  Ψ: "\\Psi",
  Ω: "\\Omega",
  "∫": "\\int",
  "∑": "\\sum",
  "∏": "\\prod",
  "±": "\\pm",
  "×": "\\times",
  "÷": "\\div",
  "≤": "\\leq",
  "≥": "\\geq",
  "≠": "\\neq",
  "∞": "\\infty",
  "∂": "\\partial",
  "∇": "\\nabla",
  "∈": "\\in",
  "∉": "\\notin",
  "⊂": "\\subset",
  "∪": "\\cup",
  "∩": "\\cap",
  "⇒": "\\Rightarrow",
  "→": "\\to",
  "−": "-",
  "·": "\\cdot",
};
var $m = /[０-９Ａ-Ｚａ-ｚ＋－＝＾＿（）｛｝［］｜＼／．，：；]/g;
var eh = /[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖʳˢᵗᵘᵛʷˣʸᶻᴬᴮᴰᴱᴳᴴᴵᴶᴷᴸᴹᴺᴼᴾᴿᵀᵁⱽᵂ]+/g;
var th = /[₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₒₓₕₖₗₘₙₚₛₜ]+/g;
var nh = new RegExp(
  Object.keys(Qm)
    .map((e) => e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|"),
  "g"
);
function rh(e) {
  return e.replace($m, (e) => {
    const t = e.charCodeAt(0);
    return t >= 65296 && t <= 65305
      ? String(t - 65296)
      : t >= 65313 && t <= 65338
        ? String.fromCharCode(t - 65313 + 65)
        : t >= 65345 && t <= 65370
          ? String.fromCharCode(t - 65345 + 97)
          : (Ym[e] ?? e);
  });
}
function ih(e) {
  let t = rh(e);
  t = t.replace(eh, (e) => `^{${[...e].map((e) => Xm[e] ?? e).join("")}}`);
  t = t.replace(th, (e) => `_{${[...e].map((e) => Zm[e] ?? e).join("")}}`);
  t = t.replace(/√\s*\(((?:[^()]|\([^()]*\))*)\)/g, "\\sqrt{$1}");
  t = t.replace(/√\s*([^\s{}])/g, "\\sqrt{$1}");
  t = t.replace(nh, (e, t, n) => `${Qm[e]}${/[A-Za-z]/.test(n[t + 1] ?? "") ? " " : ""}`);
  t = t.replace(/(?<!\\)%/g, "\\%");
  t = t.replace(/(?<!\\)\|/g, "\\vert{}");
  return t;
}
var ah = /(?<!\\)(\$\$[\s\S]*?\$\$|\$[^\n$]+?\$)/g;
function oh(e) {
  return e
    .split(ah)
    .map((e, t) => {
      if (t % 2 == 0) return e;
      const n = e.match(/^(\$\$?)([\s\S]*?)(\$\$?)$/);
      return n ? n[1] + ih(n[2]) + n[3] : e;
    })
    .join("");
}
var sh = /(```[\s\S]*?```|~~~[\s\S]*?~~~)/g;
var ch = /(`[^`\n]*`)/g;
function lh(e) {
  return e
    .replace(/(^|\n)(\$\$)[ \t]+([^\n]+)$/gm, (e, t, n, r) =>
      r.trimEnd().endsWith("$$") ? e : `${t}${n}\n${r}`
    )
    .replace(
      /^([^\n$][^\n]*?)[ \t]+(\$\$)$/gm,
      `$1
$2`
    );
}
var uh = /\\[a-zA-Z]|[_^{}]/;
var dh = /[A-Za-z]{3,}\s+[A-Za-z]{3,}/;
var fh = /[-+*/=<>,;:(–—−]$/;
function ph(e) {
  return e.length === 0 || /\n[ \t]*\n/.test(e) || (/\s$/.test(e) && !/^\s/.test(e)) || fh.test(e)
    ? false
    : uh.test(e)
      ? true
      : !dh.test(e);
}
function mh(e) {
  const t = /(?<!\\)(?<!\$)\$(?!\$)/g;
  let n = "";
  let r = 0;
  let i;
  for (; (i = t.exec(e)) !== null;) {
    const a = i.index;
    t.lastIndex = a + 1;
    const o = t.exec(e);
    if (!o) break;
    if (ph(e.slice(a + 1, o.index))) {
      n += e.slice(r, o.index + 1);
      r = o.index + 1;
      t.lastIndex = o.index + 1;
    } else {
      n += `${e.slice(r, a)}\\$`;
      r = a + 1;
      t.lastIndex = a + 1;
    }
  }
  return n + e.slice(r);
}
function hh(e, t, n) {
  const r = [...e.matchAll(t)];
  if (r.length === 0) return null;
  const i = [...e.matchAll(n)];
  return i.length >= r.length ? null : (r[i.length].index ?? null);
}
function gh(e, t) {
  const n = [...e.matchAll(/(?<!\\)\$\$/g)];
  const r = n.length % 2 == 1 ? n[n.length - 1].index : null;
  if (!t) return r === null ? e : `${e.slice(0, r)}\\$\\$${e.slice(r + 2)}`;
  const i = [r, hh(e, /(?<!\\)\\\[/g, /(?<!\\)\\\]/g), hh(e, /(?<!\\)\\\(/g, /(?<!\\)\\\)/g)].filter(
    (e) => e !== null
  );
  return i.length === 0 ? e : e.slice(0, Math.min(...i));
}
function _h(e, t) {
  return gh(
    oh(
      mh(
        lh(e)
          .replace(
            /(^|\n\n)(\\begin\{[a-zA-Z]+\*?\}[\s\S]*?\\end\{[a-zA-Z]+\*?\})/g,
            (e, t, n) => `${t}$$\n${n}\n$$`
          )
          .replace(/＄([^＄\n]+?)＄/g, (e, t) => `$${t}$`)
          .replace(/(?<!\\)\\\[([\s\S]*?)(?<!\\)\\\]/g, (e, t, n, r) => {
            const i =
              r.lastIndexOf(
                `
`,
                n - 1
              ) + 1;
            const a = r.indexOf(
              `
`,
              n + e.length
            );
            const o = r.slice(i, n);
            const s = r.slice(n + e.length, a === -1 ? r.length : a);
            return /^[ \t]*$/.test(o) && /^[ \t]*$/.test(s)
              ? `$$\n${t}\n$$`
              : `$$${t.trim().replace(/\s*\n\s*/g, " ")}$$`;
          })
          .replace(/(?<!\\)\\\(([\s\S]*?)(?<!\\)\\\)/g, (e, t) => `$${t}$`)
          .replace(/(^|\n\n)\$\$((?:(?!\$\$)[^\n])+?)\$\$(?=\n\n|$)/g, (e, t, n) => `${t}$$\n${n}\n$$`)
      )
    ),
    t
  );
}
var vh = /(^|\n)[ \t]*\\\[(?:(?!\\\])[\s\S])*\\\][ \t]*$/;
function yh(e, t) {
  const n = t?.growing === true;
  return (n ? e.replace(vh, "$1") : e)
    .split(sh)
    .map((e, t) =>
      t % 2 == 1
        ? e
        : e
            .split(ch)
            .map((e, t) => (t % 2 == 1 ? e : _h(e, n)))
            .join("")
    )
    .join("");
}
