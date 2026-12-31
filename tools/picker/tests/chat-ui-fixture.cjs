const assert = require("node:assert/strict");
const fs = require("node:fs"), http = require("node:http"), os = require("node:os"), path = require("node:path");
const { chromium } = require("../../playwright-module.cjs");
const root = require("./extension-root.cjs");
const errors = [];
const requests = [], endpoints = [];
let response, catalog, answers = 0;

// Only the local synthetic text catalog and its canned replies are used.
const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "*");
  if (req.method === "OPTIONS") return res.end();
  res.setHeader("Content-Type", "application/json");
  if (req.url.endsWith("/models")) {
    if (typeof catalog === "function") return catalog(req,res);
    if (catalog) return res.end(JSON.stringify({data:catalog}));
    const name = req.url.startsWith("/reader/") ? "Preferred Text" : "Text";
    return res.end(JSON.stringify({data: [{id: "example/text", name}]}));
  }
  if (!req.url.endsWith("/chat/completions")) return res.writeHead(404).end();
  const chunks = [];
  for await (const part of req) chunks.push(part);
  const body = JSON.parse(Buffer.concat(chunks).toString());
  requests.push(body);
  endpoints.push(req.url);
  const { model, stream } = body;
  const reply = typeof response === "function" ? await response(body,requests.length) : { role: "assistant", content: response };
  if (typeof reply === "function") return reply(res);
  const {usage, servedModel = model, ...message} = reply;
  answers++;
  if (!stream) return res.end(JSON.stringify({ id: "demo", model, choices: [{ index: 0, message, finish_reason: "stop" }] }));
  const event = (delta, finish_reason) => "data: " + JSON.stringify({
    id: "demo", model:servedModel, object: "chat.completion.chunk", choices: [{ index: 0, delta, finish_reason }],
  }) + "\n\n";
  res.writeHead(200, { "Content-Type": "text/event-stream" });
  const receipt = usage ? "data: " + JSON.stringify({id:"demo",model:servedModel,choices:[],usage}) + "\n\n" : "";
  res.end(event(message, null) + event({}, message.tool_calls ? "tool_calls" : "stop") + receipt + "data: [DONE]\n\n");
});

async function openPanel(profile, restart, use, connection) {
  const context = await chromium.launchPersistentContext(profile, {
    headless: true, executablePath: require("../../chromium-path.cjs"), viewport: { width: 410, height: 844 },
    args: ["--disable-extensions-except=" + root, "--load-extension=" + root, "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"],
  });
  try {
    const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
    const origin = "chrome-extension://" + new URL(worker.url()).host;
    const page = await context.newPage();
    page.on("pageerror", e => { errors.push(e.message); console.error(e); });
    await page.goto(origin + "/pages/options.html");
    if (!restart) await worker.evaluate(provider => chrome.storage.local.set({
      sidepanel_language: "en", sidepanel_connections: [provider],
    }), {id:"local", label:"Sample", apiKey:"", presetId:"local", ...connection,
      host:"http://127.0.0.1:" + server.address().port + "/v1"});

    await page.goto(origin + "/pages/sidepanel.html");
    if (!catalog) await page.locator(".wb-model-name").filter({ hasText: "Text" }).waitFor();
    await page.locator(".ki-profile-control > button:enabled").waitFor();
    await use(page, answer => { response = answer; }, requests, endpoints);
  } finally { await context.close(); }
}

async function withProfile(run, {models, connection} = {}) {
  catalog = models;
  const temp = fs.realpathSync(os.tmpdir());
  const profile = fs.mkdtempSync(path.join(temp, "cert-x-chat-ui-"));
  try {
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    await run((restart, use) => openPanel(profile, restart, use, connection));
    assert.deepEqual(errors, []);
  } finally {
    server.close();
    assert.equal(path.dirname(profile), temp);
    assert.equal(fs.realpathSync(profile), profile);
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
  }
}
module.exports = { withProfile, get answers() { return answers; } };
