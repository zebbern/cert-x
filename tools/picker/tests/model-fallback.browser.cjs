// A turn whose key is rejected continues on the next configured model, and the
// transcript says which model failed and which answered.
const assert = require("node:assert/strict");
const fs = require("node:fs"), http = require("node:http"), os = require("node:os"), path = require("node:path");
const { chromium } = require("../../playwright-module.cjs");
const root = require("./extension-root.cjs");
const hits = [], errors = [];
// Two providers on one server: /dead rejects every key, /backup answers.
const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "*");
  if (req.method === "OPTIONS") return res.end();
  res.setHeader("Content-Type", "application/json");
  const dead = req.url.startsWith("/dead/");
  if (req.url.endsWith("/models")) return res.end(JSON.stringify({ data: [{ id: (dead ? "dead" : "backup") + "/one", name: dead ? "Dead key" : "Backup" }] }));
  if (!req.url.endsWith("/chat/completions")) return res.writeHead(404).end();
  for await (const part of req) void part;
  hits.push(req.url.split("/")[1]);
  if (dead) return res.writeHead(401).end(JSON.stringify({ error: { message: "Invalid API key", type: "auth_error", code: 401 } }));
  const event = (delta, finish_reason) => "data: " + JSON.stringify({ id: "demo", object: "chat.completion.chunk", model: "backup/one", choices: [{ index: 0, delta, finish_reason }] }) + "\n\n";
  res.writeHead(200, { "Content-Type": "text/event-stream" });
  res.end(event({ role: "assistant", content: "Answered by the backup model." }, null) + event({}, "stop") + "data: [DONE]\n\n");
});
const temp = fs.realpathSync(os.tmpdir());
const profile = fs.mkdtempSync(path.join(temp, "cert-x-fallback-"));
(async () => {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const host = "http://127.0.0.1:" + server.address().port;
  const context = await chromium.launchPersistentContext(profile, {
    headless: true, executablePath: require("../../chromium-path.cjs"), viewport: { width: 410, height: 844 },
    args: ["--disable-extensions-except=" + root, "--load-extension=" + root, "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"],
  });
  try {
    const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
    const origin = "chrome-extension://" + new URL(worker.url()).host;
    const page = await context.newPage();
    page.on("pageerror", e => errors.push(e.message));
    await page.goto(origin + "/pages/options.html");
    await worker.evaluate(host => chrome.storage.local.set({
      sidepanel_language: "en", sidepanel_approval_mode: "full_access",
      sidepanel_connections: [
        { id: "dead", label: "Dead", apiKey: "", presetId: "local", modelIds: ["dead/one"], host: host + "/dead/v1" },
        { id: "backup", label: "Backup", apiKey: "", presetId: "local", modelIds: ["backup/one"], host: host + "/backup/v1" },
      ],
      sidepanel_last_model_v2: { connectionId: "dead", modelId: "dead/one" },
    }), host);
    await page.goto(origin + "/pages/sidepanel.html");
    await page.locator(".ki-profile-control > button:enabled").waitFor();
    await page.locator(".wb-editor").first().fill("Which model answers?");
    await page.locator(".wb-send:enabled").click();
    // Dump the panel when the answer never comes: the endpoints hit and what the transcript shows.
    const diagnostic = async error => { console.error("hits", JSON.stringify(hits), "errors", JSON.stringify(errors)); console.error((await page.locator("body").innerText()).slice(0, 1500)); throw error; };
    await page.getByText("Answered by the backup model.", { exact: true }).waitFor({ timeout: 20000 }).catch(diagnostic);
    await page.locator(".ki-profile-control > button:enabled").waitFor();
    // The failed model once, the fallback once: no repeated attempt on a dead key.
    assert.deepEqual(hits, ["dead", "backup"]);
    const notice = page.locator(".wb-thread, main, body").first();
    assert.match(await notice.innerText(), /dead\/one failed: authorization rejected \(HTTP 401\)\. Continuing with backup\/one/);
    assert.equal(await page.locator(".wb-notice-error").count(), 0, "a continued turn leaves no actionable error");
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
    server.close();
    assert.equal(fs.realpathSync(profile), profile);
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
  }
  console.log("model fallback: passed");
})().catch(error => { console.error(error); process.exitCode = 1; });
