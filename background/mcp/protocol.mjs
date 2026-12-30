// Shared wire-format helpers. Network, credentials and session ownership
// stay with the existing connection, separate from parsing provider data.
export function kiMcpSlug(value) {
  // Existing model-visible aliases and saved selections use this width.
  return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "").slice(0, 24) || "server";
}

export function kiMcpSchema(schema) {
  if (!schema || typeof schema !== "object" || Array.isArray(schema)) return {type:"object",properties:{}};
  const result = {...schema,type:"object"};
  delete result.$schema;
  delete result.additionalProperties;
  if (!result.properties || typeof result.properties !== "object") result.properties = {};
  return result;
}

export function kiMcpFail(status,detail,url) {
  let message = detail, host = "";
  try { message = JSON.parse(detail)?.error?.message || detail; } catch {}
  try { host = new URL(url).host; } catch {}
  if (/api key rejected/i.test(message) && /postman\.com$/i.test(host)) {
    message = host.startsWith("mcp.eu.")
      ? "Postman rejected this API key. mcp.eu.postman.com only accepts a key created in the EU Postman account. A key from postman.com belongs on https://mcp.postman.com/minimal."
      : "Postman rejected this API key. Paste only the key from Postman Settings, API keys. It starts with PMAK-.";
  } else if (/api key required/i.test(message)) {
    message = "This server requires a token. Paste the API key in the Token field.";
  } else {
    message = "HTTP " + status + (message ? ": " + message : "");
  }
  throw Error(message);
}

export async function kiMcpRead(response) {
  const type = response.headers.get("content-type") || "";
  const text = await response.text();
  if (!type.includes("text/event-stream")) {
    if (!text) return null;
    try { return JSON.parse(text); }
    catch { throw Error("the server did not return JSON-RPC"); }
  }
  let last = null;
  for (const line of text.split("\n")) {
    if (!line.startsWith("data:")) continue;
    const data = line.slice(5).trim();
    if (!data || data === "[DONE]") continue;
    try { last = JSON.parse(data); } catch {}
  }
  if (!last) throw Error("the server sent an empty event stream");
  return last;
}

// Preserve the existing transcript budgets for plain text and raw fallback
// JSON so switching to the module never changes a saved tool result.
export function kiMcpText(result) {
  if (!result) return "";
  if (typeof result === "string") return result.slice(0,100000);
  if (!Array.isArray(result.content) || !result.content.length) return JSON.stringify(result).slice(0,20000);
  return result.content.map(part=>{
    if (!part || typeof part !== "object") return String(part);
    if (part.type === "text") return part.text || "";
    if (part.type === "image") return "[image]";
    if (part.type === "resource" && part.resource) return part.resource.text || part.resource.uri || "[resource]";
    return JSON.stringify(part);
  }).join("\n").slice(0,100000);
}
