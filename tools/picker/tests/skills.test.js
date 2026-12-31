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

test("three methodology skills are one listing line each, timed to their own moment, and name only tools that exist", () => {
  const skills = registry(), listing = skills.getModelSkillListing(), lines = listing.split("\n");
  const expected = [
    ["attack-chaining", "Chain minor findings into one demonstrated exploit path.", "Mid-hunt, when two findings could combine or graph_digest lists attackPaths."],
    ["counterevidence", "The strongest case against a finding, and its confidence.", "Before security_evidence_package or a report."],
    ["severity-calibration", "Rate a finding or a chain against severity anchors.", "When choosing a severity for a finding or a report."],
  ];
  for (const [name, description, when] of expected) {
    const at = lines.findIndex(text => text === "- " + name + ": " + description);
    assert.ok(at >= 0, name + " is listed once, as its own line");
    assert.equal(lines[at + 1], "  When to use: " + when, name + " says when it loads");
  }
  assert.ok(!/impact of its final state|is not counterevidence|trust the anchors/.test(listing), "the methods stay out of the listing");
  const body = name => skills.renderSkillPrompt(skills.getSkill(name), "");
  assert.match(body("attack-chaining"), /impact of its final state, never the sum of its links/);
  assert.match(body("counterevidence"), /"None" is not counterevidence/);
  assert.match(body("severity-calibration"), /trust the anchors and say why/);
  const graph = read("src/adapters/ki-graph.js"), security = read("src/adapters/ki-security.js");
  for (const name of ["graph_digest", "graph_write"]) {
    assert.ok(body("attack-chaining").includes(name) && graph.includes('name: "' + name + '"'), name);
  }
  for (const [skill, tool] of [["attack-chaining", "security_replay_request"], ["counterevidence", "security_evidence_package"]]) {
    assert.ok(body(skill).includes(tool) && security.includes("name: '" + tool + "'"), tool);
  }
});
