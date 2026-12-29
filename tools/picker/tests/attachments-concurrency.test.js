const assert = require("node:assert/strict"), test = require("node:test");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const crypto = require("node:crypto").webcrypto;

const doc = (name, content) => new File([content], name, { type: "application/pdf", lastModified: 123 });

function fixture(hardware = {}) {
  let next = 0, items = [], active = 0, peak = 0, workers = 0;
  const staged = [], opened = [], rasterized = [];
  const ui = vm.createContext({
    crypto, navigator: hardware, chrome: { runtime: { getURL: url => url } },
    cF: 200_000, OF: () => String(++next), wF: () => false, AF: file => file.name,
    mI: (_, e) => e.message, Worker: class {
      constructor() { workers++; }
      postMessage(content) { this.onmessage({ data: { text: "OCR " + content } }); }
      terminate() { workers--; }
    },
    DF: () => null, CF: () => 20 * 1024 * 1024, bF: {},
    jF: (file, text) => ({ fileName: file.name, kind: "file", text }),
    gF: class extends Error {}, _F: class extends Error {}, vF: class extends Error {}, yF: class extends Error {},
  });
  const base = fs.readFileSync(path.join(__dirname, "../original/sidepanel-CUbsl7eV.js"), "utf8");
  const parser = base.slice(base.indexOf("async function MF("), base.indexOf("var NF="));
  const source = require("../src/patch-attachment-ui")("function PI(){}\n" + parser,
    (src, from, to) => src.replace(from, () => to), src => src);
  vm.runInContext(source, ui);
  const state = {
    session: { current: "chat" }, removed: { current: new Set() }, update(fn) { items = Array.from(fn(items)); },
    stage(id) { staged.push(id); }, release() {},
  };
  const h = {
    staged, opened, rasterized, state, ui,
    get items() { return items; }, get workers() { return workers; }, get peak() { return peak; },
    async read(content) { return content; },
    async scan() {},
    add(files, retryId) {
      return ui.kiAddFiles(files, retryId, { ...state, used: items.filter(i => i.status !== "error").length, ready: items });
    },
    remove(id) { state.removed.current.add(id); items = items.filter(i => i.id !== id); },
  };
  ui.SF = () => ui.kiExtractPdf;
  ui.kiOpenPdf = async file => {
    const content = new TextDecoder().decode(await file.arrayBuffer());
    opened.push(content);
    const text = await h.read(content);
    return { numPages: 1, loadingTask: { async destroy() {} },
      async getPage() { return { content, async getTextContent() { return { items: [{ str: text }] }; }, cleanup() {} }; } };
  };
  ui.kiPdfRaster = async page => {
    rasterized.push(page.content);
    active++;
    peak = Math.max(peak, active);
    try { await h.scan(page.content); } finally { active--; }
    return { arrayBuffer: async () => page.content };
  };
  return h;
}

test("an unrelated PDF finishes while another is pending, and equal metadata cannot hide edits", async () => {
  const h = fixture(), blocked = Promise.withResolvers();
  h.read = content => content === "aaa" ? blocked.promise : content;
  const first = h.add([doc("Agenda.pdf", "aaa")]);
  await h.add([doc("Agenda.pdf", "bbb")]);
  assert.deepEqual(h.items.map(item => item.status), ["parsing", "ready"]);
  assert.match(h.items[1].text, /bbb$/);
  blocked.resolve("aaa");
  await first;
  assert.match(h.items[0].text, /aaa$/);
  assert.equal(h.opened.length, 2);
});

test("overlapping copies share one extraction, even after one copy is removed", async () => {
  const h = fixture(), blocked = Promise.withResolvers(), started = Promise.withResolvers();
  h.read = () => { started.resolve(); return blocked.promise; };
  const first = h.add([doc("Minutes.pdf", "identical")]);
  const second = h.add([doc("Meeting.pdf", "identical")]);
  const [left, right] = h.items;
  await started.promise;
  h.remove(left.id);
  blocked.resolve("Monday meeting");
  await Promise.all([first, second]);
  assert.equal(h.opened.length, 1);
  assert.deepEqual(h.staged, [right.id]);
  assert.match(h.items[0].text, /Cite \[Meeting\.pdf, p\. N\]/);
  assert.equal(h.ui.kiPdfPageText(h.items[0], 0), "Monday meeting");
  await h.add([doc("Again.pdf", "identical")]);
  assert.equal(h.opened.length, 1);
  assert.notEqual(h.items[0].id, h.items[1].id);
  assert.match(h.items[1].text, /Cite \[Again\.pdf, p\. N\]/);
  h.items.forEach(item => h.remove(item.id));
  await h.add([doc("Again.pdf", "identical")]);
  assert.equal(h.opened.length, 2, "no retained document cache after the tray empties");
});

test("failed extraction is never reused on retry", async () => {
  const h = fixture(), file = doc("Minutes.pdf", "Monday");
  h.read = async () => { throw new DOMException("In use", "NotReadableError"); };
  await h.add([file]);
  const [failed] = h.items;
  assert.equal(failed.retryFile, file);
  h.read = async content => content;
  await h.add([failed.retryFile], failed.id);
  assert.equal(h.opened.length, 2);
  assert.deepEqual(h.staged, [failed.id]);
  assert.match(h.items[0].text, /Monday$/);
});

test("large canvases respect device memory, text bypasses OCR and queued removals are skipped", async () => {
  for (const [hardware, limit] of [[{}, 1], [{deviceMemory: 8, hardwareConcurrency: 8}, 2]]) {
    const h = fixture(hardware), gate = Promise.withResolvers(), started = Promise.withResolvers();
    h.read = async content => content === "text" ? content : "";
    h.scan = async () => {
      if (h.rasterized.length === limit) started.resolve();
      await gate.promise;
    };
    const scan = h.add(["1","2","3","4"].map(x => doc(x + ".pdf", x)));
    await started.promise;
    await h.add([doc("Text.pdf", "text")]);
    assert.match(h.items.at(-1).text, /text$/);
    const queued = h.items.find(i => !h.rasterized.includes(i.fileName[0]) && i.fileName !== "Text.pdf");
    assert.ok(queued, "a queued scan must remain removable");
    h.remove(queued.id);
    gate.resolve();
    await scan;
    assert.equal(h.peak, limit);
    assert.equal(h.rasterized.length, 3);
    assert.ok(!h.rasterized.includes(queued.fileName[0]));
    assert.ok(h.items.every(item => item.status === "ready"));
    assert.equal(h.workers, 0);
  }
});

test("DOCX extraction shares identical bytes only within the same format and current draft", async () => {
  const h = fixture(), reads = [];
  h.ui.SF = name => name.endsWith(".pdf") ? h.ui.kiExtractPdf : async file => {
    const content = new TextDecoder().decode(await file.arrayBuffer());
    reads.push(content);
    return "Word " + content;
  };
  await h.add([doc("Club.docx", "May"), doc("Copy.docx", "May"), doc("Club.pdf", "May")]);
  assert.deepEqual(reads, ["May"]);
  assert.equal(h.items[0].text, "Word May");
  assert.equal(h.items[1].fileName, "Copy.docx");
  assert.match(h.items[2].text, /Cite \[Club\.pdf/);
  // During a switch the last render's tray may still be in the pending ref.
  h.state.session.current = "another";
  await h.add([doc("Club.docx", "May")]);
  assert.deepEqual(reads, ["May", "May"]);
});

test("abandoning every subscriber prevents staging and a later selection starts fresh", async () => {
  const h = fixture(), started = Promise.withResolvers(), blocked = Promise.withResolvers();
  h.read = () => { started.resolve(); return blocked.promise; };
  const pending = h.add([doc("Old.pdf", "same"), doc("Copy.pdf", "same")]);
  await started.promise;
  h.items.forEach(item => h.remove(item.id));
  blocked.resolve("cancelled");
  await pending;
  assert.deepEqual(h.staged, []);
  assert.deepEqual(h.items, []);
  h.read = async () => "fresh";
  await h.add([doc("New.pdf", "same")]);
  assert.equal(h.opened.length, 2);
  assert.match(h.items[0].text, /fresh$/);
});
