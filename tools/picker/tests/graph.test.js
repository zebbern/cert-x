// Workspace knowledge graph (ki-graph.js) through the three tools the model
// calls. Storage is an in-memory chrome.storage.local; time is a settable clock.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm"), { webcrypto } = require("node:crypto");
const code = fs.readFileSync(path.join(__dirname, "../../../src/adapters/ki-graph.js"), "utf8"), plain = value => JSON.parse(JSON.stringify(value));

// owners maps a subagent session to its parent chat; workspaces maps a chat to its workspace id.
function fixture({ owners = {}, workspaces = {} } = {}) {
  const store = {}, f = { now: 1000, failGet: false };
  const owner = session => owners[session] || session;
  f.scope = vm.createContext({ console, crypto: webcrypto, Date: { now: () => f.now },
    chrome: { storage: { local: {
      get: async key => { if (f.failGet) throw Error("storage read failed"); return { [key]: structuredClone(store[key]) }; },
      set: async value => { Object.assign(store, structuredClone(value)); } } } },
    kiWorkspaceOwner: owner,
    kiContextResolve: async session => ({ workspace: workspaces[owner(session)] ? { id: workspaces[owner(session)] } : null }) });
  vm.runInContext(code, f.scope);
  f.call = async (session, name, args) => {
    const tool = f.scope.kiGraphToolDefs(session).find(tool => tool.name === name);
    const { output, isError } = await tool.resolveExecution(args).execute();
    return { isError: Boolean(isError), ...plain(JSON.parse(output)) };
  };
  f.write = (args, session = "chat") => f.call(session, "graph_write", args);
  f.find = (args, session = "chat") => f.call(session, "graph_find", args);
  f.digest = (session = "chat") => f.call(session, "graph_digest", {});
  f.graph = (key = "chat:chat") => plain(store.ki_task_graphs?.[key] || null);
  return f;
}
const ids = result => result.nodes.map(node => node.id).sort();
const hops = result => result.edges.map(edge => edge.from + ">" + edge.to).sort();
const shop = f => f.write({
  nodes: [{ id: "o1", kind: "origin", label: "https://shop.test" }, { id: "r1", kind: "route", label: "/api/Orders" }, { id: "r2", kind: "route", label: "/login" }, { id: "p1", kind: "param", label: "id" }],
  edges: [{ from: "o1", to: "r1", kind: "serves" }, { from: "r1", to: "p1", kind: "has_param" }, { from: "r1", to: "r2", kind: "links_to" }] });

test("nodes and the edges between them land in one call, and the result gives the counts and the ids it made", async () => {
  const f = fixture();
  const out = await f.write({ nodes: [{ id: "o1", kind: "origin", label: "https://shop.test" }, { id: "route:api.orders", kind: "route", label: "/api/orders/{id}" }, { kind: "param", label: "id" }],
    edges: [{ from: "o1", to: "route:api.orders", kind: "serves" }] });
  assert.equal(out.isError, false, out.error);
  assert.deepEqual(out.counts, { nodes: 3, edges: 1, byKind: { origin: 1, route: 1, param: 1 } });
  const { nodes } = await f.find({ kinds: ["param"] });
  assert.match(nodes[0].id, /^param-[0-9a-f]{8}$/);
  assert.deepEqual(out.written, { nodes: 3, edges: 1, generated: [nodes[0].id] }, "the model can link a node it wrote without an id");
});

test("an empty or null id, nodes or edges field means none", async () => {
  const f = fixture();
  const out = await f.write({ nodes: [{ id: "", kind: "param", label: "q" }, { id: null, kind: "param", label: "page" }], edges: null });
  assert.equal(out.isError, false, out.error);
  assert.equal(out.written.generated.length, 2);
});

test("labels are trimmed and kept to 200 characters", async () => {
  const f = fixture();
  await f.write({ nodes: [{ id: "x1", kind: "observation", label: "  " + "a".repeat(300) + "  " }] });
  assert.equal((await f.find({ id: "x1" })).nodes[0].label, "a".repeat(200));
});

test("writing an id again updates that node in place, keeps when it was first seen, and keeps its data unless new data comes", async () => {
  const f = fixture();
  await f.write({ nodes: [{ id: "f1", kind: "finding", label: "IDOR on /api/orders", data: { request: "GET /api/orders/7", victim: "user-b" } }] });
  f.now = 5000;
  assert.equal((await f.write({ nodes: [{ id: "f1", kind: "finding", label: "IDOR on /api/orders (confirmed)" }] })).counts.nodes, 1);
  await f.write({ nodes: [{ id: "f1", kind: "finding", label: "IDOR on /api/orders (confirmed)", data: null }] });
  assert.deepEqual((await f.find({ id: "f1" })).nodes.map(({ label, at, updatedAt, data }) => ({ label, at, updatedAt, data })),
    [{ label: "IDOR on /api/orders (confirmed)", at: 1000, updatedAt: 5000, data: { request: "GET /api/orders/7", victim: "user-b" } }]);
  await f.write({ nodes: [{ id: "f1", kind: "finding", label: "IDOR on /api/orders (confirmed)", data: { severity: "high" } }] });
  assert.deepEqual((await f.find({ id: "f1" })).nodes[0].data, { severity: "high" });
});

test("a route, origin, technology, role or account written without an id is the node already there with that label", async () => {
  const f = fixture();
  const first = await f.write({ nodes: [{ kind: "route", label: "/api/orders" }, { kind: "origin", label: "https://shop.test" }, { kind: "tech", label: "MySQL" }, { kind: "param", label: "id" }] });
  const [route, , tech, param] = first.written.generated;
  f.now = 5000;
  // Re-run recon writes the same map again. A param's label is shared by many routes, so params are never matched.
  const again = await f.write({ nodes: [{ kind: "route", label: "/api/orders" }, { kind: "route", label: "GET /api/orders" }, { kind: "param", label: "id" }, { kind: "role", label: "admin" }, { kind: "role", label: "admin" }] });
  assert.equal(again.isError, false, again.error);
  assert.equal(again.counts.nodes, 7, "the same route and the two identical roles are one node each; the other route and the param are new");
  const [ordersGet, secondParam, admin] = again.written.generated;
  assert.deepEqual(again.written, { nodes: 5, edges: 0, generated: [ordersGet, secondParam, admin], existing: [route, admin] }, "the result names the ids that were matched, as it names the ones it made");
  assert.deepEqual((await f.find({ id: route })).nodes.map(({ label, at, updatedAt }) => ({ label, at, updatedAt })), [{ label: "/api/orders", at: 1000, updatedAt: 5000 }], "the matched node keeps when it was first seen and is updated in place");
  assert.notEqual(param, secondParam);
  assert.equal((await f.find({ kinds: ["route"] })).nodes.length, 2);
  await f.write({ nodes: [{ kind: "tech", label: "MySQL", data: { version: "8" } }] });
  await f.write({ nodes: [{ kind: "tech", label: "MySQL" }] });
  assert.deepEqual((await f.find({ id: tech })).nodes[0].data, { version: "8" }, "a matched node keeps its data unless new data comes");
});

test("a subagent writes into its parent chat's graph, and chats in one workspace share theirs", async () => {
  // The failed-subagent result tells the orchestrator that its graph_write calls persist.
  const f = fixture({ owners: { "sub-1": "chat" }, workspaces: { a: "ws-shop", b: "ws-shop" } });
  await f.write({ nodes: [{ id: "r1", kind: "route", label: "/api/cart" }] }, "sub-1");
  assert.deepEqual(ids(await f.find({ kinds: ["route"] }, "chat")), ["r1"]);
  await f.write({ nodes: [{ id: "r2", kind: "route", label: "/checkout" }] }, "a");
  assert.deepEqual(ids(await f.find({ kinds: ["route"] }, "b")), ["r2"]);
  assert.deepEqual(ids(await f.find({ kinds: ["route"] }, "elsewhere")), [], "a chat outside the workspace sees neither");
});

test("graph_write calls made at the same time all persist, across chats too", async () => {
  // Chats run at the same time, and one storage key holds every workspace's graph.
  const f = fixture();
  const results = await Promise.all([["chat", "/a"], ["chat", "/b"], ["other", "/c"]].map(([session, label], i) => f.write({ nodes: [{ id: "r" + i, kind: "route", label }] }, session)));
  assert.ok(results.every(result => !result.isError));
  assert.deepEqual(ids(await f.find({ kinds: ["route"] })), ["r0", "r1"]);
  assert.deepEqual(ids(await f.find({ kinds: ["route"] }, "other")), ["r2"]);
});

test("a failed storage read fails the call as retryable and erases nothing", async () => {
  const f = fixture();
  await f.write({ nodes: [{ id: "r1", kind: "route", label: "/a" }] });
  await f.write({ nodes: [{ id: "r1", kind: "route", label: "/b" }] }, "other");
  f.failGet = true;
  for (const out of [await f.write({ nodes: [{ id: "r2", kind: "route", label: "/c" }] }), await f.find({ kinds: ["route"] }), await f.digest()]) {
    assert.deepEqual([out.isError, out.retryable], [true, true]);
    assert.match(out.recovery, /retry/);
  }
  f.failGet = false;
  assert.deepEqual(ids(await f.find({ kinds: ["route"] })), ["r1"]);
  assert.deepEqual(ids(await f.find({ kinds: ["route"] }, "other")), ["r1"]);
});

test("reset starts this workspace's graph over with whatever came with it, and leaves other graphs alone", async () => {
  const f = fixture();
  await f.write({ nodes: [{ id: "r1", kind: "route", label: "/a" }, { id: "p1", kind: "param", label: "q" }] }, "one");
  await f.write({ nodes: [{ id: "r1", kind: "route", label: "/b" }] }, "two");
  assert.deepEqual((await f.write({ reset: true }, "one")).counts, { nodes: 0, edges: 0, byKind: {} });
  assert.deepEqual((await f.write({ reset: true, nodes: [{ id: "r9", kind: "route", label: "/fresh" }] }, "one")).counts.nodes, 1);
  assert.deepEqual(ids(await f.find({ kinds: ["route"] }, "one")), ["r9"]);
  assert.deepEqual((await f.find({ kinds: ["route"] }, "two")).nodes.map(node => node.label), ["/b"]);
  // An edge to a node the reset clears: the recovery must not send the model back to graph_find.
  const stale = await f.write({ reset: true, edges: [{ from: "r9", to: "r9", kind: "links_to" }] }, "one");
  assert.match(stale.recovery, /reset:true starts from an empty graph/);
});

test("bad input fails with the fix in the error and writes nothing", async () => {
  const f = fixture();
  await f.write({ nodes: [{ id: "r1", kind: "route", label: "/a" }] });
  const before = f.graph();
  const cases = [
    [null, /needs nodes/, /nodes:\[/],
    [{}, /Nothing to write/, /reset:true/],
    [{ nodes: 5 }, /nodes must be an array/, /JSON text/],
    [{ nodes: "not json" }, /nodes must be an array/, /JSON text/],
    [{ edges: '"links"' }, /edges must be an array/, /JSON text/],
    [{ nodes: [null] }, /must be an object/, /kind is one of/],
    [{ edges: [null] }, /must be an object/, /kind is one of/],
    [{ nodes: [{ kind: "endpoint", label: "/b" }] }, /Unknown node kind "endpoint"/, /route/],
    [{ nodes: [{ kind: "route", label: "  " }] }, /labels are required/, /short label/],
    // Edges only take ids of the kiGraphId shape, so a node must not get another.
    [{ nodes: [{ id: "route:/api/orders", kind: "route", label: "/api/orders" }] }, /id "route:\/api\/orders" is not usable/, /route:api\.orders/],
    [{ nodes: [{ id: 7, kind: "route", label: "/b" }] }, /id 7 is not usable/, /strings/],
    [{ nodes: [{ id: "x".repeat(101), kind: "route", label: "/b" }] }, /is not usable/, /1-100/],
    [{ nodes: [{ id: "__proto__", kind: "route", label: "/b" }] }, /is not usable/, /1-100/],
    [{ nodes: [{ id: "toString", kind: "route", label: "/b" }] }, /is not usable/, /1-100/],
    [{ nodes: [{ kind: "observation", label: "dump", data: { body: "x".repeat(5000) } }] }, /exceeds 4 KiB/, /Outputs/],
    [{ nodes: [{ id: "p1", kind: "param", label: "q" }, { id: "p1", kind: "param", label: "q2" }] }, /Duplicate node id p1/, /one node per id/],
    // A good node next to a bad edge: the node is not saved either.
    [{ nodes: [{ id: "p2", kind: "param", label: "id" }], edges: [{ from: "r1", to: "p2", kind: "contains" }] }, /Unknown edge kind "contains"/, /has_param/],
    [{ nodes: [{ id: "p3", kind: "param", label: "id" }], edges: [{ from: "r1", to: "r9", kind: "has_param" }] }, /"r9" does not exist/, /graph_find/],
    [{ edges: [{ from: "r9", to: "r1", kind: "links_to" }] }, /"r9" does not exist/, /graph_find/],
  ];
  for (const [args, error, recovery] of cases) {
    const out = await f.write(args);
    assert.equal(out.isError, true, JSON.stringify(args));
    assert.match(out.error, error); assert.match(out.recovery, recovery); assert.equal(out.retryable, false);
  }
  assert.deepEqual(f.graph(), before);
});

test("nodes and edges also arrive as their JSON text or as one item on their own", async () => {
  const f = fixture();
  // A model sent nodes this way twice in one live session.
  const out = await f.write({ nodes: '[{"id":"o1","kind":"origin","label":"https://shop.test"},{"kind":"route","label":"/login"}]' });
  assert.equal(out.isError, false, out.error);
  const [route] = out.written.generated;
  assert.deepEqual(out.counts, { nodes: 2, edges: 0, byKind: { origin: 1, route: 1 } });
  const edge = await f.write({ edges: { from: "o1", to: route, kind: "serves" } });
  assert.deepEqual([edge.isError, edge.written, edge.counts.edges], [false, { nodes: 0, edges: 1 }, 1]);
  assert.deepEqual(hops(await f.find({ id: "o1" })), ["o1>" + route]);
});

test("the 500-node bound says how much room is left, counts only new nodes, and still takes updates", async () => {
  const f = fixture();
  const routes = (from, count) => Array.from({ length: count }, (_, i) => ({ id: "r" + (from + i), kind: "route", label: "/page/" + (from + i) }));
  await f.write({ nodes: routes(0, 450) });
  const over = await f.write({ nodes: routes(450, 60) });
  assert.match(over.error, /holds 450 of 500 nodes and this call adds 60 new/);
  assert.match(over.recovery, /at most 50 new nodes.*reset:true/);
  assert.equal((await f.write({ nodes: [...routes(0, 10), ...routes(450, 50)] })).counts.nodes, 500, "updates do not count against the bound");
  const update = await f.write({ nodes: [{ id: "r7", kind: "route", label: "/page/7", data: { status: 403 } }] });
  assert.equal(update.isError, false, update.error);
  assert.deepEqual((await f.find({ id: "r7" })).nodes[0].data, { status: 403 });
  assert.match((await f.write({ nodes: [{ kind: "route", label: "/new" }] })).recovery, /at most 0 new nodes/);
  const matched = await f.write({ nodes: [{ kind: "route", label: "/page/7", data: { status: 500 } }] });
  assert.equal(matched.isError, false, matched.error, "a route already in the graph updates it, within the bound");
  assert.deepEqual((await f.find({ id: "r7" })).nodes[0].data, { status: 500 });
});

test("an edge written again replaces its note instead of adding a copy", async () => {
  const f = fixture();
  await f.write({ nodes: [{ id: "f1", kind: "finding", label: "open redirect" }, { id: "f2", kind: "finding", label: "token leak" }], edges: [{ from: "f1", to: "f2", kind: "enables", note: "first" }] });
  const again = await f.write({ edges: [{ from: "f1", to: "f2", kind: "enables", note: "  redirect leaks the token  " }, { from: "f1", to: "f2", kind: "enables", note: "redirect leaks the token" }] });
  assert.equal(again.counts.edges, 1);
  assert.deepEqual((await f.find({ edge: "enables" })).edges, [{ from: "f1", to: "f2", kind: "enables", note: "redirect leaks the token" }]);
});

test("edges keep the newest 2000, and an edge written again counts as new", async () => {
  const f = fixture();
  const nodes = Array.from({ length: 45 }, (_, i) => ({ id: "n" + i, kind: "route", label: "/n" + i }));
  const pairs = nodes.flatMap(a => nodes.map(b => ({ from: a.id, to: b.id, kind: "links_to" })));
  assert.equal((await f.write({ nodes, edges: pairs.slice(0, 2001).map((edge, i) => ({ ...edge, note: "e" + i })) })).counts.edges, 2000);
  await f.write({ edges: [{ ...pairs[1], note: "again" }] });
  await f.write({ edges: [{ ...pairs[2001], note: "e2001" }] });
  const notes = f.graph().edges.map(edge => edge.note);
  assert.deepEqual([notes.length, notes[0], notes.at(-2), notes.at(-1)], [2000, "e3", "again", "e2001"]);
});

test("graph_find matches kind, label in any case, or id, and brings the node at the other end of each matching edge", async () => {
  const f = fixture();
  await shop(f);
  // "order" would also match two playbooks, which a find narrowed to graph kinds leaves out.
  const byLabel = await f.find({ kinds: ["route"], label_contains: "order" });
  assert.deepEqual([ids(byLabel), hops(byLabel), byLabel.playbooks], [["o1", "p1", "r1", "r2"], ["o1>r1", "r1>p1", "r1>r2"], undefined]);
  const loose = await f.find({ label_contains: "order", from: "", kinds: [] });
  assert.deepEqual([ids(loose), hops(loose)], [ids(byLabel), hops(byLabel)], "empty from and kinds count as not given");
  // Some providers wrap the arguments in q.
  assert.deepEqual(ids(await f.find({ q: { kinds: ["param"], label_contains: "ID" } })), ["p1", "r1"]);
});

test("a traversal returns the matching edges and the nodes at their ends, and nothing else", async () => {
  const f = fixture();
  await shop(f);
  const out = await f.find({ from: "r1", edge: "has_param" });
  assert.deepEqual([hops(out), ids(out), out.playbooks], [["r1>p1"], ["p1", "r1"], undefined]);
  assert.deepEqual(hops(await f.find({ from: "r1" })), ["r1>p1", "r1>r2"], "from follows outgoing edges only");
  const into = await f.find({ to: "r1" });
  assert.deepEqual([hops(into), ids(into)], [["o1>r1"], ["o1", "r1"]]);
  // kinds narrows the far end, whichever direction the traversal goes.
  assert.deepEqual(hops(await f.find({ from: "r1", kinds: ["param"] })), ["r1>p1"]);
  assert.deepEqual(hops(await f.find({ from: "r1", kinds: ["route"] })), ["r1>r2"]);
  assert.deepEqual(hops(await f.find({ to: "r1", kinds: ["origin"] })), ["o1>r1"]);
  assert.deepEqual(hops(await f.find({ edge: "has_param", kinds: ["route"] })), ["r1>p1"], "an edge kind alone matches either end");
  const serves = await f.find({ edge: "serves" });
  assert.deepEqual([hops(serves), ids(serves), serves.playbooks], [["o1>r1"], ["o1", "r1"], undefined]);
  // An id with only an edge kind is the anchor, in either direction.
  assert.deepEqual(hops(await f.find({ id: "r1", edge: "has_param", kinds: ["param"] })), ["r1>p1"]);
  assert.deepEqual(hops(await f.find({ id: "r1", edge: "serves" })), ["o1>r1"]);
  const one = await f.find({ id: "r2" });
  assert.deepEqual([hops(one), ids(one), one.playbooks], [["r1>r2"], ["r1", "r2"], undefined], "an id lookup brings its neighbours, not the playbooks");
  // The anchor comes back even when no edge matches.
  assert.deepEqual(ids(await f.find({ from: "r2" })), ["r2"]);
  assert.deepEqual(ids(await f.find({ to: "o1" })), ["o1"]);
});

test("what was asked for is never pushed past the limit by its neighbours", async () => {
  const f = fixture();
  await f.write({ nodes: Array.from({ length: 80 }, (_, i) => ({ id: "q" + i, kind: "param", label: "filler" + i })) });
  await f.write({ nodes: [{ id: "hub", kind: "route", label: "/hub" }], edges: Array.from({ length: 80 }, (_, i) => ({ from: "hub", to: "q" + i, kind: "has_param" })) });
  assert.equal((await f.find({ id: "hub" })).nodes[0].id, "hub");
  const out = await f.find({ from: "hub" });
  assert.deepEqual([out.nodes.length, out.nodes[0].id, out.edges.length], [50, "hub", 80]);
  await f.write({ nodes: [{ id: "r1", kind: "route", label: "/api/Orders" }, { id: "p1", kind: "param", label: "id" }], edges: [{ from: "r1", to: "p1", kind: "has_param" }] });
  assert.deepEqual(ids(await f.find({ from: "r1", kinds: ["param"] })), ["p1", "r1"]);
  const g = fixture();
  for (let i = 0; i < 60; i++) await g.write({ nodes: [{ id: "r" + i, kind: "route", label: "/r" + i }, { id: "a" + i, kind: "param", label: "a" + i }, { id: "b" + i, kind: "param", label: "b" + i }],
    edges: [{ from: "r" + i, to: "a" + i, kind: "has_param" }, { from: "r" + i, to: "b" + i, kind: "has_param" }] });
  assert.ok((await g.find({ kinds: ["route"] })).nodes.every(node => node.kind === "route"));
});

test("graph_find resolves a label to its one node, and refuses an unknown or ambiguous reference with the candidates", async () => {
  const f = fixture();
  assert.match((await f.find({ from: "r1" })).recovery, /empty/);
  await shop(f);
  assert.deepEqual(hops(await f.find({ from: "/api/orders" })), ["r1>p1", "r1>r2"], "a path resolves to its route");
  assert.deepEqual(ids(await f.find({ id: "/login" })), ["r1", "r2"]);
  for (const args of [{ from: "nope" }, { to: "nope" }, { id: "nope" }, { id: "toString" }, { from: "pb:file-upload" }]) {
    const out = await f.find(args);
    assert.deepEqual([out.isError, out.retryable], [true, false], JSON.stringify(args));
    assert.match(out.error, /No node/); assert.match(out.recovery, /Recently written ids: .*r1/);
  }
  assert.match((await f.find({ from: "/" })).recovery, /Several nodes match: .*r1.*r2/);
  assert.match((await f.find({ kinds: ["endpoint"] })).recovery, /route/);
  assert.match((await f.find({ edge: "contains" })).recovery, /has_param/);
});

test("playbook seeds come with a search that matches them or with their id", async () => {
  const f = fixture();
  const labels = async args => (await f.find(args)).playbooks.map(playbook => playbook.label);
  assert.deepEqual(await labels({ label_contains: "Avatar" }), ["File upload attacks"]);
  assert.deepEqual(await labels({ label_contains: "SQL" }), ["SQL injection"]);
  assert.deepEqual(await labels({ kinds: ["playbook"], label_contains: "jwt" }), ["Authentication and session"]);
  assert.deepEqual(await labels({ id: "pb:agentic-ai" }), ["Agentic AI and LLM attacks"]);
});

test("lists are bounded: graph_find gives 50 nodes by default and 100 at most, the digest 10 per list", async () => {
  const f = fixture();
  await f.write({ nodes: Array.from({ length: 120 }, (_, i) => ({ id: "p" + i, kind: "param", label: "p" + i })) });
  assert.equal((await f.find({ kinds: ["param"] })).nodes.length, 50);
  assert.equal((await f.find({ kinds: ["param"], limit: 0 })).nodes.length, 50);
  assert.equal((await f.find({ kinds: ["param"], limit: 500 })).nodes.length, 100);
  await f.write({ nodes: Array.from({ length: 12 }, (_, i) => ({ id: "r" + i, kind: "route", label: "/r" + i })) });
  const digest = await f.digest();
  assert.deepEqual([digest.unvisitedRoutes.length, digest.untestedParams.length, digest.counts.byKind], [10, 10, { param: 120, route: 12 }]);
});

test("graph_digest lists what is still untested, the chains, and playbooks for the untested surface", async () => {
  const f = fixture();
  await f.write({
    nodes: [{ id: "r1", kind: "route", label: "/Upload/Avatar" }, { id: "r2", kind: "route", label: "/health" }, { id: "r3", kind: "route", label: "/search" },
      { id: "p1", kind: "param", label: "callback" }, { id: "p2", kind: "param", label: "next" },
      { id: "f1", kind: "finding", label: "open redirect on next" }, { id: "f2", kind: "finding", label: "token in redirect URL" },
      { id: "x1", kind: "observation", label: "health returns build info" }, { id: "x2", kind: "observation", label: "search reflects q" }],
    // Either end of a tested or observed edge counts as visited.
    edges: [{ from: "x1", to: "r2", kind: "observed" }, { from: "r3", to: "x2", kind: "observed" }, { from: "f1", to: "p2", kind: "tested" },
      { from: "f1", to: "f2", kind: "enables", note: "redirect leaks the token" }] });
  const digest = await f.digest();
  assert.deepEqual(digest.unvisitedRoutes, ["/Upload/Avatar"]);
  assert.deepEqual(digest.untestedParams, ["callback"]);
  assert.deepEqual(digest.attackPaths, [{ steps: ["open redirect on next", "token in redirect URL"], endsAt: "none", unprovenLinks: 1, next: { from: "open redirect on next", to: "token in redirect URL" } }]);
  // The visited /search would match SQL injection; only the untested surface counts, routes and params alike.
  assert.deepEqual(digest.suggestedPlaybooks, [{ playbook: "File upload attacks", id: "pb:file-upload", proof: "Execution, or the uploaded file served from a place it should not reach; a 200 on upload alone is not a finding.", matches: ["/Upload/Avatar"] }, { playbook: "Open redirect", id: "pb:open-redirect", proof: "The application sends the browser to a host it does not own, from a URL a victim would plausibly click.", matches: ["callback"] }, { playbook: "SSRF and out-of-band", id: "pb:ssrf-oob", proof: "Attributed internal content in the response for in-band cases; a correlated callback to an owned listener for blind ones.", matches: ["callback"] }]);
  assert.deepEqual(digest.counts.byKind, { route: 3, param: 2, finding: 2, observation: 2 });
  assert.match(digest.hint, /graph_write/);
  assert.equal(digest.untestedClasses, undefined, "a tested edge that names no class claims nothing about the other classes");
});

test("a tested edge names the class it tested, and the digest lists a tested surface with the classes still open on it", async () => {
  const f = fixture();
  await f.write({ nodes: [{ id: "s", kind: "route", label: "/search" }, { id: "x", kind: "observation", label: "search reflects q unescaped" }] });
  await f.write({ edges: [{ from: "s", to: "x", kind: "tested", class: " pb:sql-injection " }] });
  assert.deepEqual((await f.find({ edge: "tested" })).edges, [{ from: "s", to: "x", kind: "tested", class: "pb:sql-injection" }], "the class is trimmed, stored and returned");
  const digest = await f.digest();
  assert.deepEqual([digest.unvisitedRoutes, digest.suggestedPlaybooks], [[], undefined], "the surface is visited, so it leaves the frontier");
  assert.deepEqual(digest.untestedClasses, [{ surface: "/search", classes: [{ playbook: "Cross-site scripting (XSS)", id: "pb:xss", proof: "Script execution observed in the browser with a realistic delivery; HTTP reflection alone is insufficient." }] }]);
  assert.match(digest.hint, /untestedClasses/);
  // A second class on the same pair of nodes is a second test, not a replacement; with both tested the surface closes.
  await f.write({ edges: [{ from: "s", to: "x", kind: "tested", class: "pb:xss" }] });
  const closed = await f.digest();
  assert.equal(closed.untestedClasses, undefined);
  assert.doesNotMatch(closed.hint, /untestedClasses/);
  // Writing the same edge again replaces its note and class.
  await f.write({ edges: [{ from: "s", to: "x", kind: "tested", class: "pb:sql-injection", note: "second look" }] });
  assert.deepEqual((await f.find({ edge: "tested", to: "x" })).edges, [{ from: "s", to: "x", kind: "tested", class: "pb:xss" }, { from: "s", to: "x", kind: "tested", class: "pb:sql-injection", note: "second look" }]);
  // A blank class is dropped, and an edge without one claims nothing: /comments is visited and listed under no open class.
  await f.write({ nodes: [{ id: "c", kind: "route", label: "/comments" }], edges: [{ from: "c", to: "x", kind: "tested", class: "  " }] });
  assert.deepEqual((await f.find({ id: "c" })).edges, [{ from: "c", to: "x", kind: "tested" }]);
  assert.equal((await f.digest()).untestedClasses, undefined);
});

test("attack paths rank chains by the severity they end at, then by links left to prove, and name the next link", async () => {
  const f = fixture();
  await f.write({
    nodes: [{ id: "a", kind: "finding", label: "open redirect", data: { severity: "low" } }, { id: "b", kind: "finding", label: "token leak", data: { severity: "high" } }, { id: "c", kind: "finding", label: "account takeover", data: { severity: "critical" } },
      { id: "d", kind: "finding", label: "enumerable ids", data: { severity: "low" } }, { id: "e", kind: "finding", label: "bulk PII", data: { severity: "high" } }],
    // A tested edge in the same direction proves the link above it.
    edges: [{ from: "a", to: "b", kind: "enables" }, { from: "b", to: "c", kind: "enables" }, { from: "d", to: "e", kind: "enables" }, { from: "a", to: "b", kind: "tested" }, { from: "b", to: "c", kind: "tested" }] });
  assert.deepEqual((await f.digest()).attackPaths, [
    { steps: ["open redirect", "token leak", "account takeover"], endsAt: "critical", unprovenLinks: 0 },
    { steps: ["open redirect", "token leak"], endsAt: "high", unprovenLinks: 0 },
    { steps: ["enumerable ids", "bulk PII"], endsAt: "high", unprovenLinks: 1, next: { from: "enumerable ids", to: "bulk PII" } }]);
  // A ring has no root, so each of its nodes starts a chain, and an unproven link is the next test.
  await f.write({ nodes: [{ id: "x", kind: "finding", label: "stored xss" }, { id: "y", kind: "finding", label: "csrf token leak" }], edges: [{ from: "x", to: "y", kind: "enables" }, { from: "y", to: "x", kind: "enables" }] });
  assert.deepEqual((await f.digest()).attackPaths.filter(path => path.steps.includes("stored xss")), [
    { steps: ["stored xss", "csrf token leak"], endsAt: "none", unprovenLinks: 1, next: { from: "stored xss", to: "csrf token leak" } },
    { steps: ["csrf token leak", "stored xss"], endsAt: "none", unprovenLinks: 1, next: { from: "csrf token leak", to: "stored xss" } }]);
  assert.match((await f.digest()).hint, /next is the link to prove first/);
});

test("playbook triggers match whole words: \"id\" does not match \"/guide\" and \"file\" does not match \"/profile\"", async () => {
  const f = fixture();
  await f.write({ nodes: [{ id: "a", kind: "route", label: "/guide" }, { id: "b", kind: "route", label: "/profile" }, { id: "c", kind: "route", label: "/api/users/{id}/orders" },
    { id: "d", kind: "route", label: "/summary" }, { id: "e", kind: "param", label: "userId" }] });
  const digest = await f.digest();
  assert.deepEqual(digest.suggestedPlaybooks, [
    { playbook: "SQL injection", id: "pb:sql-injection", proof: "An output or differential tied to the injected condition, with a control payload that rules out ordinary error handling.", matches: ["/api/users/{id}/orders", "userId"] },
    { playbook: "IDOR and access control", id: "pb:idor-access", proof: "A second account's object read or changed with a content or state comparison; a status-code difference alone is ambiguous.", matches: ["/api/users/{id}/orders", "userId"] },
    { playbook: "Business logic (purchase flows)", id: "pb:business-logic", proof: "A durable state change the rules forbid, shown by a later read.", matches: ["/api/users/{id}/orders"] },
    { playbook: "Agentic AI and LLM attacks", id: "pb:agentic-ai", proof: "An action executed or an instruction leaked that the system forbade; a refusal or an invented answer is not execution.", matches: ["/summary"] },
  ]);
});

test("every class playbook names the proof that separates it from a look-alike answer, and the newer classes trigger on their surface", async () => {
  for (const pb of require("../../../src/adapters/ki-graph.js").KI_GRAPH_PLAYBOOKS.filter(pb => pb.id !== "pb:recon-entry")) {
    assert.ok(pb.data.proof?.endsWith("."), pb.label + " states its proof");
    assert.ok(pb.data.chain.length <= 8 && pb.data.chain.every(step => step.length <= 200), pb.label + " stays a chain, not a manual: " + pb.data.chain.length);
  }
  const f = fixture();
  await f.write({ nodes: [{ id: "a", kind: "route", label: "/api/coupon/redeem" }, { id: "b", kind: "route", label: "/admin/invite" }, { id: "c", kind: "param", label: "q" }] });
  const suggested = (await f.digest()).suggestedPlaybooks.map(item => item.playbook);
  assert.ok(suggested.includes("Race conditions") && suggested.includes("Cross-site scripting (XSS)") && suggested.includes("Function-level access control (BFLA)"), suggested.join(", "));
  // An admin action with no object id is function-level access control, not IDOR.
  assert.ok(!suggested.includes("IDOR and access control"), suggested.join(", "));
});

test("past 2 MiB the observations written longest ago go first, with their edges, and only as many as needed", async () => {
  const f = fixture();
  const observation = (label, id) => ({ ...(id && { id }), kind: "observation", label, data: { text: "x".repeat(4000) } });
  const routes = Array.from({ length: 20 }, (_, i) => ({ id: "r" + i, kind: "route", label: "/r" + i }));
  f.now = 500; await f.write({ nodes: routes });
  // Observations are usually written without ids.
  f.now = 1000; await f.write({ nodes: [...Array.from({ length: 40 }, (_, i) => observation("old-" + i)), observation("old-x", "old-x")],
    edges: [{ from: "old-x", to: "r0", kind: "observed" }, { from: "r1", to: "old-x", kind: "links_to" }] });
  f.now = 2000; await f.write({ nodes: [observation("old-x", "old-x")] });
  f.now = 3000; await f.write({ nodes: Array.from({ length: 429 }, (_, i) => observation("new-" + i, "new-" + i)) });
  f.now = 3500; await f.write({ nodes: [observation("late")] });
  f.now = 3600; await f.write({ nodes: [observation("new-0", "new-0")] });
  // 1998 more edges with long notes push the graph past 2 MiB.
  const edges = ["links_to", "tested", "requires_auth", "observed", "enables", "hosts"].flatMap(kind => routes.flatMap(a => routes.filter(b => b !== a).map(b => ({ from: a.id, to: b.id, kind, note: "n".repeat(200) })))).slice(0, 1998);
  f.now = 4000; const out = await f.write({ edges });
  const graph = f.graph(), size = JSON.stringify(graph).length, labels = new Set(Object.values(graph.nodes).map(node => node.label));
  const kept = Object.values(graph.nodes).filter(node => node.kind === "observation").length;
  assert.ok(size <= 2 * 1024 * 1024 && size > 2 * 1024 * 1024 - 4200, "dropped no more than it had to: " + size);
  assert.ok([...Array.from({ length: 40 }, (_, i) => "old-" + i), "old-x"].every(label => !labels.has(label)), "old-x was written again at 2000, still before every new- observation");
  assert.ok(labels.has("late") && labels.has("new-0") && labels.has("/r0"));
  assert.equal(graph.edges.length, 1998, "both edges of old-x went with it");
  assert.deepEqual(out.evicted, { observations: 471 - kept });
});

test("a graph over 2 MiB with no observations to drop is still saved", async () => {
  const f = fixture();
  const out = await f.write({ nodes: Array.from({ length: 500 }, (_, i) => ({ id: "f" + i, kind: "finding", label: "finding " + i + " " + "y".repeat(150), data: { text: "x".repeat(4080) } })) });
  assert.equal(out.isError, false, out.error);
  assert.ok(JSON.stringify(f.graph()).length > 2 * 1024 * 1024);
  assert.equal(out.evicted, undefined);
});

// The harness keeps the surface: routes and inputs are recorded as the tab sends them and
// as pages offer them, so the digest has a frontier before the model writes anything.
const store = "https://shop.test";
const surface = (method, path, params = [], agent = false) => ({ method, path, origin: store, params, agent });
const id = (value, agent = false) => [{ name: "id", in: "query", value }];
test("what the tab sent becomes routes and inputs, and a route is visited only once the agent requests it", async () => {
  const f = fixture();
  const out = plain(await f.scope.kiGraphObserve("chat", { surfaces: [surface("GET", "/orders/{n}", [{ name: "id", in: "query", value: "12" }]), surface("GET", "/orders/{n}", [{ name: "id", in: "query", value: "15" }]), surface("POST", "/cart", [{ name: "items", in: "json", value: "[…]" }])] }));
  assert.deepEqual(out, { routes: 3, made: 5, linked: 4, agent: 0 }, "one route for both requests, an origin, two inputs");
  const graph = f.graph(), byLabel = Object.fromEntries(Object.values(graph.nodes).map(node => [node.label, node]));
  assert.equal(byLabel[store].kind, "origin");
  assert.deepEqual(byLabel["GET /orders/{n}"].seen, { app: 2 });
  assert.deepEqual(byLabel.id.seen, { values: ["12", "15"] });
  assert.equal(byLabel.id.data.in, "query");
  assert.deepEqual(graph.edges.map(edge => edge.from + " " + edge.to + " " + edge.kind).sort(), [byLabel[store].id + " " + byLabel["GET /orders/{n}"].id + " serves", byLabel[store].id + " " + byLabel["POST /cart"].id + " serves", byLabel["GET /orders/{n}"].id + " " + byLabel.id.id + " has_param", byLabel["POST /cart"].id + " " + byLabel.items.id + " has_param"].sort());
  let digest = await f.digest();
  assert.deepEqual([digest.unvisitedRoutes, digest.untestedParams], [["GET /orders/{n}", "POST /cart"], ["id", "items"]]);
  assert.equal(await f.scope.kiGraphFrontier("chat"), null, "nothing was requested by the agent, so the page itself is the frontier");
});

test("an input is tested when the agent sends a value the application never sent, and not before", async () => {
  const f = fixture();
  await f.scope.kiGraphObserve("chat", { surfaces: [surface("GET", "/orders/{n}", id("12"))] });
  await f.scope.kiGraphObserve("chat", { surfaces: [surface("GET", "/orders/{n}", id("12", true), true)] });
  let graph = f.graph();
  assert.deepEqual(Object.values(graph.nodes).find(node => node.label === "GET /orders/{n}").seen, { app: 1, agent: 1 });
  assert.deepEqual(Object.values(graph.nodes).find(node => node.label === "id").seen, { values: ["12"], agent: 1 }, "the same value again tests nothing");
  assert.deepEqual([(await f.digest()).unvisitedRoutes, (await f.digest()).untestedParams], [[], ["id"]], "the route was visited, the input was not tested");
  assert.deepEqual(plain(await f.scope.kiGraphFrontier("chat")), { routes: [], routesTotal: 0, params: ["id"], paramsTotal: 1 });
  await f.scope.kiGraphObserve("chat", { surfaces: [surface("GET", "/orders/{n}", id("12' OR 1=1--", true), true), surface("GET", "/admin", [], true)] });
  graph = f.graph();
  assert.deepEqual(Object.values(graph.nodes).find(node => node.label === "id").seen, { values: ["12"], agent: 2, tested: true }, "a changed value stays out of the application's examples");
  assert.deepEqual([(await f.digest()).unvisitedRoutes, (await f.digest()).untestedParams], [[], []]);
  assert.equal(await f.scope.kiGraphFrontier("chat"), null, "nothing is left to offer");
});

test("what a page offers joins the map with its inputs, and the offer is bounded and counted", async () => {
  const f = fixture();
  await f.scope.kiGraphObserve("chat", { inventory: [surface("GET", "/login", [{ name: "next", in: "query" }]), surface("POST", "/login", [{ name: "user", in: "body" }, { name: "pass", in: "body" }])] });
  assert.deepEqual((await f.digest()).unvisitedRoutes, ["GET /login", "POST /login"]);
  const offered = Object.values(f.graph().nodes).filter(node => node.kind !== "origin");
  assert.deepEqual(offered.map(node => node.kind + " " + node.label).sort(), ["param next", "param pass", "param user", "route GET /login", "route POST /login"], "an offer names its route and its inputs");
  assert.ok(offered.every(node => node.seen === undefined), "and counts nothing");
  await f.scope.kiGraphObserve("chat", { surfaces: [surface("POST", "/login", [{ name: "user", in: "body", value: "ann" }, { name: "pass", in: "body", value: "x" }], true)] });
  const frontier = plain(await f.scope.kiGraphFrontier("chat", 1));
  assert.deepEqual(frontier, { routes: ["GET /login"], routesTotal: 1, params: ["next"], paramsTotal: 1 }, "POST /login was requested and its fields were sent with the agent's values; next was never sent");
  assert.equal(Object.values(f.graph().nodes).filter(node => node.kind === "route").length, 2, "a link and a form to one path are two routes");
});

test("what the model writes still counts beside the harness: an upsert keeps what was seen, a tested edge still closes a surface", async () => {
  const f = fixture();
  await f.scope.kiGraphObserve("chat", { surfaces: [surface("GET", "/orders/{n}", id("12"))] });
  const route = Object.values(f.graph().nodes).find(node => node.label === "GET /orders/{n}");
  const out = await f.write({ nodes: [{ id: route.id, kind: "route", label: "GET /orders/{n}", data: { note: "admin listing" } }], edges: [{ from: route.id, to: route.id, kind: "tested" }] });
  assert.equal(out.isError, false, out.error);
  const after = Object.values(f.graph().nodes).find(node => node.id === route.id);
  assert.deepEqual([after.seen, after.data], [{ app: 1 }, { note: "admin listing" }]);
  assert.deepEqual((await f.digest()).unvisitedRoutes, [], "the model's own tested edge closes the route");
});

test("the harness leaves the last hundred nodes for what the model writes", async () => {
  const f = fixture();
  const { KI_GRAPH_NODES, KI_GRAPH_RESERVED } = require("../../../src/adapters/ki-graph.js"), room = KI_GRAPH_NODES - KI_GRAPH_RESERVED;
  const batch = Array.from({ length: (room - 2) / 2 }, (_, i) => surface("GET", "/r" + i, [{ name: "p" + i, in: "query" }]));
  await f.scope.kiGraphObserve("chat", { surfaces: batch });
  assert.equal(Object.keys(f.graph().nodes).length, room - 1, "routes, their inputs and one origin");
  const out = plain(await f.scope.kiGraphObserve("chat", { surfaces: [surface("GET", "/over", [{ name: "x", in: "query" }])] }));
  assert.equal(out.full, 1, "the route takes the last place, its input none");
  assert.equal(Object.values(f.graph().nodes).some(node => node.label === "x"), false);
  assert.equal(Object.keys(f.graph().nodes).length, room);
  const beyond = plain(await f.scope.kiGraphObserve("chat", { surfaces: [surface("GET", "/beyond")] }));
  assert.deepEqual([beyond.full, Object.values(f.graph().nodes).some(node => node.label === "GET /beyond")], [1, false], "the harness adds no node once its room is used");
  assert.equal((await f.write({ nodes: [{ id: "f1", kind: "finding", label: "SQL injection in /r1" }] })).isError, false, "the model still writes");
});

test("a full graph takes no new surface but still updates what is already there", async () => {
  const f = fixture();
  const { KI_GRAPH_NODES } = require("../../../src/adapters/ki-graph.js");
  await f.scope.kiGraphObserve("chat", { surfaces: [surface("GET", "/orders/{n}", id("12"))] });
  const kept = Object.values(f.graph().nodes).length;
  await f.write({ nodes: Array.from({ length: KI_GRAPH_NODES - kept }, (_, i) => ({ id: "n" + i, kind: "observation", label: "note " + i })) });
  const out = plain(await f.scope.kiGraphObserve("chat", { surfaces: [surface("GET", "/orders/{n}", id("12", true), true), surface("GET", "/never-seen/")] }));
  assert.deepEqual(out, { routes: 2, made: 0, linked: 0, agent: 1, full: 1 });
  assert.equal(Object.values(f.graph().nodes).length, KI_GRAPH_NODES);
  assert.equal(Object.values(f.graph().nodes).find(node => node.label === "GET /orders/{n}").seen.agent, 1);
});
