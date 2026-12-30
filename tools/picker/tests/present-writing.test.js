const { test } = require("node:test");
const assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm"), path = require("node:path");
const store = require("../../../background/documents/store.mjs");
const revisions = require("../../../background/documents/revisions.mjs");
const source = fs.readFileSync(path.join(__dirname, "../../../src/adapters/ki-present-writing.js"), "utf8");
function fixture(extra = {}) {
  const ui = vm.createContext({
    ...extra, ...store, ...revisions,
    kiWritingRead:id=>store.kiWritingRead(id,extra.chrome.storage.local),
    kiWritingCommit:(id,edit)=>store.kiWritingCommit(id,edit,extra.chrome.storage.local,extra.navigator.locks),
  });
  vm.runInContext(source, ui);
  return ui;
}
test("line comparison reconstructs both documents including repeated lines, empty drafts and terminal newlines", () => {
  const ui = fixture();
  const before = "City\nBirds\n\nCity\nمرحبا\n";
  const after = "City\nOwls\n\nCity\nمرحبا\nBooks\n";
  for (const pair of [[before, after], [after, before], ["", before], [after, ""], [before,before], ["一\n二\n一","二\n一\n一"]]) {
    const { blocks } = ui.kiWritingDiff(...pair);
    const render = omit => blocks.filter(b => b.kind !== omit).flatMap(b => b.lines).join("\n");
    assert.equal(render("add"), pair[0]);
    assert.equal(render("remove"), pair[1]);
  }
  const result = ui.kiWritingDiff(before, after);
  assert.equal(result.added, 2);
  assert.equal(result.removed, 1);
  assert.equal(ui.kiWritingDiff("one\r\ntwo","one\ntwo").added, 0);
});

test("large unrelated comparisons produce grouped changes", () => {
  const ui = fixture();
  const diff = ui.kiWritingDiff("A\n".repeat(10000), "B\n".repeat(10000));
  assert.equal(diff.added, 10000);
  assert.equal(diff.removed, 10000);
  assert.equal(diff.blocks.length, 3);
});

test("a repeated ending never turns an inserted schedule into removed lines", () => {
  const ui = fixture();
  const original = "Monday\nDoors open\nRead together\nLunch\nGroup discussion\nEnd";
  const extra = "Saturday\nLunch\nGroup discussion\nEnd\n";
  for (const prefix of ["", "Weekend programme\n"]) {
    const a = prefix + original, b = prefix + extra + original;
    const forward = ui.kiWritingDiff(a, b), reverse = ui.kiWritingDiff(b, a);
    assert.deepEqual([forward.removed, forward.added], [0, 4]);
    assert.deepEqual([reverse.removed, reverse.added], [4, 0]);
    assert.equal(forward.blocks.find(b => b.kind === "add").lines.join("\n") + "\n", extra);
  }
});

test("interior alignment retains a longest common sequence for repeated lines", () => {
  const ui = fixture();
  const sequences = [[], ...Array.from({ length: 30 }, (_, i) => (i + 2).toString(2).slice(1).split(""))];
  // Independent short-input oracle. Exhaust every pair of binary sequences up to four lines.
  for (const a of sequences) for (const b of sequences) {
    const keep = Array.from({length: a.length + 1}, () => Array(b.length + 1).fill(0));
    for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) {
      keep[i+1][j+1] = a[i] === b[j] ? keep[i][j] + 1 : Math.max(keep[i+1][j], keep[i][j+1]);
    }
    const {added, removed} = ui.kiWritingDiff(a.join("\n"), b.join("\n"));
    assert.equal(a.length - removed, keep[a.length][b.length]);
    assert.equal(b.length - added, keep[a.length][b.length]);
  }
});

test("individual passages can be accepted, rejected, and previewed without changing the baseline", () => {
  const ui = fixture();
  const diff = ui.kiWritingDiff("Opening\nFriday\nVenue\nPark", "Opening\nSunday\nVenue\nLibrary");
  assert.equal(diff.changes.length, 2);
  assert.equal(ui.kiWritingMerge(diff, [true, false]), "Opening\nSunday\nVenue\nPark");
  assert.equal(ui.kiWritingMerge(diff, [false, true]), "Opening\nFriday\nVenue\nLibrary");
  assert.equal(ui.kiWritingMerge(diff, [false, false]), "Opening\nFriday\nVenue\nPark");
});

test("only unique literal excerpts of the right revision expand into the full document", () => {
  const { kiWritingProposalText } = fixture();
  const original = { title: "Invitation", text: "Hello,\r\nFriday, 4 pm\r\nGoodbye!" };
  const data = { baseRevision: 0, before: "Friday, 4 pm", after: "Saturday, 4 pm" };
  const expanded = kiWritingProposalText(data, null, original);
  assert.equal(expanded.before, original.text);
  assert.equal(expanded.after, "Hello,\r\nSaturday, 4 pm\r\nGoodbye!");
  assert.equal(expanded.excerpt, true);
  assert.equal(kiWritingProposalText(data, { revision: 1, text: original.text }, original).blocked, "stale");
  assert.equal(kiWritingProposalText(data, null, null).blocked, "missing");
  for (const before of ["", "  ", "friday, 4 pm", "Friday,  4 pm"]) {
    assert.equal(kiWritingProposalText({ ...data, before }, null, original).blocked, "mismatch");
  }
  assert.equal(kiWritingProposalText({ ...data, before: "aa" }, null, { text: "aaa" }).blocked, "ambiguous");
  assert.equal(kiWritingProposalText({ ...data, before: original.text }, null, original).after, data.after);
});

test("line bookmarks move with insertions, retain edited rows and drop removed lines", () => {
  const move = fixture().kiWritingMoveMarks;
  const first = "A\nB\nC\nD";
  assert.deepEqual([...move(first, "Agenda\n" + first, [0,2,3])], [1,3,4]);
  assert.deepEqual([...move(first, "A\nC\nD", [1,2,3])], [1,2]);
  assert.deepEqual([...move(first, "A\nBee\nC\nD", [1,3])], [1,3]);
  assert.deepEqual([...move(first, "A", [0,2,3])], [0]);
});

test("a bookmark-only save in another editor survives a stale draft save", async () => {
  const records = {};
  const ui = fixture({
    navigator:{locks:{request:(_,run)=>run()}},
    chrome:{storage:{local:{get:async()=>structuredClone(records),set:async update=>Object.assign(records,update)}}},
  });
  const id="club:n", text="One\nTwo";
  await ui.kiWritingCommit(id,{original:text,text,expectedText:null,expectedRevision:0});
  const baseline={text,expectedText:text,expectedRevision:1,expectedBookmarks:[]};
  const mark=await ui.kiWritingCommit(id,{...baseline,bookmarks:[1]});
  assert.equal(mark.saved.revision,1);
  const stale=await ui.kiWritingCommit(id,{...baseline,text:"One\nToo",bookmarks:[]});
  assert.deepEqual(stale.conflict?.bookmarks,[1]);
  assert.deepEqual((await ui.kiWritingRead(id)).bookmarks,[1]);
});

test("concurrent editors cannot silently replace a newer save", async () => {
  // Use actual Web Locks where available. Node 22 test environments need a
  // keyed queue with the same per-name serialization.
  const pending = new Map(), locks = globalThis.navigator?.locks || {
    request(name, run) {
      const work = (pending.get(name) || Promise.resolve()).then(run);
      pending.set(name,work);
      return work;
    },
  };
  const entered = Promise.withResolvers(), release = Promise.withResolvers();
  const id = "example:message", key = "ki_writing:" + id;
  let writes = 0;
  const records = {};
  const ui = fixture({
    navigator: { locks },
    chrome: { storage: { local: {
      get: async () => ({ ...records }),
      set: async update => {
        if (update[key] === "First") { entered.resolve(); await release.promise; }
        if (key in update) writes++;
        Object.assign(records, update);
      },
    } } },
  });
  const save = (text, expectedText = null, expectedRevision = 0) =>
    ui.kiWritingCommit(id, { title:"Invitation", original:"Original", text, expectedText, expectedRevision });
  const first=save("First");
  await entered.promise;
  const second=save("Second");
  const independent=await ui.kiWritingCommit("example:other",{
    title:"Minutes",original:"Original",text:"Separate",expectedText:null,expectedRevision:0,
  });
  assert.equal(independent.saved.text,"Separate","Independent documents must not queue behind the first save");
  assert.equal(writes,0);
  release.resolve();
  const [one,two] = await Promise.all([first,second]);
  assert.equal(one.saved.text, "First");
  assert.equal(two.conflict.text, "First");
  assert.equal(records[key], "First");
  assert.equal(writes, 1);
  assert.equal((await save("Second", "First", 1)).saved.text, "Second");
  assert.equal(records[key], "Second");
  assert.equal((await save("Stale", "Second", 1)).conflict.revision, 2);
});

test("word emphasis preserves both original strings and marks the edited words", () => {
  const ui = fixture();
  const old = "Meet on Sunday at noon.\n周日", next = "Meet on Monday at noon.\n周一";
  const changes = ui.kiWritingWords(old,next);
  const join = rows => rows.map(item => item.text).join("");
  assert.equal(join(changes.before),old);
  assert.equal(join(changes.after),next);
  assert.equal(join(changes.before.filter(item=>item.changed)),"Sunday日");
  assert.equal(join(changes.after.filter(item=>item.changed)),"Monday一");
  assert.deepEqual([...ui.kiWritingFind("April 4. MAY 4. April 40","4.")],[6,13]);
  assert.deepEqual([...ui.kiWritingFind("[a] [A]", "[a]")],[0,4]);
});

test("text export preserves the exact revision and releases its browser URL", async () => {
  let data;
  const anchor = { click() { assert.equal(this.download, "Clubs-2026.txt"); } };
  const ui = fixture({
    document: { createElement: () => anchor }, Blob, setTimeout: fn => fn(),
    URL: { createObjectURL(blob) { data = blob; return "blob:example"; },
      revokeObjectURL(url) { assert.equal(url, "blob:example"); } },
  });
  const contents = "😊\nTuesday\n\nمرحبا";
  ui.kiWritingDownload("Clubs/2026.txt", contents);
  assert.equal(await data.text(), contents);
});
