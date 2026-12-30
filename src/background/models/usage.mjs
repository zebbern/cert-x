import {retryAfter} from "./errors.mjs";

export function inputTokens({inputOther, inputCacheRead, inputCacheCreation}) {
  return inputOther + inputCacheRead + inputCacheCreation;
}

export function totalTokens(usage) {
  return inputTokens(usage) + usage.output;
}

export function emptyUsage() {
  return {inputOther: 0, output: 0, inputCacheRead: 0, inputCacheCreation: 0};
}

// Omission means unreported. A provider can explicitly report a free call.
function optionalTotal(key, previous, next) {
  if (previous[key] === undefined && next[key] === undefined) return {};
  return {[key]:(previous[key] ?? 0) + (next[key] ?? 0)};
}

export function mergeUsage(previous, next) {
  return {
    inputOther: previous.inputOther + next.inputOther,
    output: previous.output + next.output,
    ...optionalTotal("reasoningTokens", previous, next),
    ...optionalTotal("cost", previous, next),
    inputCacheRead: previous.inputCacheRead + next.inputCacheRead,
    inputCacheCreation: previous.inputCacheCreation + next.inputCacheCreation,
  };
}

// Only display numbers supplied by the service. A reset can be either a
// relative interval, an HTTP/ISO date or an absolute Unix timestamp.
export function rateSnapshot(headers, status, now = Date.now()) {
  const get = key => headers.get(key)?.trim();
  function reset(raw) {
    if (!raw) return null;
    if (/^\d+(\.\d+)?$/.test(raw)) {
      const value = Number(raw);
      if (value < 1e9) return now + value * 1000;
      return value < 1e12 ? value * 1000 : value;
    }
    if (/^(?:\d+(?:\.\d+)?(?:ms|s|m|h|d))+$/i.test(raw)) {
      let delay = 0;
      for (const [,n,u] of raw.toLowerCase().matchAll(/(\d+(?:\.\d+)?)(ms|s|m|h|d)/g))
        delay += Number(n) * ({ms:1,s:1000,m:60000,h:3600000,d:86400000})[u];
      return now + delay;
    }
    return Date.parse(raw) || null;
  }
  const count = raw => raw && /^\d+$/.test(raw) ? Number(raw) : null;
  const rows = [];
  for (const unit of ["requests","tokens"]) {
    const read = field => get("x-ratelimit-" + field + "-" + unit) ||
      get("anthropic-ratelimit-" + unit + "-" + field) ||
      (unit === "requests" ? get("x-ratelimit-" + field) || get("ratelimit-" + field) : null);
    const remaining = count(read("remaining"));
    if (remaining != null) rows.push({unit, remaining, limit:count(read("limit")), reset:reset(read("reset"))});
  }
  const delay = retryAfter(headers, now);
  return rows.length || status === 429
    ? { rows, at:now, limited:status===429, waitUntil:delay == null ? null : now + delay }
    : null;
}

// A reply can span several requests. Attach the running receipt to one row
// per step so the live panel and a replay of stored events agree after undo.
export function withReplyUsage(rows, event) {
  if (!event.uuid || !event.turnId || (!event.usage && !event.responseModel)) return rows;
  const index = rows.findLastIndex(row => row.stepUuid === event.uuid || row.kiResponseId === event.uuid);
  if (index < 0) return rows;
  const prior = rows.findLast(row => row.replyUsage?.turnId === event.turnId &&
    row.replyUsage.stepId !== event.uuid)?.replyUsage;
  const receipt = {
    stepId:event.uuid,
    turnId:event.turnId,
    model:event.responseModel,
    requested:event.requestedModel,
    requests:(prior?.requests ?? 0) + 1,
    priced:(prior?.priced ?? 0) + (event.usage?.cost === undefined ? 0 : 1),
    counts:mergeUsage(prior?.counts ?? emptyUsage(), event.usage ?? emptyUsage()),
  };
  return rows.with(index, {...rows[index],replyUsage:receipt});
}

// Account once per request, not once per rendered timeline item. The journal
// keeps actual spend even when the user edits a turn or compacts the chat.
export function addChatSpend(previous, event) {
  if ((event.type !== "step.end" && event.type !== "provider.usage") || !event.usage) return previous;
  const cost = event.usage.cost;
  const priced = Number.isFinite(cost) && cost >= 0;
  const summary = event.category === "summary";
  return {
    requests:(previous?.requests ?? 0) + 1,
    priced:(previous?.priced ?? 0) + Number(priced),
    cost:(previous?.cost ?? 0) + (priced ? cost : 0),
    summaries:(previous?.summaries ?? 0) + Number(summary),
    summariesPriced:(previous?.summariesPriced ?? 0) + Number(summary && priced),
    summaryCost:(previous?.summaryCost ?? 0) + (summary && priced ? cost : 0),
  };
}
