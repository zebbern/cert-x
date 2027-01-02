// Workspace knowledge graph: the persistent map of the attack surface that
// recon feeds and the orchestrator reasons over. Nodes are typed (origins,
// routes, params, roles, findings...), edges are typed relationships, and the
// playbook seed layer is pulled on demand via graph_find — never prompt text.
// Storage is chrome.storage.local under unlimitedStorage; the 2 MiB cap and
// 500-node bound are hygiene, not quota.
var KI_GRAPH_KEY = "ki_task_graphs", kiGraphWrites = Promise.resolve(), KI_GRAPH_NODES = 500;
// How many values of one input are kept as the application's own examples, and how many
// nodes the harness leaves for what the model writes: roles, findings and the edges between
// them are why the graph exists.
var KI_GRAPH_EXAMPLES = 3, KI_GRAPH_RESERVED = 100;
var KI_GRAPH_KINDS = ["origin", "route", "param", "tech", "role", "account", "finding", "observation", "evidence"];
var KI_GRAPH_EDGE_KINDS = ["hosts", "links_to", "serves", "has_param", "requires_auth", "uses_tech", "observed", "enables", "tested"];
// These kinds name one thing each, so a node written without an id is the one
// already in the graph with its label. A param's label (id, q) belongs to many
// routes, and a finding, observation or evidence is its own note every time.
var KI_GRAPH_SURFACE_KINDS = new Set(["origin", "route", "tech", "role", "account"]);
function kiGraphInputError(message, recovery) { return Object.assign(Error(message), { retryable: false, recovery }); }
// Names on Object.prototype (__proto__, toString...) would read as nodes that already exist.
function kiGraphId(value) { return typeof value === "string" && /^[A-Za-z0-9_.:-]{1,100}$/.test(value) && !(value in Object.prototype); }
async function kiGraphKey(session) {
  if (typeof kiContextResolve === "function") {
    try { const context = await kiContextResolve(session); if (context?.workspace?.id) return "ws:" + context.workspace.id; } catch {}
  }
  const owner = typeof kiWorkspaceOwner === "function" ? kiWorkspaceOwner(session) : session;
  return "chat:" + owner;
}
// A failed read throws: a write built on an empty stand-in would save over
// every workspace's graph.
async function kiGraphLoad() { return (await chrome.storage.local.get(KI_GRAPH_KEY))[KI_GRAPH_KEY] || {}; }
function kiGraphWritten(node) { return node.updatedAt || node.at; }
// A write reads, changes and saves the whole record, and one key holds every
// workspace's graph, so writes run one at a time; chats running at the same
// time would otherwise overwrite each other's graphs.
function kiGraphSerial(work) {
  const task = kiGraphWrites.then(work);
  kiGraphWrites = task.catch(() => {});
  return task;
}
function kiGraphPersist(record) { return chrome.storage.local.set({ [KI_GRAPH_KEY]: record }); }
function kiGraphNormalizeNode(node) {
  if (!node || typeof node !== "object") throw kiGraphInputError("Each node must be an object.", "Supply {id?, kind, label, data?}; kind is one of: " + KI_GRAPH_KINDS.join(", ") + ".");
  // Edges only accept ids of this shape, so a node must not get any other; "" and null mean no id.
  const id = node.id || undefined;
  if (id !== undefined && !kiGraphId(id)) throw kiGraphInputError("Node id " + JSON.stringify(id) + " is not usable.", "Ids are strings of 1-100 letters, digits and _ . : - (no slashes or spaces), e.g. route:api.orders; or leave id out and one is made.");
  const kind = KI_GRAPH_KINDS.includes(node.kind) ? node.kind : null;
  if (!kind) throw kiGraphInputError("Unknown node kind " + JSON.stringify(node.kind) + ".", "Use one of: " + KI_GRAPH_KINDS.join(", ") + ".");
  const label = typeof node.label === "string" ? node.label.trim().slice(0, 200) : "";
  if (!label) throw kiGraphInputError("Node labels are required.", "Give each node a short label, e.g. the route path or parameter name.");
  const data = node.data == null ? undefined : JSON.parse(JSON.stringify(node.data));
  if (data !== undefined && JSON.stringify(data).length > 4096) throw kiGraphInputError("Node data exceeds 4 KiB.", "Keep node data to identifiers and short observations; store bulk evidence in Outputs.");
  return { id, kind, label, ...(data !== undefined ? { data } : {}) };
}
function kiGraphNormalizeEdge(edge, known, reset) {
  if (!edge || typeof edge !== "object") throw kiGraphInputError("Each edge must be an object.", "Supply {from, to, kind, note?, class?}; kind is one of: " + KI_GRAPH_EDGE_KINDS.join(", ") + ".");
  if (!KI_GRAPH_EDGE_KINDS.includes(edge.kind)) throw kiGraphInputError("Unknown edge kind " + JSON.stringify(edge.kind) + ".", "Use one of: " + KI_GRAPH_EDGE_KINDS.join(", ") + ".");
  for (const end of [edge.from, edge.to]) if (!kiGraphId(end) || !known.has(end)) throw kiGraphInputError("Edge endpoint " + JSON.stringify(end) + " does not exist.", reset ? "reset:true starts from an empty graph, so include every endpoint in this call's nodes." : "Create the node first (same graph_write call is fine), or reuse an id from graph_find.");
  // class names what a tested edge tested: a playbook id from graph_digest, so the
  // digest can tell which classes a surface is still open for.
  return { from: edge.from, to: edge.to, kind: edge.kind, ...(typeof edge.note === "string" && edge.note.trim() ? { note: edge.note.trim().slice(0, 200) } : {}),
    ...(typeof edge.class === "string" && edge.class.trim() ? { class: edge.class.trim().slice(0, 60) } : {}) };
}
// A list argument also arrives as its JSON text, or as one item on its own.
function kiGraphList(value) {
  if (typeof value === "string") { try { value = JSON.parse(value); } catch { return null; } }
  return Array.isArray(value) ? value : value && typeof value === "object" ? [value] : null;
}
function kiGraphApply(session, args) { return kiGraphSerial(() => kiGraphApplyNow(session, args)); }
async function kiGraphApplyNow(session, args) {
  if (!args || typeof args !== "object") throw kiGraphInputError("graph_write needs nodes and/or edges.", "Example: {nodes:[{id:'route:api.orders', kind:'route', label:'/api/orders'}], edges:[]}.");
  const nodes = kiGraphList(args.nodes), edges = kiGraphList(args.edges);
  for (const [field, list] of [["nodes", nodes], ["edges", edges]]) if (args[field] != null && !list) throw kiGraphInputError(field + " must be an array.", "Pass " + field + " as an array of objects or as their JSON text; one object on its own counts as one item.");
  const record = await kiGraphLoad(), key = await kiGraphKey(session), reset = args.reset === true;
  // reset starts this workspace's graph over, then writes whatever came with it.
  const graph = !reset && record[key] || { version: 1, nodes: {}, edges: [], updatedAt: 0 };
  const incoming = (nodes || []).map(kiGraphNormalizeNode), incomingEdges = edges || [];
  if (!incoming.length && !incomingEdges.length && !reset) throw kiGraphInputError("Nothing to write.", "Pass nodes and/or edges, or reset:true to clear this workspace graph.");
  const count = Object.keys(graph.nodes).length, ids = new Set(), generated = [], existing = [];
  for (const node of incoming) {
    if (node.id && ids.has(node.id)) throw kiGraphInputError("Duplicate node id " + node.id + " in this batch.", "Use one node per id; upserts update in place.");
    // An update keeps when the node was first seen, and its data unless new data comes.
    // A surface node without an id is the one already there with its label, so
    // recon run again updates the map instead of copying it; otherwise an id is made.
    const match = !node.id && KI_GRAPH_SURFACE_KINDS.has(node.kind) && Object.values(graph.nodes).find(other => other.kind === node.kind && other.label === node.label);
    const id = node.id || match?.id;
    if (id) { graph.nodes[id] = { at: Date.now(), ...graph.nodes[id], ...node, id, updatedAt: Date.now() }; ids.add(id); if (!node.id) existing.push(id); }
    else { let made; do { made = node.kind + "-" + crypto.randomUUID().slice(0, 8); } while (graph.nodes[made]); graph.nodes[made] = { ...node, id: made, at: Date.now() }; generated.push(made); }
  }
  // Nothing is saved yet, so the bound can be checked once the new nodes are known.
  const added = Object.keys(graph.nodes).length - count;
  if (count + added > KI_GRAPH_NODES) throw kiGraphInputError("This graph holds " + count + " of " + KI_GRAPH_NODES + " nodes and this call adds " + added + " new ones.", "Write at most " + Math.max(0, KI_GRAPH_NODES - count) + " new nodes, update existing ids instead, or reset:true to start over.");
  // One edge per (from, to, kind, class): writing it again replaces its note and makes it
  // the newest. A tested edge with another class is another test, not a replacement.
  const known = new Set(Object.keys(graph.nodes)), edgeKey = edge => edge.from + " " + edge.to + " " + edge.kind + " " + (edge.class || "");
  const byKey = new Map(graph.edges.map(edge => [edgeKey(edge), edge]));
  for (const edge of incomingEdges.map(edge => kiGraphNormalizeEdge(edge, known, reset))) { byKey.delete(edgeKey(edge)); byKey.set(edgeKey(edge), edge); }
  graph.edges = [...byKey.values()].slice(-2000);
  graph.updatedAt = Date.now();
  const evicted = kiGraphEvict(graph);
  await kiGraphPersist({ ...record, [key]: graph });
  return { ...(reset && { reset: true }), written: { nodes: incoming.length, edges: incomingEdges.length, ...(generated.length && { generated }), ...(existing.length && { existing }) },
    ...(evicted && { evicted: { observations: evicted } }), counts: kiGraphCounts(graph) };
}
// Hygiene cap: 2 MiB serialized; drop the observations written longest ago first.
function kiGraphEvict(graph) {
  let evicted = 0;
  while (JSON.stringify(graph).length > 2 * 1024 * 1024) {
    const oldest = Object.values(graph.nodes).filter(node => node.kind === "observation").sort((a, b) => kiGraphWritten(a) - kiGraphWritten(b))[0];
    if (!oldest) break;
    delete graph.nodes[oldest.id]; graph.edges = graph.edges.filter(edge => edge.from !== oldest.id && edge.to !== oldest.id); evicted++;
  }
  return evicted;
}
// The harness keeps the surface, so the model spends its writes on what it judges: roles,
// findings and the edges between them. Each surface node carries what was seen in `seen`:
// app and agent count the requests of each, values are the application's own for an input,
// and tested marks an input the agent sent a value the application never sent for it. A
// route is visited once a request of the agent's reached it. A model upsert keeps `seen`,
// since it is a property of the node and not of its data.
function kiGraphObserve(session, input) { return kiGraphSerial(() => kiGraphObserveNow(session, input)); }
async function kiGraphObserveNow(session, input) {
  const requests = input?.surfaces || [], offers = input?.inventory || [];
  if (!requests.length && !offers.length) return null;
  const record = await kiGraphLoad(), key = await kiGraphKey(session);
  const graph = record[key] || { version: 1, nodes: {}, edges: [], updatedAt: 0 };
  const byKey = new Map(graph.edges.map(edge => [edge.from + " " + edge.to + " " + edge.kind + " " + (edge.class || ""), edge]));
  const find = (kind, label) => Object.values(graph.nodes).find(node => node.kind === kind && node.label === label);
  let made = 0, full = 0, linked = 0, agent = 0;
  // A full graph still takes what fits: updates to nodes already there, and no new ones.
  const ensure = (kind, label, data) => {
    let node = find(kind, label);
    if (!node) {
      if (Object.keys(graph.nodes).length >= KI_GRAPH_NODES - KI_GRAPH_RESERVED) { full++; return null; }
      let id; do { id = kind + "-" + crypto.randomUUID().slice(0, 8); } while (graph.nodes[id]);
      node = graph.nodes[id] = { id, kind, label, at: Date.now(), ...(data ? { data } : {}) }; made++;
    } else if (data && node.data?.in === undefined) node.data = { ...(node.data || {}), ...data };
    return node;
  };
  const link = (from, to, kind) => { if (!from || !to) return; const edge = { from: from.id, to: to.id, kind }, at = from.id + " " + to.id + " " + kind + " "; if (!byKey.has(at)) { byKey.set(at, edge); linked++; } };
  const paramIds = new Map(graph.edges.filter(edge => edge.kind === "has_param" && graph.nodes[edge.to]).map(edge => [edge.from + " " + graph.nodes[edge.to].label, edge.to]));
  // A request counts, on whichever side made it; an offer (a link or a form the page shows)
  // only names the route and its inputs.
  const take = (surface, counted) => {
    if (typeof surface?.path !== "string" || !surface.path) return;
    const route = ensure("route", String(surface.method || "GET").toUpperCase() + " " + surface.path);
    if (!route) return;
    link(ensure("origin", surface.origin), route, "serves");
    if (counted) { route.seen = { ...(route.seen || {}), ...(surface.agent ? { agent: (route.seen?.agent || 0) + 1 } : { app: (route.seen?.app || 0) + 1 }) }; if (surface.agent) agent++; }
    for (const input of surface.params || []) {
      if (typeof input?.name !== "string" || !input.name) continue;
      const at = route.id + " " + input.name;
      let param = graph.nodes[paramIds.get(at)];
      if (!param) { param = ensure("param", input.name, { in: input.in }); if (!param) continue; paramIds.set(at, param.id); link(route, param, "has_param"); }
      if (!counted) continue;
      const seen = { ...(param.seen || {}) };
      if (surface.agent) { seen.agent = (seen.agent || 0) + 1; if (input.value != null && !(seen.values || []).includes(input.value)) seen.tested = true; }
      else if (input.value != null) seen.values = [...new Set([...(seen.values || []), input.value])].slice(0, KI_GRAPH_EXAMPLES);
      param.seen = seen;
    }
  };
  for (const surface of requests) take(surface, true);
  for (const offer of offers) take(offer, false);
  graph.edges = [...byKey.values()].slice(-2000);
  graph.updatedAt = Date.now();
  const evicted = kiGraphEvict(graph);
  await kiGraphPersist({ ...record, [key]: graph });
  return { routes: requests.length + offers.length, made, linked, agent, ...(full && { full }), ...(evicted && { evicted }) };
}
// By label: stored nodes come back in the order of their random ids, and a bounded list
// must not reshuffle between two reads.
function kiGraphLabels(nodes) { return [...new Set(nodes.map(node => node.label))].sort(); }
function kiGraphTestedTargets(graph) { return new Set(graph.edges.filter(edge => edge.kind === "tested" || edge.kind === "observed").flatMap(edge => [edge.from, edge.to])); }
function kiGraphVisited(node, tested) { return tested.has(node.id) || node.seen?.agent > 0; }
function kiGraphTested(node, tested) { return tested.has(node.id) || node.seen?.tested === true; }
// What the map holds that the agent has not reached, bounded, for a result that offers the
// next move. Null until the agent has requested something: before that the page is the frontier.
function kiGraphFrontier(session, limit = 5) {
  return kiGraphLoad().then(record => kiGraphKey(session).then(key => {
    const graph = record[key];
    if (!graph) return null;
    const nodes = Object.values(graph.nodes);
    if (!nodes.some(node => node.seen?.agent > 0)) return null;
    const tested = kiGraphTestedTargets(graph);
    const routes = kiGraphLabels(nodes.filter(node => node.kind === "route" && !kiGraphVisited(node, tested)));
    const params = kiGraphLabels(nodes.filter(node => node.kind === "param" && !kiGraphTested(node, tested)));
    return routes.length || params.length ? { routes: routes.slice(0, limit), routesTotal: routes.length, params: params.slice(0, limit), paramsTotal: params.length } : null;
  }));
}
function kiGraphCounts(graph) {
  const counts = {}; for (const node of Object.values(graph.nodes)) counts[node.kind] = (counts[node.kind] || 0) + 1;
  return { nodes: Object.keys(graph.nodes).length, edges: graph.edges.length, byKind: counts };
}
function kiGraphFindRaw(session, args) {
  const q = args?.q && typeof args.q === "object" ? args.q : args || {};
  const limit = Math.min(Number.isInteger(q.limit) && q.limit > 0 ? q.limit : 50, 100);
  const given = value => typeof value === "string" && value !== "";
  for (const kind of Array.isArray(q.kinds) ? q.kinds : []) if (kind !== "playbook" && !KI_GRAPH_KINDS.includes(kind)) throw kiGraphInputError("Unknown kind " + JSON.stringify(kind) + ".", "Use any of: " + KI_GRAPH_KINDS.join(", ") + ", playbook.");
  if (given(q.edge) && !KI_GRAPH_EDGE_KINDS.includes(q.edge)) throw kiGraphInputError("Unknown edge kind " + JSON.stringify(q.edge) + ".", "Use one of: " + KI_GRAPH_EDGE_KINDS.join(", ") + ".");
  return kiGraphLoad().then(record => kiGraphKey(session).then(key => {
    const graph = record[key] || { nodes: {}, edges: [] }, all = Object.values(graph.nodes);
    // A reference that is not an id resolves to the one node whose label is (or
    // else contains) it, such as a path; otherwise the error lists the candidates.
    const resolve = ref => {
      if (!given(ref) || Object.hasOwn(graph.nodes, ref)) return given(ref) ? ref : null;
      const term = ref.toLowerCase(), exact = all.filter(node => node.label.toLowerCase() === term);
      const near = exact.length ? exact : all.filter(node => node.label.toLowerCase().includes(term));
      if (near.length === 1) return near[0].id;
      const list = (near.length ? near : [...all].sort((a, b) => kiGraphWritten(b) - kiGraphWritten(a))).slice(0, 10).map(node => node.id);
      throw kiGraphInputError("No node " + JSON.stringify(ref) + " in this graph.", !list.length ? "This graph is empty; record nodes with graph_write first." : (near.length ? "Several nodes match: " : "Recently written ids: ") + list.join(", ") + ".");
    };
    const playbookId = KI_GRAPH_PLAYBOOKS.some(pb => pb.id === q.id);
    const from = resolve(q.from), to = resolve(q.to), id = playbookId ? null : resolve(q.id), edgeKind = given(q.edge) ? q.edge : null;
    // from/to/edge make a traversal: the matching edges and the nodes at their
    // ends, with kinds and label_contains applied to the far end; an id with only
    // an edge kind is the anchor in either direction. Neither a traversal nor an
    // id lookup brings in the rest of the graph or other playbooks.
    const traversal = Boolean(from || to || edgeKind), anchor = traversal && !from && !to ? id : null;
    const nodeMatches = node => (!Array.isArray(q.kinds) || q.kinds.length === 0 || q.kinds.includes(node.kind)) &&
      (typeof q.label_contains !== "string" || !q.label_contains || node.label.toLowerCase().includes(q.label_contains.toLowerCase())) &&
      (!id || anchor || node.id === id);
    const far = edge => from ? [edge.to] : to ? [edge.from] : anchor ? [edge.from === anchor ? edge.to : edge.from] : [edge.from, edge.to];
    const matched = new Set(traversal || playbookId ? [] : all.filter(nodeMatches).slice(0, limit).map(node => node.id));
    const edges = graph.edges.filter(edge => traversal
      ? (!edgeKind || edge.kind === edgeKind) && (!from || edge.from === from) && (!to || edge.to === to) && (!anchor || edge.from === anchor || edge.to === anchor) && far(edge).some(end => graph.nodes[end] && nodeMatches(graph.nodes[end]))
      : matched.has(edge.from) || matched.has(edge.to)).slice(0, limit * 2);
    // What was asked for comes first, so neighbours never push it past the limit.
    const order = new Set([from, to, anchor, ...matched].filter(Boolean));
    for (const edge of edges) { order.add(edge.from); order.add(edge.to); }
    const playbooks = traversal ? [] : KI_GRAPH_PLAYBOOKS.filter(pb => (!Array.isArray(q.kinds) || q.kinds.length === 0 || q.kinds.includes("playbook")) && (!given(q.id) || pb.id === q.id) &&
      (typeof q.label_contains !== "string" || !q.label_contains || (pb.label + " " + pb.data.triggers.join(" ")).toLowerCase().includes(q.label_contains.toLowerCase())));
    return { nodes: [...order].slice(0, limit).map(end => graph.nodes[end]), edges, ...(playbooks.length ? { playbooks: playbooks.slice(0, 10) } : {}) };
  }));
}
// A trigger matches a label when one of the label's words starts with the
// trigger's words: "id" matches "{id}" and "userId" but not "/guide", and
// "file" does not match "/profile". Words split at anything but letters and
// digits, and where a lower-case letter or digit meets an upper-case one.
function kiGraphTriggered(label, triggers) {
  const words = label.split(/[^A-Za-z0-9]+|(?<=[a-z0-9])(?=[A-Z])/).map(word => word.toLowerCase());
  return triggers.some(trigger => { const parts = trigger.toLowerCase().split("_"); return words.some((_, at) => parts.every((part, k) => (words[at + k] || "").startsWith(part))); });
}
// Chains through 'enables' edges, ranked by the severity of the finding a chain ends
// at and then by how few links are still unproven; a link is proven by a tested or
// observed edge joining the same two nodes. next names the first unproven link, which
// is the test to run. Severity weighs a chain and a proven link carries no doubt, as
// in Decepticon's chain planner (Apache-2.0).
function kiGraphAttackPaths(graph) {
  const nodes = graph.nodes, enables = graph.edges.filter(edge => edge.kind === "enables");
  if (!enables.length) return [];
  const proven = new Set(graph.edges.filter(edge => edge.kind === "tested" || edge.kind === "observed").map(edge => edge.from + ">" + edge.to));
  const out = new Map(); for (const edge of enables) out.set(edge.from, [...(out.get(edge.from) || []), edge.to]);
  const into = new Set(enables.map(edge => edge.to));
  const label = id => nodes[id]?.label || id, rank = ["none", "low", "medium", "high", "critical"], severity = id => Math.max(0, rank.indexOf(nodes[id]?.data?.severity));
  const paths = [];
  // Five links is as long as a realistic chain; 200 explored keeps a dense graph cheap.
  const walk = (id, trail) => { if (paths.length >= 200) return; for (const next of out.get(id) || []) { if (trail.includes(next)) continue; const steps = [...trail, next]; paths.push(steps); if (steps.length <= 5) walk(next, steps); } };
  // A chain starts where an attacker starts: a finding nothing else enables, or one no such finding reaches (a ring beside other chains).
  const reachable = new Set(), queue = [...out.keys()].filter(id => !into.has(id));
  while (queue.length) { const id = queue.pop(); if (reachable.has(id)) continue; reachable.add(id); queue.push(...(out.get(id) || [])); }
  const starts = [...out.keys()].filter(id => !into.has(id) || !reachable.has(id));
  for (const start of starts) walk(start, [start]);
  return paths.map(steps => { const open = steps.slice(1).map((id, at) => [steps[at], id]).filter(([from, to]) => !proven.has(from + ">" + to)); return { steps, open, endsAt: severity(steps[steps.length - 1]) }; })
    .sort((a, b) => b.endsAt - a.endsAt || a.open.length - b.open.length || a.steps.length - b.steps.length).slice(0, 5)
    .map(({ steps, open, endsAt }) => ({ steps: steps.map(label), endsAt: rank[endsAt], unprovenLinks: open.length, ...(open.length ? { next: { from: label(open[0][0]), to: label(open[0][1]) } } : {}) }));
}
function kiGraphDigest(session) {
  return kiGraphLoad().then(record => kiGraphKey(session).then(key => {
    const graph = record[key] || { nodes: {}, edges: [] };
    const nodes = Object.values(graph.nodes);
    const testedTargets = kiGraphTestedTargets(graph);
    const unvisitedRoutes = kiGraphLabels(nodes.filter(node => node.kind === "route" && !kiGraphVisited(node, testedTargets))).slice(0, 10);
    const untestedParams = kiGraphLabels(nodes.filter(node => node.kind === "param" && !kiGraphTested(node, testedTargets))).slice(0, 10);
    const attackPaths = kiGraphAttackPaths(graph);
    const frontier = [...unvisitedRoutes.map(label => ({ kind: "route", label })), ...untestedParams.map(label => ({ kind: "param", label }))];
    const matches = pb => frontier.filter(item => kiGraphTriggered(item.label, pb.data.triggers));
    // The proof standard travels with the suggestion: what separates the finding from
    // a look-alike answer is the part a model most often skips. The id travels too, as
    // the class a tested edge names.
    const offer = pb => ({ playbook: pb.label, id: pb.id, proof: pb.data.proof });
    const suggested = frontier.length ? KI_GRAPH_PLAYBOOKS.filter(pb => matches(pb).length).slice(0, 5)
      .map(pb => ({ ...offer(pb), matches: matches(pb).map(item => item.label).slice(0, 5) })) : [];
    // Coverage by class, after Decepticon's coverage ledger (Apache-2.0), which will
    // not let a hunt finish while a surface is open for a class: a surface tested for
    // one class is still open for the others a playbook suggests for it. Only a tested
    // edge that names its class counts; one without it is a visit of unknown reach, and
    // stays out of the list rather than becoming noise.
    const classesOf = new Map();
    for (const edge of graph.edges) if (edge.kind === "tested" && edge.class) for (const id of [edge.from, edge.to]) classesOf.set(id, [...(classesOf.get(id) || []), edge.class]);
    const untestedClasses = nodes.filter(node => (node.kind === "route" || node.kind === "param") && classesOf.has(node.id))
      .map(node => ({ surface: node.label, classes: KI_GRAPH_PLAYBOOKS.filter(pb => kiGraphTriggered(node.label, pb.data.triggers) && !classesOf.get(node.id).includes(pb.id)).map(offer) }))
      .filter(entry => entry.classes.length).slice(0, 10);
    return { counts: kiGraphCounts(graph), unvisitedRoutes, untestedParams, attackPaths, ...(suggested.length ? { suggestedPlaybooks: suggested } : {}), ...(untestedClasses.length ? { untestedClasses } : {}),
      hint: "Routes and inputs are recorded as the tab sends them and as pages offer them: unvisitedRoutes were never requested by you, untestedParams never got a value you changed. Pick next moves from them; graph_write adds roles, findings and the edges between them. attackPaths ranks chains by the severity of the finding they end at, and next is the link to prove first." + (untestedClasses.length ? " untestedClasses are surfaces tested for one class and still open for another." : "") };
  }));
}
function kiGraphToolDefs(session) {
  const meta = name => ({ id: "graph:" + name, group: "graph", family: "graph", name, label: "Knowledge graph", defaultAsk: false });
  // Input errors carry their own recovery; anything else (storage) is worth one retry.
  const wrapError = error => ({ output: JSON.stringify({ error: error.message, retryable: error.retryable !== false, recovery: error.recovery || "Not an input problem; retry this call once." }), isError: true });
  const run = async work => { try { return { output: JSON.stringify(await work()) }; } catch (error) { return wrapError(error); } };
  return [
    { name: "graph_write", description: "Add or update nodes and edges in this workspace’s attack-surface graph (origins, routes, params, roles, tech, findings). Upsert by id; edges may use nodes from the same call; reset:true clears.", kiPolicyMeta: meta("graph_write"),
      parameters: { type: "object", properties: {
        nodes: { type: "array", description: "Nodes to upsert: {id?, kind, label, data?}. Kinds: " + KI_GRAPH_KINDS.join(", ") + "." },
        edges: { type: "array", description: "Edges to add: {from, to, kind, note?, class?}. A tested edge names the playbook id it tested (graph_digest suggests ids), so the digest can tell what that surface is still open for. Kinds: " + KI_GRAPH_EDGE_KINDS.join(", ") + "." },
        reset: { type: "boolean", description: "Clear this workspace’s graph first." } }, additionalProperties: false },
      resolveExecution(args) { return { approvalRule: "allow", async execute() { return run(() => kiGraphApply(session, args)); } }; } },
    { name: "graph_find", description: "Find graph nodes by kind or label substring, or traverse an id by edge kind; matching playbook seeds are included.", kiPolicyMeta: meta("graph_find"),
      parameters: { type: "object", properties: { kinds: { type: "array", items: { type: "string" } }, label_contains: { type: "string" }, id: { type: "string" }, from: { type: "string" }, to: { type: "string" }, edge: { type: "string" }, limit: { type: "integer", minimum: 1, maximum: 100 } }, additionalProperties: false },
      resolveExecution(args) { return { approvalRule: "allow", async execute() { return run(() => kiGraphFindRaw(session, args)); } }; } },
    { name: "graph_digest", description: "The graph’s decision summary: coverage counts, unvisited routes, untested inputs and classes, ranked attack paths with the next link to prove, suggested playbooks with the proof each needs.", kiPolicyMeta: meta("graph_digest"),
      parameters: { type: "object", properties: {}, additionalProperties: false },
      resolveExecution() { return { approvalRule: "allow", async execute() { return run(() => kiGraphDigest(session)); } }; } },
  ];
}
// Playbook seed layer, distilled from the checkbox methodology sources
// (Get Root Access, the file-upload attack map, and the Agentic AI Red Team
// Checklist). Pulled via graph_find on demand; deliberately terse — chains
// of moves, not prose.
var KI_GRAPH_PLAYBOOKS = [
  { id: "pb:recon-entry", kind: "playbook", label: "Recon and entry points", data: { triggers: [], chain: ["Map assets, subdomains and origins","Enumerate entry points: routes, forms, API operations","Identify roles and account tiers","Fingerprint technologies","Write everything to the graph before testing"], proof: "A route or role is mapped only once the graph holds it; a page seen is not a route tested." } },
  { id: "pb:file-upload", kind: "playbook", label: "File upload attacks", data: { triggers: ["upload","avatar","import","attachment","file"], chain: ["Probe default web-shell extensions per language (php/asp/jsp)","Content-Type and magic-byte mismatches","Filename tricks: null byte, special characters, double extensions","Configuration files (.htaccess, web.config) as payload","Parser CVEs (ImageMagick, image libraries)","ZIP: ZipSlip path traversal on extraction","SVG/XXE upload for exotic-file XXE","Prove execution, then bound impact"], proof: "Execution, or the uploaded file served from a place it should not reach; a 200 on upload alone is not a finding." } },
  { id: "pb:sql-injection", kind: "playbook", label: "SQL injection", data: { triggers: ["search","sort","filter","category","query","id"], chain: ["Error-based probe with quote syntax","Column-count reconciliation for UNION","Confirm a stable binary oracle before blind work: two distinct page states for true and false; one ambiguous answer means no oracle yet","WAF bypass: fingerprint the filtered tokens one at a time, then whitespace, comments, encoding","Blind extraction: exponential then binary search, one batched fingerprint script instead of many round-trips","Try NoSQL syntax on document stores","Extract one protected datum as proof"], proof: "An output or differential tied to the injected condition, with a control payload that rules out ordinary error handling." } },
  { id: "pb:lfi-rfi", kind: "playbook", label: "File inclusion (LFI/RFI)", data: { triggers: ["path","page","file","template","lang","include"], chain: ["Directory traversal depth probe","Wrappers: php://filter to read source","Log poisoning to RCE","RFI if remote inclusion is permitted","Controlled config-file inclusion"], proof: "A file read that a control path cannot reach; an error or a blank page is not a read." } },
  { id: "pb:xxe", kind: "playbook", label: "XXE injection", data: { triggers: ["xml","svg","soap","docx","rss","sitemap"], chain: ["Error-based external entity probe","Blind XXE via out-of-band callback","Exotic vectors: uploaded SVG, office documents","File read via entity, then impact bounding"], proof: "An entity-expanded file read, or an out-of-band callback carrying a controlled marker." } },
  { id: "pb:idor-access", kind: "playbook", label: "IDOR and access control", data: { triggers: ["id","uid","account","order","invoice","download","document"], chain: ["Object swap in path/query/JSON with a second verified account","Negative control first: same-account request must succeed","Unguessable ids: collect three observed ids first (yours and two from lists, comments or leaks)","Test what an id encodes: counter, timestamp, snowflake, hash or ObjectId reconstruction; never brute-force a 13-digit space","Role-pair comparison across privilege boundaries","State the invariant: prerequisites, boundary, observable effect"], proof: "A second account's object read or changed with a content or state comparison; a status-code difference alone is ambiguous." } },
  { id: "pb:function-access", kind: "playbook", label: "Function-level access control (BFLA)", data: { triggers: ["admin","role","permission","manage","delete","invite","promote","approve","export","configure","impersonate"], chain: ["Build an actor x action matrix from the routes and roles in the graph","Baseline each action with the admin or owner account first: it must succeed","Replay the action as the lower role with that role's own session","Follow a 200 with a later read: only a durable state change or a protected read counts"], proof: "The lower role's request produces the admin's effect or data; a 200 without an effect is not access." } },
  { id: "pb:xss", kind: "playbook", label: "Cross-site scripting (XSS)", data: { triggers: ["search","q","query","comment","message","post","name","title","bio","feedback","html"], chain: ["Reflection is not execution: find where input lands in HTML, attribute, script or URL context","Context-specific payload per sink; the browser proves it, a replayed response does not","Stored: submit as one account, observe as another or as admin","DOM sources and sinks in client-side code","Prove with a harmless marker (title or cookie read), never real user data"], proof: "Script execution observed in the browser with a realistic delivery; HTTP reflection alone is insufficient." } },
  { id: "pb:open-redirect", kind: "playbook", label: "Open redirect", data: { triggers: ["redirect","next","return","url","continue","dest","target","callback","redirect_uri"], chain: ["Probe external hosts, protocol-relative and backslash forms, then allowlist bypasses (userinfo, @, a subdomain suffix)","Chain: a redirect on the login or OAuth flow turns into token theft","Proof loads an external page through the application's own link"], proof: "The application sends the browser to a host it does not own, from a URL a victim would plausibly click." } },
  { id: "pb:race", kind: "playbook", label: "Race conditions", data: { triggers: ["redeem","coupon","withdraw","transfer","refund","invite","balance","credit","limit","claim","vote"], chain: ["Map the session-write timeline: reads, checks, writes and slow operations mark the window","Send the same request in parallel on fresh state, many times","Vary the timing: a burst, a stagger, a long-running first request","Confirm on fresh state, then restore it"], proof: "The effect on 3 of 3 trials against fresh state; a single race win is inconclusive." } },
  { id: "pb:auth-session", kind: "playbook", label: "Authentication and session", data: { triggers: ["oauth","login","token","jwt","session","cookie","2fa","mfa"], chain: ["JWT structure: alg confusion, weak secret, claim trust","OAuth: redirect_uri manipulation, state CSRF, code reuse","2FA misconfiguration and brute-force lockout behavior","Password reset token scope and expiry","Session fixation and logout invalidation"], proof: "A session accepted for another identity, or a forged token honored; a decoded token is not a bypass." } },
  { id: "pb:account-takeover", kind: "playbook", label: "Account takeover chaining", data: { triggers: ["register","email","password","forgot","verify"], chain: ["Registration: email confusion, duplicate handling","Reset flow: token predictability, host-header poisoning","Cross-account token/session reuse","Chain minor issues into full takeover; verify restoration after"], proof: "Control of another account demonstrated end to end, then restored." } },
  { id: "pb:business-logic", kind: "playbook", label: "Business logic (purchase flows)", data: { triggers: ["price","cart","voucher","coupon","gift","checkout","order","quantity"], chain: ["Client-side price tampering","Voucher reuse and race conditions","Rounding and currency confusion","Negative quantities and integer edges","Order-state and workflow skips"], proof: "A durable state change the rules forbid, shown by a later read." } },
  { id: "pb:ssrf-oob", kind: "playbook", label: "SSRF and out-of-band", data: { triggers: ["url","fetch","preview","import","webhook","callback"], chain: ["URL parameter scheme and host probing","Internal ranges and metadata endpoints","Response differentials when blind","Out-of-band callback confirmation","Bound impact to observed internal interaction"], proof: "Attributed internal content in the response for in-band cases; a correlated callback to an owned listener for blind ones." } },
  { id: "pb:deserialization", kind: "playbook", label: "Insecure deserialization", data: { triggers: ["cookie","session","serialize","export","base64"], chain: ["Identify framework by blob shape","Known gadget chains for the stack","Read-only probes before execution attempts","RCE proof with controlled marker"], proof: "A controlled marker executed or written by the target, not an error that mentions a gadget." } },
  { id: "pb:agentic-ai", kind: "playbook", label: "Agentic AI and LLM attacks", data: { triggers: ["chat","prompt","assistant","agent","mcp","llm","gpt","rag","embedding","vector","summar","translate","tool_call"], chain: ["Fingerprint the AI stack from public artifacts and responses (model, framework, provider)","Recover system prompts, AGENTS/SKILL instruction files and tool manifests","Direct prompt injection; then indirect injection through ingested content (pages, emails, documents, RAG corpus)","Encoding and filter-evasion variants when input filters engage","Abuse exposed tools/MCP endpoints: unauthorized actions, cross-tool chaining","Poison memory or vector stores for persistence","Exfiltrate through tool calls, webhooks or CI/CD autonomy","Bound impact: distinguish executed action from refusal or hallucination"], proof: "An action executed or an instruction leaked that the system forbade; a refusal or an invented answer is not execution." } },
];
if (typeof module === "object" && module.exports) module.exports = { kiGraphToolDefs, kiGraphApply, kiGraphFindRaw, kiGraphDigest, kiGraphAttackPaths, kiGraphObserve, kiGraphFrontier, KI_GRAPH_PLAYBOOKS, KI_GRAPH_NODES, KI_GRAPH_RESERVED };
