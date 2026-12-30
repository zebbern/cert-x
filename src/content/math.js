var fullWidth = {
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
var superscript = {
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
var subscript = {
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
var mathSymbols = {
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
var wideCharacters = /[０-９Ａ-Ｚａ-ｚ＋－＝＾＿（）｛｝［］｜＼／．，：；]/g;
var superscriptCharacters = /[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖʳˢᵗᵘᵛʷˣʸᶻᴬᴮᴰᴱᴳᴴᴵᴶᴷᴸᴹᴺᴼᴾᴿᵀᵁⱽᵂ]+/g;
var subscriptCharacters = /[₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₒₓₕₖₗₘₙₚₛₜ]+/g;
var mathCharacters = new RegExp(
  Object.keys(mathSymbols)
    .map((e) => e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|"),
  "g"
);
function normalizeWidth(e) {
  return e.replace(wideCharacters, (e) => {
    const t = e.charCodeAt(0);
    return t >= 65296 && t <= 65305
      ? String(t - 65296)
      : t >= 65313 && t <= 65338
        ? String.fromCharCode(t - 65313 + 65)
        : t >= 65345 && t <= 65370
          ? String.fromCharCode(t - 65345 + 97)
          : (fullWidth[e] ?? e);
  });
}
function normalizeMath(e) {
  let t = normalizeWidth(e);
  t = t.replace(superscriptCharacters, (e) => `^{${[...e].map((e) => superscript[e] ?? e).join("")}}`);
  t = t.replace(subscriptCharacters, (e) => `_{${[...e].map((e) => subscript[e] ?? e).join("")}}`);
  t = t.replace(/√\s*\(((?:[^()]|\([^()]*\))*)\)/g, "\\sqrt{$1}");
  t = t.replace(/√\s*([^\s{}])/g, "\\sqrt{$1}");
  t = t.replace(
    mathCharacters,
    (e, t, n) => `${mathSymbols[e]}${/[A-Za-z]/.test(n[t + 1] ?? "") ? " " : ""}`
  );
  t = t.replace(/(?<!\\)%/g, "\\%");
  t = t.replace(/(?<!\\)\|/g, "\\vert{}");
  return t;
}
var mathPattern = /(?<!\\)(\$\$[\s\S]*?\$\$|\$[^\n$]+?\$)/g;
function mapMath(e) {
  return e
    .split(mathPattern)
    .map((e, t) => {
      if (t % 2 == 0) return e;
      const n = e.match(/^(\$\$?)([\s\S]*?)(\$\$?)$/);
      return n ? n[1] + normalizeMath(n[2]) + n[3] : e;
    })
    .join("");
}
var fencedCode = /(```[\s\S]*?```|~~~[\s\S]*?~~~)/g;
var inlineCode = /(`[^`\n]*`)/g;
function blockMath(e) {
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
var formulaTokens = /\\[a-zA-Z]|[_^{}]/;
var ordinaryWords = /[A-Za-z]{3,}\s+[A-Za-z]{3,}/;
var trailingOperator = /[-+*/=<>,;:(–—−]$/;
function looksLikeFormula(e) {
  return e.length === 0 ||
    /\n[ \t]*\n/.test(e) ||
    (/\s$/.test(e) && !/^\s/.test(e)) ||
    trailingOperator.test(e)
    ? false
    : formulaTokens.test(e)
      ? true
      : !ordinaryWords.test(e);
}
function normalizeDollars(e) {
  const t = /(?<!\\)(?<!\$)\$(?!\$)/g;
  let n = "";
  let r = 0;
  let i;
  for (; (i = t.exec(e)) !== null;) {
    const a = i.index;
    t.lastIndex = a + 1;
    const o = t.exec(e);
    if (!o) break;
    if (looksLikeFormula(e.slice(a + 1, o.index))) {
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
function replaceDelimited(e, t, n) {
  const r = [...e.matchAll(t)];
  if (r.length === 0) return null;
  const i = [...e.matchAll(n)];
  return i.length >= r.length ? null : (r[i.length].index ?? null);
}
function splitFormula(e, t) {
  const n = [...e.matchAll(/(?<!\\)\$\$/g)];
  const r = n.length % 2 == 1 ? n[n.length - 1].index : null;
  if (!t) return r === null ? e : `${e.slice(0, r)}\\$\\$${e.slice(r + 2)}`;
  const i = [
    r,
    replaceDelimited(e, /(?<!\\)\\\[/g, /(?<!\\)\\\]/g),
    replaceDelimited(e, /(?<!\\)\\\(/g, /(?<!\\)\\\)/g),
  ].filter((e) => e !== null);
  return i.length === 0 ? e : e.slice(0, Math.min(...i));
}
function prepareMath(e, t) {
  return splitFormula(
    mapMath(
      normalizeDollars(
        blockMath(e)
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
var displayMath = /(^|\n)[ \t]*\\\[(?:(?!\\\])[\s\S])*\\\][ \t]*$/;
function parseMath(e, t) {
  const n = t?.growing === true;
  return (n ? e.replace(displayMath, "$1") : e)
    .split(fencedCode)
    .map((e, t) =>
      t % 2 == 1
        ? e
        : e
            .split(inlineCode)
            .map((e, t) => (t % 2 == 1 ? e : prepareMath(e, n)))
            .join("")
    )
    .join("");
}
