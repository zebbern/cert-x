// Only display numbers supplied by the service. A reset can be either a
// relative interval, an HTTP/ISO date or an absolute Unix timestamp.
function kiRateSnapshot(headers, status, now = Date.now()) {
  const get = key => headers.get(key)?.trim();
  function reset(raw, retry = false) {
    if (!raw) return null;
    if (/^\d+(\.\d+)?$/.test(raw)) {
      const value = Number(raw);
      if (retry || value < 1e9) return now + value * 1000;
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
  return rows.length || status === 429
    ? { rows, at:now, limited:status===429, waitUntil:reset(get("retry-after"),true) }
    : null;
}

function kiFallbackModel(models, current) {
  if (!current) return;
  const other = models.filter(m => m.connectionId !== current.connectionId || m.modelId !== current.modelId);
  return other.find(m => m.connectionId === current.connectionId) || other[0];
}

function kiMenuReference(info) {
  const text = info.selectionText?.trim() || "";
  if (!info.linkUrl) return text;
  try {
    const url = new URL(info.linkUrl);
    if (["http:", "https:"].includes(url.protocol) && !url.username && !url.password)
      return [text, url.href].filter(Boolean).join("\n");
  } catch {}
  return text;
}
