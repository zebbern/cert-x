// The skill registry as the worker loads it. A builtin skill's listing is what
// every turn carries; its body is what one invocation returns.
const { test } = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const read = file => fs.readFileSync(path.resolve(__dirname, "../../../" + file), "utf8");
function registry(saved = []) {
  const context = vm.createContext({ console, crypto, Intl, kiBundledSkillText: "workflow" });
  vm.runInContext(read("src/worker/skills.js"), context);
  return context.createSkillRegistry(saved);
}

test("finding-review is one listing line, and its method names only tools that exist", () => {
  const skills = registry(), listing = skills.getModelSkillListing();
  assert.ok(listing.includes("- finding-review: Chain findings, state counterevidence and calibrate severity.\n  When to use: Before an evidence package or a final report, or when findings could combine."));
  assert.ok(!listing.includes("attackPaths"), "the method stays out of the listing");
  const body = skills.renderSkillPrompt(skills.getSkill("finding-review"), "");
  assert.match(body, /impact of its final state, never the sum of its links/);
  assert.match(body, /"None" is not counterevidence/);
  assert.match(body, /trust the anchors and say why/);
  const graph = read("src/adapters/ki-graph.js"), security = read("src/adapters/ki-security.js");
  for (const name of ["graph_digest", "graph_write"]) {
    assert.ok(body.includes(name) && graph.includes('name: "' + name + '"'), name);
  }
  for (const name of ["security_evidence_package", "security_replay_request"]) {
    assert.ok(body.includes(name) && security.includes("name: '" + name + "'"), name);
  }
});
