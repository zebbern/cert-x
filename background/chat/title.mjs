// Chat history and the Chrome tab group use the same compact title.
// Keep the existing widths for the sidebar and for previously named groups.
const chineseLength = 8;
const wordCount = 4;
const titleLength = 32;
const han = /[\p{Script=Han}]/u;
const sites = [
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
const chineseRequest =
  /^(?:请|麻烦|帮我|帮忙|给我|我想|打开|开启|进入|去|到|在|用|使用|搜索|搜一下|搜|查询|查找|检索|找一下|找|看看|看一下|浏览|阅读|整理|总结|生成|创建|写一份|写|做一份|做)+/u;
const englishRequest =
  /^(?:please\s+)?(?:open|go to|navigate to|search for|search|find|look up|research|read|summarize|summarise|create|make|write|draft|use)\s+/i;
const stopwords = new Set([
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

function normalize(text) {
  return text.replace(/\s+/g, " ").trim();
}

function capitalize(word) {
  if (word === word.toUpperCase() || word.includes("-") || word.includes("/")) return word;
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

function keywords(text) {
  return text.split(/\s+/)
    .filter(word => word && !stopwords.has(word.toLowerCase()))
    .slice(0, wordCount)
    .map(capitalize)
    .join(" ");
}

function englishTitle(text) {
  const search = text.match(
    /\b(?:search(?: for)?|find|look up|research)\s+(.+?)(?:\s+(?:on|in|at)\s+(?:github|google|bing|youtube|reddit|x|twitter)\b|[.!?\n]|$)/i
  );
  const request = text.replace(englishRequest, "");
  const topic = normalize((search?.[1] || request)
    .replace(/\b(?:github|google|bing|youtube|reddit|twitter|x\.com)\b/gi, " ")
    .replace(/[()"“”‘’[\]{}]/g, " "));
  const trip = topic.match(
    /\b([A-Za-z][A-Za-z'.-]{1,20}(?:\s+[A-Za-z][A-Za-z'.-]{1,20})?)\s+(?:\d+\s*(?:day|days)\s*)?(?:trip|travel|itinerary|guide)\b/i
  );
  if (trip) return trip[1].split(/\s+/).map(capitalize).join(" ") + " Guide";
  const words = keywords(topic.replace(/[^\p{Letter}\p{Number}/_.+-]+/gu, " "));
  return (words || keywords(request) || request).slice(0, titleLength).trim() || null;
}

function chineseTopic(text) {
  const search = text.match(/(?:搜索|搜一下|搜|查询|查找|检索|找一下|找)([^，。！？；：\n]+)/u);
  if (search) return search[1];
  const about = text.match(/(?:关于|有关)([^，。！？；：\n]+)/u);
  if (about) return about[1];
  return text.split(/[，。！？；：\n]/u).map(s => s.trim()).filter(Boolean).at(-1) ?? text;
}

function stripRequest(text, normalizeSpaces) {
  for (const site of sites) text = text.replaceAll(site, " ");
  if (normalizeSpaces) text = normalize(text);
  while (chineseRequest.test(text)) text = text.replace(chineseRequest, "").trim();
  return text;
}

function shortChinese(text) {
  const title = text.replace(/\s+/g, "")
    .replace(/["'“”‘’《》「」『』（）()【】[\]{}]/g, "")
    .replace(/^(关于|有关|一个|一份|一下)+/u, "")
    .replace(/[，。！？；：、,.!?;:]+$/g, "");
  return Array.from(title).slice(0, chineseLength).join("");
}

function chineseTitle(text) {
  if (/(?:当前|这个|这篇)?页面.*(?:总结|摘要)/u.test(text)) return "页面总结";
  const topic = stripRequest(chineseTopic(text), true);
  const trip = topic.match(
    /([\p{Script=Han}A-Za-z][\p{Script=Han}A-Za-z·.-]{0,12})\s*\d+\s*(?:日|天)\s*(?:游|行程|旅游|旅行|攻略)?/u
  );
  if (trip && /攻略|行程|旅游|旅行|游/u.test(topic)) return shortChinese(trip[1] + "攻略");
  const title = shortChinese(topic
    .replace(/\d+\s*(?:日|天)\s*(?:游|行程|旅游|旅行)?/u, "")
    .replace(/(?:旅游|旅行|游玩|出行)?攻略/u, "攻略")
    .replace(/(?:怎么|如何|怎样)$/u, ""));
  if (title) return title;
  const fallback = stripRequest(text, false).replace(/^[\s，。！？；：、,.!?;:]+/u, "");
  return shortChinese(fallback) || shortChinese(text) || null;
}

export function titleFromMessage(message) {
  const text = normalize(message.replace(/https?:\/\/[^\s一-鿿＀-￯]+/gi, " "));
  if (!text) return null;
  return han.test(text) ? chineseTitle(text) : englishTitle(text);
}
