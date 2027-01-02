// What the workspace map reads off traffic and pages. Pure functions: the caller owns
// the stores. A request is a route with inputs; a page offers routes it has not sent.
const STATIC_TYPES = new Set(['image', 'font', 'media', 'stylesheet', 'object', 'csp_report', 'ping', 'websocket']);
const STATIC_EXTENSIONS = new Set(['js', 'mjs', 'css', 'map', 'png', 'jpg', 'jpeg', 'gif', 'svg', 'ico', 'webp', 'avif', 'bmp', 'woff', 'woff2', 'ttf', 'eot', 'otf', 'mp3', 'mp4', 'webm', 'ogg', 'wav']);
const LENGTHS = { route: 180, name: 120, value: 80 };
// An input named with one of these words keeps no example value: the application's own
// password or token is not something the map should hold.
const SECRET_WORDS = new Set(['password', 'passwd', 'pwd', 'pass', 'secret', 'token', 'csrf', 'xsrf', 'session', 'sid', 'auth', 'authorization', 'key', 'apikey', 'cookie', 'credential', 'otp', 'pin', 'ssn', 'cvv', 'code']);
const words = name => String(name).split(/[^A-Za-z0-9]+|(?<=[a-z0-9])(?=[A-Z])/).map(word => word.toLowerCase());
// A number, a UUID or a long hex string in a path names one record; the route is the rest.
function normalizePath(pathname) {
  return pathname.split('/').map(segment => /^\d+$/.test(segment) ? '{n}'
    : /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(segment) ? '{uuid}'
    : /^[0-9a-f]{16,}$/i.test(segment) ? '{hex}' : segment).join('/');
}
// The text of a request body: as given, or as webRequest hands it (raw bytes, or form data).
function bodyText(body) {
  if (typeof body === 'string') return body;
  if (Array.isArray(body?.raw)) return body.raw.map(part => part?.bytes ? new TextDecoder().decode(part.bytes) : '').join('');
  return body?.formData ? new URLSearchParams(Object.entries(body.formData).map(([name, values]) => [name, Array.isArray(values) ? values[0] : values])).toString() : '';
}
const isForm = text => /^[^=&\s]+=[^&]*(?:&[^=&\s]+=[^&]*)*$/.test(text);
// One level of a body, read by shape: form fields by name whatever the encoding, JSON by
// top-level key. A request's content type is not known when it is recorded.
export function bodyParams(body) {
  const text = bodyText(body).trim();
  if (!text || text.length > 65536) return [];
  if (/^[[{]/.test(text)) { try { const value = JSON.parse(text); return !value || typeof value !== 'object' || Array.isArray(value) ? [] : Object.entries(value).slice(0, 40).map(([name, item]) => [name, item === null ? 'null' : typeof item === 'object' ? (Array.isArray(item) ? '[…]' : '{…}') : String(item), 'json']); } catch { return []; } }
  if (/^--[^\s]+/.test(text) && /name="/.test(text)) return [...text.matchAll(/(?:^|;\s*)name="([^"]{1,200})"/g)].map(match => [match[1], null]);
  if (isForm(text)) return [...new URLSearchParams(text)].map(([name, value]) => [name, value, 'body']);
  return [];
}
// The route and inputs of one request, or null for a static asset and a non-HTTP URL.
export function surfaceOfRequest(request) {
  let url; try { url = new URL(request.url); } catch { return null; }
  if (!['http:', 'https:'].includes(url.protocol)) return null;
  const last = url.pathname.split('/').pop() || '', extension = last.includes('.') ? last.split('.').pop().toLowerCase() : '';
  if (STATIC_TYPES.has(request.type) || (extension && STATIC_EXTENSIONS.has(extension))) return null;
  const params = new Map();
  const add = (name, value, at = 'body') => {
    if (!name || params.has(name)) return;
    const secret = words(name).some(word => SECRET_WORDS.has(word));
    params.set(name, { name: name.slice(0, LENGTHS.name), in: at, ...(value && !secret ? { value: String(value).slice(0, LENGTHS.value) } : {}) });
  };
  for (const [name, value] of url.searchParams) add(name, value, 'query');
  for (const [name, value, at] of bodyParams(request.body)) add(name, value, at);
  return { method: String(request.method || 'GET').toUpperCase(), path: normalizePath(url.pathname).slice(0, LENGTHS.route), origin: url.origin, params: [...params.values()].slice(0, 30) };
}
// Requests first seen inside the window were made while the agent's script ran, so they
// are the agent's; everything else is what the application sends on its own.
export function surfacesOfRequests(requests, { within = null, agent = [] } = {}) {
  const surfaces = [];
  const mine = request => Boolean(within) && Number.isFinite(request.at) && request.at >= within[0] && request.at <= within[1];
  for (const request of requests || []) { const surface = surfaceOfRequest(request); if (surface) surfaces.push({ ...surface, agent: mine(request) }); }
  for (const request of agent) { const surface = surfaceOfRequest(request); if (surface) surfaces.push({ ...surface, agent: true }); }
  return surfaces;
}
// The links and forms a page offers, in the shape the page inventory returns.
export function surfacesOfInventory(inventory) {
  const surfaces = [];
  for (const link of inventory?.links || []) {
    let url; try { url = new URL(link.url); } catch { continue; }
    surfaces.push({ method: 'GET', path: normalizePath(url.pathname).slice(0, LENGTHS.route), origin: url.origin, params: (link.queryKeys || []).map(name => ({ name: name.slice(0, LENGTHS.name), in: 'query' })), agent: false });
  }
  for (const form of inventory?.forms || []) {
    let url; try { url = new URL(form.url); } catch { continue; }
    surfaces.push({ method: String(form.method || 'GET').toUpperCase(), path: normalizePath(url.pathname).slice(0, LENGTHS.route), origin: url.origin,
      params: (form.fields || []).map(field => ({ name: String(field.name).slice(0, LENGTHS.name), in: 'body' })), agent: false });
  }
  return surfaces;
}
