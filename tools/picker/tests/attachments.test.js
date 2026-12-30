const assert = require("node:assert/strict"), test = require("node:test");
const { addFiles, pendingFile, filesForSend } = require("../../../pages/documents/attachments.mjs");

function fixture() {
  let nextId = 0, items = [];
  const staged = [], released = [];
  const parser = {
    newId: () => String(++nextId), isImage: () => false, describe: (_, error) => error.message,
    overLimit: (_, max) => "notice.maxAttachments " + max,
    parse: async file => ({ kind: "file", fileName: file.name, text: await file.text }),
    original: file => file.original ?? file.name,
  };
  const state = {
    session: { current: "chat" }, removed: { current: new Set() }, update: fn => { items = Array.from(fn(items)); },
    stage: (id, original) => staged.push({ id, original }), release: id => released.push(id),
  };
  return {
    parser, state, staged, released, get items() { return items; },
    add: (files, retry) => addFiles(files, retry, { ...state, used: items.filter(item => item.status !== "error").length }, parser),
  };
}

test("mixed files retain distinct outcomes in selection order regardless of read order", async () => {
  for (const reverse of [false, true]) {
    const h = fixture(), reads = [Promise.withResolvers(), Promise.withResolvers()];
    const work = h.add([{ name: "a.xls", text: reads[0].promise }, { name: "b.svg", text: reads[1].promise }, { name: "c.txt", text: "ok" }]);
    const ids = h.items.map(item => item.id);
    assert.equal(filesForSend(h.items, true), null, "Partial send must wait for active reads");
    for (const i of reverse ? [1, 0] : [0, 1]) reads[i].reject(new Error(i ? "Unsupported" : "Convert"));
    await work;
    assert.deepEqual(h.items.map(item => item.id), ids);
    assert.deepEqual(h.items.map(item => item.error?.en), ["Convert", "Unsupported", undefined]);
    assert.equal(filesForSend(h.items, false), null);
    assert.equal(filesForSend(h.items, { type: "click" }), null, "Only explicit partial send can skip failures");
    assert.deepEqual(filesForSend(h.items, true).map(item => item.fileName), ["c.txt"]);
    assert.deepEqual(h.staged, [{ id: ids[2], original: "c.txt" }]);
    h.state.update(items => items.filter(item => item.id !== ids[0]));
    assert.deepEqual(h.items.map(item => item.fileName), ["b.svg", "c.txt"]);
  }
});

test("retry uses the same entry and file, and the saved draft holds no raw File", async () => {
  const h = fixture(), file = { name: "notes.txt", text: Promise.reject(new DOMException("Busy", "NotReadableError")) };
  await h.add([file]);
  const [entry] = h.items;
  assert.equal(entry.retryFile, file);
  assert.equal(pendingFile(entry).retryFile, undefined);
  file.text = "ok";
  await h.add([entry.retryFile], entry.id);
  assert.equal(h.items.length, 1);
  assert.equal(h.items[0].id, entry.id);
  assert.equal(h.items[0].status, "ready");
  assert.equal(h.items[0].retryFile, undefined);
  assert.equal(h.staged.length, 1);
});

test("a removed file or departed chat never reappears when the original read settles", async () => {
  for (const change of ["remove", "leave"]) {
    const h = fixture(), original = Promise.withResolvers(), work = h.add([{ name: "a.txt", text: "ok", original: original.promise }]);
    const [entry] = h.items;
    assert.equal(pendingFile(entry).status, "error");
    await new Promise(setImmediate);
    if (change === "remove") h.state.removed.current.add(entry.id);
    else h.state.session.current = "next";
    h.state.update(() => []);
    original.resolve("old file");
    await work;
    assert.deepEqual(h.staged, []);
    assert.deepEqual(h.items, []);
    assert.deepEqual(h.released, [entry.id]);
  }
});

test("files past the existing capacity get a named outcome, never staged data", async () => {
  const h = fixture();
  await h.add(Array.from({ length: 7 }, (_, i) => ({ name: i + ".txt", text: "content" })));
  assert.equal(h.staged.length, 6);
  assert.equal(h.items[6].fileName, "6.txt");
  assert.equal(h.items[6].status, "error");
  assert.match(h.items[6].error.en, /maxAttachments 6/);
  assert.equal(h.items[6].retryFile, undefined);
});

test("retrying a generated PDF page image never stages a second original file", async () => {
  const h = fixture(), file = new File(["image"], "Report.pdf - p. 2.png", {type:"image/png"});
  file.image = Promise.reject(new DOMException("Busy", "NotReadableError"));
  h.state.previews = { current: new Map() };
  h.parser.isImage = () => true;
  h.parser.parse = async image => ({ kind: "image", imageUrl: await image.image });
  const add = (files, retry, pageImage) => addFiles(files, retry, { ...h.state, used: 0, pageImage }, h.parser);
  await add([file], undefined, true);
  const [failed] = h.items;
  assert.equal(failed.retryFile, file);
  assert.equal(pendingFile(failed).pageImage, undefined);
  file.image = "encoded image";
  await add([failed.retryFile], failed.id, failed.pageImage);
  assert.equal(h.items[0].status, "ready");
  assert.equal(h.items[0].imageUrl, "encoded image");
  assert.deepEqual(h.staged, []);
  URL.revokeObjectURL(h.state.previews.current.get(failed.id));
});
