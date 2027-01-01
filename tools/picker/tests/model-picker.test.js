const { test } = require("node:test");
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../../../src/adapters/ki-components.js"), "utf8");
const { kiPickerCatalog: catalog, kiPickerKey: key, kiPickerView: view } = vm.runInNewContext(
  source + "\n;({kiPickerCatalog,kiPickerKey,kiPickerView})");
const make = (id, name, connectionId = "one") => ({ modelId: id, connectionId, label: name });

test("model search spans provider and title with any word order", () => {
  const item = make("openai/gpt-4.1-mini", "GPT-4.1 Mini");
  const list = catalog([item], [{ id: "one", label: "Reading club" }], x => x.label);
  assert.equal(list.search("mini   gpt")[0]?.m, item);
  assert.equal(list.search("MINI reading OpenAI")[0]?.m, item);
  assert.equal(list.search("mini missing").length, 0);
  assert.equal(list.search("  ").length, 1);
});

test("opening before the saved choice resolves focuses the exact provider when it arrives", () => {
  const first = make("atlas/mini", "Mini", "left");
  const second = make("atlas/mini", "Mini", "right");
  const list = catalog([first,second], [], x => x.label);
  assert.equal(view(list,null,"",false,null).index,-1);
  assert.equal(view(list,null,"",false,key(second)).index,1);
  assert.equal(view(list,null,"mini",false,key(second)).index,-1);
  assert.equal(view(list,key(first),"",false,key(second)).index,0);
  assert.equal(view(list,key(make("atlas/gone","Gone")),"",false,key(second)).index,-1);
});
const selected = make("beech/blue", "Blue");
const red = make("atlas/red", "Red"), green = make("atlas/green", "Green");
const options = models => catalog(models, [{ id: "one", label: "Birch" }, { id: "two", label: "Maple" }], row => row.label);

test("the highlighted identity survives headings, regrouping and the eight/nine item boundary", () => {
  const eight = [red, selected, green, ...Array.from({ length: 5 }, (_, i) => make("atlas/" + i, "Other " + i))];
  const nine = [...eight, make("beech/new", "New")];
  const saved = key(selected);
  const flat = view(options(eight), saved, "", false, saved);
  assert.equal(flat.index, 7);
  assert.equal(flat.options[flat.index].m, selected);
  const expanded = view(options(nine), saved, "", false, saved);
  assert.equal(expanded.vendor, "Beech");
  assert.equal(expanded.options[expanded.index].m, selected);
  const groups = view(options(nine), saved, "", true, saved);
  assert.equal(groups.index, 1);
  assert.equal(groups.options[groups.index].m, selected);
  const collapsed = view(options(eight.reverse()), saved, "", true, saved);
  assert.equal(collapsed.providers, false);
  assert.equal(collapsed.options[collapsed.index].m, selected);
  const gone = view(options(nine.filter(item => item !== selected)), saved, "", true, saved);
  assert.equal(gone.index, -1);
});

test("query refresh never substitutes the same model ID at a different provider", () => {
  const other = make(selected.modelId, selected.label, "two");
  const saved = key(selected);
  const two = options([other, selected]);
  assert.equal(two.names.get("Blue"), 2);
  assert.equal(view(two, saved, "blue", false, saved).index, 1);
  assert.equal(view(options([selected, other]), saved, "blue", false, saved).index, 0);
  assert.equal(view(options([other]), saved, "blue", false, saved).index, -1);
  assert.equal(view(two, saved, "missing", false, saved).options.length, 0);
  assert.equal(view(two, key(other), "maple", false, saved).options[0].m, other);
  assert.notEqual(key(make("b::c", "Blue", "a")), key(make("c", "Blue", "a::b")));
});

test("OpenRouter's own routes share the provider name and keep custom connection labels", () => {
  const direct = make("openrouter/auto", "Auto Router");
  const second = make("openrouter/auto", "Auto Router", "two");
  const list = catalog([direct, second], [{id:"one",label:"OpenRouter"},{id:"two",label:"Library"}], x => x.label);
  assert.equal(list.rows[0].vendor, list.rows[0].conn);
  assert.equal(list.rows[1].vendor, "OpenRouter");
  assert.equal(list.rows[1].conn, "Library");
});

// The picker derives a logo key from the provider label alone, so a preset label
// needs a matching key in src/panel/provider-icons.json.
test("both Z.ai presets keep the Z.ai logo in the picker", () => {
  const { presetById } = require("../../../src/providers/providers-catalog.mjs");
  const names = Object.keys(require("../../../src/panel/provider-icons.json"));
  const { kiSplit, kiVendorIcon } = vm.runInNewContext(source + "\n;({kiSplit,kiVendorIcon})",
    { kiVendorIcons: Object.fromEntries(names.map(name => [name, { f: name }])) });
  for (const id of ["zai", "zai-standard"]) {
    const { label } = presetById(id);
    const { vendor } = kiSplit({ modelId: "glm-5.4" }, label + " · glm-5.4");
    assert.equal(vendor, label, id);
    assert.ok(kiVendorIcon(vendor), label + " has no logo");
  }
});
