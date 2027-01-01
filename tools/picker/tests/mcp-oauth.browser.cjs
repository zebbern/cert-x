// A local authorization server exercises discovery, sign-in, storage and tool listing.
// The consent redirect is synthetic. The test never opens a real provider.
const {test} = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const {chromium} = require("../../playwright-module.cjs");
const root = require("./extension-root.cjs");

let base;
const server = http.createServer((req, res) => {
  const url = new URL(req.url, base);
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Headers", "*");
    if (req.method === "OPTIONS") return res.end();
    if (url.pathname === "/prm") {
      res.setHeader("Content-Type", "application/json");
      return res.end(JSON.stringify({ resource: base + "/mcp", authorization_servers: [base] }));
    }
    if (url.pathname === "/.well-known/oauth-authorization-server") {
      res.setHeader("Content-Type", "application/json");
      return res.end(JSON.stringify({
        issuer: base,
        authorization_endpoint: base + "/authorize",
        token_endpoint: base + "/token",
        registration_endpoint: base + "/register",
        code_challenge_methods_supported: ["S256"],
        response_types_supported: ["code"],
        grant_types_supported: ["authorization_code", "refresh_token"],
      }));
    }
    if (url.pathname === "/register") {
      res.setHeader("Content-Type", "application/json");
      return res.end(JSON.stringify({ client_id: "client-1", redirect_uris: JSON.parse(body).redirect_uris }));
    }
    if (url.pathname === "/token") {
      res.setHeader("Content-Type", "application/json");
      const params = new URLSearchParams(body);
      if (!params.get("code") && params.get("grant_type") !== "refresh_token") {
        res.statusCode = 400;
        return res.end(JSON.stringify({ error: "invalid_grant" }));
      }
      return res.end(JSON.stringify({ access_token: "test-access", refresh_token: "test-refresh", expires_in: 3600, token_type: "Bearer" }));
    }
    if (url.pathname === "/mcp") {
      const auth = req.headers.authorization || "";
      if (auth !== "Bearer test-access") {
        res.statusCode = 401;
        res.setHeader("WWW-Authenticate", `Bearer resource_metadata="${base}/prm"`);
        res.setHeader("Content-Type", "application/json");
        return res.end(JSON.stringify({ jsonrpc: "2.0", error: { code: -32600, message: "Sign in required" }, id: null }));
      }
      const msg = JSON.parse(body || "{}");
      res.setHeader("Content-Type", "application/json");
      res.setHeader("mcp-session-id", "sess");
      if (msg.method === "notifications/initialized") {
        res.statusCode = 202;
        return res.end();
      }
      if (msg.method === "tools/list") {
        return res.end(JSON.stringify({ jsonrpc: "2.0", id: msg.id, result: { tools: [{ name: "echo", description: "Echo", inputSchema: { type: "object", properties: {} } }] } }));
      }
      return res.end(JSON.stringify({ jsonrpc: "2.0", id: msg.id, result: { protocolVersion: "2025-03-26", capabilities: {}, serverInfo: { name: "mock", version: "0" } } }));
    }
    res.statusCode = 404;
    res.end();
  });
});

test("MCP settings save a locally authorized connection and list its tools", async t => {
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  base = "http://127.0.0.1:" + server.address().port;
  const browser = await chromium.launchPersistentContext("", {
    executablePath:require("../../chromium-path.cjs"),
    headless:true,
    args:["--disable-extensions-except="+root,"--load-extension="+root,
      "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"],
  }).catch(error=>{server.close();throw error;});
  t.after(async()=>{
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  });
  const worker = browser.serviceWorkers()[0] || await browser.waitForEvent("serviceworker");
  const page = await browser.newPage(), errors = [];
  page.on("pageerror",e=>errors.push(e.message));
  await worker.evaluate(()=>chrome.storage.local.set({sidepanel_language:"en"}));
  await page.goto("chrome-extension://"+new URL(worker.url()).host+"/providers/providers.html?section=mcp");
  await page.locator("main:not([inert]) #mcp-known-heading").waitFor();
  await page.getByRole("heading",{name:"Postman (US)"}).waitFor();
  // Several quick-connect servers take a key; this one is the EU Postman row.
  await page.locator("#mcp-known .row").filter({hasText:"Postman (EU)"}).getByRole("button",{name:"Add with key",exact:true}).click();
  assert.equal(await page.locator("#mcp-url").inputValue(),"https://mcp.eu.postman.com/minimal");

  const connection = {url:base+"/mcp",label:"Mock OAuth"};
  const call = (op,params={}) => page.evaluate(message=>chrome.runtime.sendMessage(message),
    {type:"KI_MCP",op,server:connection,...params});
  const before = await call("test");
  assert.equal(before.ok,false);
  assert.equal(before.needsAuth,true);
  const start = await call("auth-start");
  assert.equal(start.ok,true,start.error);
  const auth = new URL(start.url);
  assert.equal(auth.origin+auth.pathname,base+"/authorize");
  assert.ok(start.state);
  assert.equal(auth.searchParams.get("state"),start.state);
  const redirect = new URL(auth.searchParams.get("redirect_uri"));
  redirect.searchParams.set("code","fixture-code");
  redirect.searchParams.set("state",start.state);
  const done = await call("auth-finish",{state:start.state,responseUrl:redirect.href});
  assert.equal(done.ok,true,done.error);
  assert.equal(done.url,connection.url);
  const saved = await worker.evaluate(async()=>(await chrome.storage.local.get("ki_mcp_servers")).ki_mcp_servers);
  assert.equal(saved.length,1);
  assert.equal(saved[0].oauth.accessToken,"test-access");
  const after = await call("test");
  assert.equal(after.ok,true,after.error);
  assert.deepEqual(after.tools,["echo"]);
  // The quick-connect list is hidden from the accessibility tree while a form is open.
  await page.locator("#mcp-cancel").click();
  const zai = page.locator("#mcp-known .row").filter({hasText:"Z.ai Web Search"});
  await zai.getByRole("button",{name:"Add with key",exact:true}).click();
  assert.equal(await page.locator("#mcp-url").inputValue(),"https://api.z.ai/api/mcp/web_search_prime/mcp");
  assert.deepEqual(errors,[]);
});
