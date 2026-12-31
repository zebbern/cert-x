// Pacing for probes sent by hand. A third replay of one input that answers exactly as
// the two before it (same status, same length) has spent that probe class: payloads
// that share a bypass mechanism count as one. Said with the result, where the model
// looks next, instead of as a standing rule.
export const REPLAY_PACE_AT = 3;
// One entry per distinct input the chat replayed; a chat rarely reaches a hundred.
export const REPLAY_PACE_KEYS = 500;

// The input's identity: method, origin and path, and the names of its parameters,
// never their values, so every payload aimed at one input shares a key.
export function replayPaceKey({ method, url, body }, owner) {
  let fields = [];
  if (typeof body === 'string' && body.trim()) {
    try { fields = Object.keys(body.trim().startsWith('{') ? JSON.parse(body) : Object.fromEntries(new URLSearchParams(body))); } catch {}
  }
  const parsed = new URL(url);
  return [owner, String(method || 'GET').toUpperCase(), parsed.origin + parsed.pathname, [...parsed.searchParams.keys()].sort().join(','), fields.sort().join(',')].join(' ');
}

// entry is the map's record for this key, or undefined on the first replay. Returns
// the record to store and the hint once the input is spent.
export function replayPaceHint(entry, response) {
  const signature = String(response?.statusCode ?? '') + ' ' + String(response?.body ?? '').length;
  const record = { n: entry?.signature === signature ? entry.n + 1 : 1, signature };
  const hint = record.n >= REPLAY_PACE_AT
    ? `This input answered like the ${record.n - 1} replays before it (same status and size). Payloads that share a bypass class count as one: switch class, or move to the next input.`
    : null;
  return { record, hint };
}
