var _n = 8;
var vn = 4;
var yn = 32;
var bn = /[\p{Script=Han}]/u;
var xn = [
  "小红书",
  "微博",
  "知乎",
  "豆瓣",
  "哔哩哔哩",
  "bilibili",
  "B站",
  "百度",
  "谷歌",
  "Google",
  "必应",
  "Bing",
  "YouTube",
  "youtube",
  "Twitter",
  "twitter",
  "Reddit",
  "reddit",
];
var Sn =
  /^(?:请|麻烦|帮我|帮忙|给我|我想|打开|开启|进入|去|到|在|用|使用|搜索|搜一下|搜|查询|查找|检索|找一下|找|看看|看一下|浏览|阅读|整理|总结|生成|创建|写一份|写|做一份|做)+/u;
var Cn =
  /^(?:please\s+)?(?:open|go to|navigate to|search for|search|find|look up|research|read|summarize|summarise|create|make|write|draft|use)\s+/i;
var wn = new Set([
  "a",
  "an",
  "and",
  "are",
  "for",
  "from",
  "in",
  "me",
  "my",
  "of",
  "on",
  "please",
  "the",
  "to",
  "with",
]);
function Tn(e) {
  return e.replace(/\s+/g, " ").trim();
}
function En(e) {
  return e.replace(/https?:\/\/[^\s一-鿿＀-￯]+/gi, " ");
}
function Dn(e) {
  let t = e;
  for (let e of xn) t = t.replaceAll(e, " ");
  return t;
}
function On(e) {
  return e === e.toUpperCase() || e.includes("-") || e.includes("/")
    ? e
    : e.charAt(0).toUpperCase() + e.slice(1).toLowerCase();
}
function kn(e) {
  const t = e
    .replace(/\s+/g, "")
    .replace(/["'“”‘’《》「」『』（）()【】[\]{}]/g, "")
    .replace(/^(关于|有关|一个|一份|一下)+/u, "")
    .replace(/[，。！？；：、,.!?;:]+$/g, "");
  return Array.from(t).slice(0, _n).join("");
}
function An(e) {
  const t = e.match(/(?:搜索|搜一下|搜|查询|查找|检索|找一下|找)([^，。！？；：\n]+)/u);
  if (t?.[1]) return t[1];
  const n = e.match(/(?:关于|有关)([^，。！？；：\n]+)/u);
  return n?.[1]
    ? n[1]
    : (e
        .split(/[，。！？；：\n]/u)
        .map((e) => e.trim())
        .filter(Boolean)
        .at(-1) ?? e);
}
function jn(e) {
  let t = An(En(e));
  for (t = Dn(t), t = Tn(t); Sn.test(t);) t = t.replace(Sn, "").trim();
  if (e.match(/(?:当前|这个|这篇)?页面.*(?:总结|摘要)/u)) return "页面总结";
  const n = t.match(
    /([\p{Script=Han}A-Za-z][\p{Script=Han}A-Za-z·.-]{0,12})\s*\d+\s*(?:日|天)\s*(?:游|行程|旅游|旅行|攻略)?/u
  );
  return n?.[1] && /攻略|行程|旅游|旅行|游/u.test(t)
    ? kn(`${n[1]}攻略`)
    : ((t = t
        .replace(/\d+\s*(?:日|天)\s*(?:游|行程|旅游|旅行)?/u, "")
        .replace(/(?:旅游|旅行|游玩|出行)?攻略/u, "攻略")
        .replace(/(?:怎么|如何|怎样)$/u, "")),
      kn(t) || null);
}
function Mn(e) {
  const t = e.match(
    /\b(?:search(?: for)?|find|look up|research)\s+(.+?)(?:\s+(?:on|in|at)\s+(?:github|google|bing|youtube|reddit|x|twitter)\b|[.!?\n]|$)/i
  );
  return t?.[1] ? t[1] : e.replace(Cn, "");
}
function Nn(e) {
  let t = Mn(En(e));
  t = t
    .replace(/\b(?:github|google|bing|youtube|reddit|twitter|x\.com)\b/gi, " ")
    .replace(/[()"“”‘’[\]{}]/g, " ");
  t = Tn(t);
  const n = t.match(
    /\b([A-Za-z][A-Za-z'.-]{1,20}(?:\s+[A-Za-z][A-Za-z'.-]{1,20})?)\s+(?:\d+\s*(?:day|days)\s*)?(?:trip|travel|itinerary|guide)\b/i
  );
  return n?.[1]
    ? `${n[1].split(/\s+/).map(On).join(" ")} Guide`
    : t
        .replace(/[^\p{Letter}\p{Number}/_.+-]+/gu, " ")
        .split(/\s+/)
        .filter(Boolean)
        .filter((e) => !wn.has(e.toLowerCase()))
        .slice(0, vn)
        .map(On)
        .join(" ")
        .slice(0, yn)
        .trim() || null;
}
function Pn(e) {
  if (bn.test(e)) {
    let t = Dn(e);
    for (; Sn.test(t);) t = t.replace(Sn, "").trim();
    t = t.replace(/^[\s，。！？；：、,.!?;:]+/u, "");
    return kn(t) || kn(e) || null;
  }
  const t = Tn(e.replace(Cn, ""));
  return (
    (
      t
        .split(/\s+/)
        .filter(Boolean)
        .filter((e) => !wn.has(e.toLowerCase()))
        .slice(0, vn)
        .map(On)
        .join(" ") || t
    )
      .slice(0, yn)
      .trim() || null
  );
}
function titleFromMessage(e) {
  const t = Tn(En(e));
  return t ? ((bn.test(t) ? jn(t) : Nn(t)) ?? Pn(t)) : null;
}
