const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../../../src/adapters/ki-reply-ui.js"), "utf8");
const scope = vm.createContext({f: (lang, key) => lang + "." + key});
vm.runInContext(source, scope);

test("the packaged diagram renderer draws labeled local images and rejects incomplete diagrams", async () => {
  const { render } = await import("../../../assets/diagrams/renderer.mjs");
  for (const [input, label] of [
    ["flowchart LR; A[Plan] --> B[Schedule];", "Schedule"],
    ["stateDiagram-v2\n[*] --> Queued", "Queued"],
    ["classDiagram\nTitle --> Book", "Book"],
    ["erDiagram\nMEMBER ||--o{ BOOK : borrows", "borrows"],
    ["sequenceDiagram\nLibrary->>Reader: Book ready", "Book ready"],
    ["xychart-beta\nx-axis [May,June]\nline [3,5]", "June"],
  ]) {
    const svg = await render(input, true);
    assert.match(svg,/^<svg .*viewBox=/);
    assert.ok(svg.includes(label), label);
    assert.doesNotMatch(svg, /@import|fonts\.googleapis|NaN|Infinity/);
  }
  for (const damaged of ["gantt\ntitle Schedule", "flowchart LR\nA -->", "xychart-beta\nline [3,not-a-number]"]) {
    await assert.rejects(render(damaged, false));
  }
  const bars = range => render("xychart-beta\nx-axis [May,June]\n" + range + "\nbar [3,5]", false);
  assert.match(await bars(""), />0<\/text>/);
  assert.doesNotMatch(await bars("y-axis 2 --> 6"), />0<\/text>/);
});

test("a broken reply falls back to unchanged text and local retry reuses the original children", () => {
  const content = fs.readFileSync(path.join(__dirname, "../../../src/adapters/ki-reply-boundary.js"), "utf8");
  const element = (type, props) => ({type, props});
  const Boundary = vm.runInNewContext(content + "\nKiReplyBoundary", {
    _: {createContext: () => ({Provider:"stream"}), Component: class {
      constructor(props){ this.props=props; }
      setState(state){this.state=state;}
    }},
    A:{jsx:element,jsxs:element},
  });
  const raw = "# Original\n\n<text>\n", children = {};
  const reply = new Boundary({item:{kind:"assistant",text:raw},lang:"en",children});
  assert.equal(reply.render().props.children,children);
  reply.setState(Boundary.getDerivedStateFromError());
  const [,retry,pre]=reply.render().props.children;
  assert.equal(pre.props.children,raw);
  retry.props.onClick();
  assert.equal(reply.render().props.children,children);
});

test("highlighting considers token density rather than a character cap", () => {
  const catalog = count => JSON.stringify(Array.from({ length: count }, (_, i) => ({ book: "Volume " + i, copies: i % 8 })));
  assert.equal(scope.kiDenseCode(catalog(120)), false);
  assert.equal(scope.kiDenseCode(catalog(1200)), true);
  assert.equal(scope.kiDenseCode("a".repeat(90000)), false);
  assert.equal(scope.kiDenseCode("书".repeat(90000)), false);
});

test("the explicit output-limit warning follows its own answer across language changes", () => {
  const warn = { kind: "notice", level: "warn", text: "zh-CN.run.truncatedLength" };
  const entries = [
    { kind: "user" }, { kind: "assistant", id: "intro", text: "Earlier" },
    { kind: "assistant", id: "part", text: "Partial" }, warn,
    { kind: "user" }, warn, { kind: "assistant", id: "full", text: "Complete" },
    { ...warn, text: "Some other warning" },
  ];
  assert.deepEqual(Array.from(scope.kiCutOffReplies(entries)), ["part"]);
});

test("the browser owns Markdown completion, so only acknowledge the request", () => {
  const received = [], urls = [];
  let fail = false;
  const harness = vm.createContext({
    document: { createElement: () => ({click() { if (fail) throw Error("Not available"); }}) },
    URL: {createObjectURL: () => "blob:sample", revokeObjectURL: url => urls.push(url)},
    Blob, setTimeout: callback => callback(),
  });
  vm.runInContext(source, harness);
  const run = () => harness.kiRequestMarkdown("hello", "example.md", (...args) => received.push(args), "en");
  run();
  fail = true;
  run();
  assert.deepEqual(received.map(([type]) => type), ["info", "error"]);
  assert.match(received[0][1], /download requested/i);
  assert.match(received[1][1], /try again/i);
  assert.deepEqual(urls, ["blob:sample", "blob:sample"]);
});
