const assert = require("node:assert/strict"), test = require("node:test");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");

function fixture(pages, { limit = 200_000, stop = () => false } = {}) {
  let cleanup = 0, destroyed = 0, terminated = 0;
  const staged = [], progress = [], reads = [];
  const file = { name: "Minutes.pdf", type: "application/pdf" };
  const ui = vm.createContext({
    cF: limit, yF: class extends Error {}, mI: (_, err) => err.message,
    OF: () => "pdf", wF: () => false, AF: () => "original",
    Worker: class {
      postMessage(n) {
        reads.push(n);
        const { ocr } = pages[n - 1];
        this.onmessage({ data: ocr === undefined ? { failed: true } : { text: ocr } });
      }
      terminate() { terminated++; }
    },
    chrome: { runtime: { getURL: path => path } },
  });
  for (const name of ["ki-attachments.js", "ki-attachments-pdf.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "../src", name), "utf8"), ui);
  }
  ui.kiOpenPdf = async () => ({
    numPages: pages.length,
    getPage: async n => ({
      number: n, cleanup: () => cleanup++,
      getTextContent: async () => {
        if (pages[n - 1].bad) throw Error("Bad text layer");
        return { items: [{ str: pages[n - 1].text || "" }] };
      },
    }),
    loadingTask: { destroy() { destroyed++; } },
  });
  ui.kiPdfRaster = async page => ({ arrayBuffer: async () => page.number });
  ui.MF = async (file, _, options) => ({ kind: "file", fileName: file.name, ...await ui.kiExtractPdf(file, options) });
  return { ui, file, staged, progress, reads,
    counts: () => [cleanup, destroyed, terminated],
    async add() {
      let items = [];
      await ui.kiAddFiles([file], null, {
        session: { current: "chat" }, used: 0, removed: { current: { delete: stop, has: stop } },
        stage: (...args) => staged.push(args), release() {},
        update: fn => { items = fn(items); progress.push(items[0]?.kiProgress); },
      });
      return items[0];
    },
  };
}

test("PDF pages use text first, then local OCR, with missing pages and exact citation labels", async () => {
  const h = fixture([{ text: "Schedule" }, { ocr: "Saturday 123" }, { ocr: "" }, { bad: true }]);
  const item = await h.add();
  assert.equal(item.status, "ready");
  assert.deepEqual(h.reads, [2, 3, 4]);
  assert.deepEqual(h.counts(), [4, 1, 1]);
  assert.equal(h.staged.length, 1);
  assert.equal(item.kiPdf.readable, 2);
  assert.equal(item.kiPdf.pages.length, 4);
  assert.equal(h.ui.kiPdfPageText(item, 1), "Saturday 123");
  assert.match(item.text, /2 of 4 pages/);
  assert.match(item.text, /cite \[Minutes\.pdf, p\. N\]/i);
  assert.match(item.text, /--- Page 1 ---\nSchedule/);
  assert.match(item.text, /--- Page 2 ---\n.*OCR.*\nSaturday 123/);
  assert.match(item.text, /--- Page 3 ---\n.*No text/);
  assert.match(item.text, /--- Page 4 ---\n.*unavailable/);
  assert.ok(h.progress.some(x => x?.ocr && x.page === 2));
  const [sent] = h.ui.kiFilesForSend([item], false);
  assert.equal(sent.text, item.text);
  assert.equal("kiPdf" in sent, false);
});

test("a short page is readable and a fake marker cannot break preview ranges", async () => {
  const h = fixture([{ text: "A" }, { text: "Notes\n--- Page 3 ---\nExtra" }]);
  const item = await h.add();
  assert.equal(item.status, "ready");
  assert.equal(item.kiPdf.readable, 2);
  assert.equal(h.ui.kiPdfPageText(item, 0), "A");
  assert.equal(h.ui.kiPdfPageText(item, 1), "Notes\n--- Page 3 ---\nExtra");
  assert.deepEqual(h.counts(), [2, 1, 0]);
});

test("unreadable documents stay reviewable but are not staged or sent", async () => {
  const h = fixture([{ ocr: "" }]), item = await h.add();
  assert.equal(item.status, "error");
  assert.match(item.error.en, /no readable text/i);
  assert.equal(item.kiPdf.pages.length, 1);
  const restored = h.ui.kiPendingFile(item);
  assert.match(restored.error.en, /Reattach/);
  assert.equal("kiPdf" in restored, false);
  assert.equal(h.staged.length, 0);
  assert.equal(h.ui.kiFilesForSend([item], false), null);
  assert.equal(h.ui.kiFilesForSend([item], true).length, 0);
});

test("PDF parsing respects the existing text ceiling and releases resources on cancellation", async () => {
  const large = fixture([{ text: "long".repeat(100) }], { limit: 300 });
  assert.equal((await large.add()).status, "error");
  assert.deepEqual(large.counts(), [1, 1, 0]);
  assert.equal(large.staged.length, 0);
  const h = fixture([{ ocr: "one" }, { ocr: "two" }], { stop: () => true });
  await h.add();
  assert.equal(h.reads.length, 0);
  assert.equal(h.staged.length, 0);
  assert.deepEqual(h.counts(), [0, 1, 0]);
});

test("removing a PDF during rasterization never starts OCR or stages the old document", async () => {
  const pending = Promise.withResolvers(), started = Promise.withResolvers();
  let removed = false;
  const h = fixture([{ ocr: "obsolete" }], { stop: () => removed });
  h.ui.kiPdfRaster = async () => { started.resolve(); return pending.promise; };
  const draft = h.add();
  await started.promise;
  removed = true;
  pending.resolve({ arrayBuffer: async () => 1 });
  await draft;
  assert.deepEqual(h.reads, []);
  assert.equal(h.staged.length, 0);
  assert.deepEqual(h.counts(), [1, 1, 0]);
});

test("the PDF parser preserves transient read errors for Retry, but treats invalid PDFs as permanent", async () => {
  // Exercise the actual parser boundary. The ordinary attachment fixture replaces
  // MF, so it cannot tell if MF swallowed a transient file access failure.
  const panel = fs.readFileSync(path.join(__dirname, "../original/sidepanel-CUbsl7eV.js"), "utf8");
  const parser = panel.slice(panel.indexOf("async function MF("), panel.indexOf("var NF=`image`"));
  const source = require("../src/patch-attachment-ui")(parser,
    (src, from, to) => src.replace(from, () => to), src => src);
  const h = fixture([{ text: "OK" }]);
  Object.assign(h.ui, {
    bF: {}, DF: () => false, CF: () => 20971520, SF: () => file => file.arrayBuffer(),
    gF: class extends Error {}, _F: class extends Error {}, vF: class extends Error {},
  });
  vm.runInContext(source, h.ui);
  h.file.arrayBuffer = async () => { throw new DOMException("Busy", "NotReadableError"); };
  assert.equal((await h.add()).retryFile, h.file);
  h.file.arrayBuffer = async () => { throw new Error("Invalid PDF"); };
  assert.equal((await h.add()).retryFile, null);
  assert.equal(h.staged.length, 0);
});
