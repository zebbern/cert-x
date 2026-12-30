const { test } = require("node:test");
const assert = require("node:assert/strict");
const { getEventListeners } = require("node:events");
const {createPresentationTools} = require("../../../background/documents/presentation-tools.mjs");
function fixture(disabled = []) {
  const questions = new Map(), ready = [], cleared = [];
  const scope = createPresentationTools({
    context: id => ({ profile:{id:id==="bug"?"bugbounty":"default"}, tools:{groups:{ptk:id==="ptk"}} }),
    available: tools => tools.filter(tool => !disabled.includes(tool.name)),
    ready: (id,call) => ready.push([id,call]),
    clearAnswer: key => cleared.push(key),
  }, questions);
  return {
    ready, cleared,
    tools: scope.kiPresentationTools,
    hint: scope.kiPresentationPrompt,
    call(name, args, { chat = "club", id = "one", signal } = {}) {
      const spec = scope.kiPresentationTools("main", chat).find(tool => tool.name === name);
      return spec.resolveExecution(args).execute({ signal, toolCallId: id });
    },
    answer: request => ({ ...scope.kiAnswerInChat(request) }),
    count: () => questions.size,
  };
}

const sourceItem = { title: "Club calendar", url: "https://example.org/club", claim: "Saturday meeting" };
const examples = {
  ask_user: { question: "When should we meet?", options: ["Friday", "Saturday"] },
  present_table: { title: "Books", columns: ["Title", "Cost", "Read", "Notes"], rows: [["Atlas", 8, true, null]] },
  present_chart: { title: "Attendance", type: "line", labels: ["May", "June"], series: [{ name: "Members", values: [12, 0] }] },
  create_document: { title: "Invitation", text: "Hello, readers.\n欢迎参加。" },
  compare_drafts: { title: "Changes", before: "", after: "New venue", afterLabel: "Revision" },
  propose_revision: { title:"Edit", documentId:"first", baseRevision:1, before:"Old", after:"Revised" },
  compare_passages: { title:"Compare", passages:[{title:"April",quote:"Closed"},{title:"May",quote:"Open"}] },
  reading_outline: { title:"Guide", sections:[{title:"Summary",summary:"Opening times"}] },
  prepare_packet: { title:"Deliverables", items:["Guide","Compare"] },
  show_sources: { title: "Dates", sources: [sourceItem] },
  read_aloud: { title: "Announcement", text: "The club meets tomorrow." },
};

test("the main chat advertises all eleven presentations with matching parameters", () => {
  const f = fixture(), tools = f.tools("main", "club");
  assert.deepEqual(Array.from(tools, tool => tool.name).sort(), Object.keys(examples).sort());
  assert.equal(f.tools("main", "").length, 0);
  assert.equal(f.tools("other", "club").length, 0);
  for (const id of ["bug","ptk"]) {
    assert.deepEqual(f.tools("main",id),[]);
    assert.equal(f.hint(id),"");
  }
  for (const { name, parameters } of tools) {
    assert.equal(parameters.type, "object");
    for (const key of parameters.required) assert.ok(Object.hasOwn(examples[name], key), name + "." + key);
    for (const key of Object.keys(examples[name])) assert.ok(Object.hasOwn(parameters.properties, key), name + "." + key);
  }
});

test("the host only receives markers for ready cards and releases finished answers",async()=>{
  const f = fixture();
  const question = f.call("ask_user", examples.ask_user);
  assert.equal(f.count(),1);
  assert.deepEqual(f.ready,[["club","one"]]);
  assert.equal(f.answer({chat:"club",call:"one",answer:"Tuesday"}).success,true);
  await question;
  assert.deepEqual(f.cleared,['ki_answer:["club","one"]']);
  await f.call("ask_user",{});
  await f.call("create_document",examples.create_document,{id:"cancelled",signal:AbortSignal.abort()});
  await f.call("create_document",examples.create_document,{id:"draft"});
  assert.deepEqual(f.ready,[["club","one"],["club","draft"]]);
});

test("chat guidance only mentions available interactive tools", () => {
  const f = fixture(["read_aloud", "compare_drafts"]);
  assert.equal(f.hint(""), "");
  assert.equal(fixture(Object.keys(examples)).hint("club"), "");
  const text = f.hint("club");
  assert.match(text, /ask_user/);
  assert.match(text, /propose_revision/);
  assert.doesNotMatch(text, /read_aloud|compare_drafts/);
});

test("non-question calls acknowledge the exact presentation without echoing its contents", async () => {
  const f = fixture();
  for (const [name, args] of Object.entries(examples)) {
    if (name === "ask_user") continue;
    const result = await f.call(name, args);
    assert.equal(result.isError, false);
    const { detailHint, ...receipt } = JSON.parse(result.output);
    assert.deepEqual(receipt, { presented: name, title: args.title,
      ...(name === "create_document" ? {documentId:"one",baseRevision:0} : {}) });
    if (name === "present_table") assert.match(detailHint, /sort.*download CSV.*table/i);
    else if (name === "prepare_packet") assert.match(detailHint, /checklist.*download HTML/i);
    else if (name === "show_sources") {
      assert.match(detailHint, /citations.*displayed/i);
      assert.ok(!detailHint.includes(sourceItem.url));
    } else assert.equal(detailHint, undefined);
  }
  assert.equal((await f.call("present_table", { ...examples.present_table, rows: [] })).isError, false);
  assert.equal((await f.call("present_chart", { ...examples.present_chart, type: "bar", unit: "books" })).isError, false);
  assert.equal(f.count(), 0);
});

test("invalid data returns a repair message and never starts a question", async () => {
  const f = fixture();
  const bad = {
    ask_user: [{ question: " " }, { options: ["Two", " Two "] }, { options: ["Yes", ""] }, { options: 1 }],
    present_table: [{ columns: [] }, { columns: [" "] }, { rows: [[1]] }, { rows: [[{}, 8, true, null]] }, { rows: [[1, Infinity, true, null]] }],
    present_chart: [{ type: "pie" }, { labels: ["April"] }, { series: [] }, { series: [{ name: "A", values: [1, NaN] }] }, { unit: 2 }],
    create_document: [{ title: "" }, { text: null }],
    compare_drafts: [{ before: null }, { after: " " }, { beforeLabel: false }],
    propose_revision: [{baseRevision:-1},{documentId:""},{after:null}],
    compare_passages: [{passages:[]},{passages:[{title:"One",quote:"one"}]}],
    reading_outline: [{url:"not a URL"},{sections:[{}]},{sections:[{title:"Intro",summary:"Note",url:"not a URL"}]}],
    prepare_packet: [{items:"bad"},{items:[false]}],
    read_aloud: [{ text: "" }, { text: 3 }],
    show_sources: [{ sources: [] }, { sources: [{ ...sourceItem, claim: "" }] },
      ...["relative", "file:///example.txt", "https://name@example.org", "mailto:info@example.org"]
        .map(url => ({ sources: [{ ...sourceItem, url }] }))],
  };
  for (const [name, patches] of Object.entries(bad)) {
    for (const args of [null, [], ...patches.map(patch => ({ ...examples[name], ...patch }))]) {
      const result = await f.call(name, args);
      assert.equal(result.isError, true, name);
      const { error, retryable, recovery } = JSON.parse(result.output);
      assert.ok(error && recovery, name);
      assert.equal(retryable, false);
      assert.equal(f.count(), 0);
    }
  }
});

test("a pair of unlabeled choices still waits for an answer, but missing or ambiguous options do not", async () => {
  const f = fixture();
  for (const args of [{}, {options:["Only"]}, {options:["Yes"," Yes "]}, {options:["A",""]},
    {question:" ",options:["A","B"]}, {questions:[{options:["A","B"]}]}]) {
    assert.equal((await f.call("ask_user", args)).isError, true);
    assert.equal(f.count(), 0);
  }
  const call = f.call("ask_user", { options:["Iris","Tulip"] });
  assert.equal(f.count(), 1);
  assert.equal(f.answer({chat:"club", call:"one", answer:"Tulip"}).success, true);
  assert.deepEqual(JSON.parse((await call).output), {answer:"Tulip"});
});

test("a combined single option gets a usable repair without guessing how to split the text", async () => {
  const f = fixture();
  const result = await f.call("ask_user", { options:["Trail A and Trail B (choose both)"] });
  assert.equal(result.isError, true);
  const { recovery } = JSON.parse(result.output);
  assert.match(recovery, /separate.*option/i);
  assert.match(recovery, /"question".*"options".*\["[^"]+",\s*"[^"]+"\]/);
  assert.equal(f.count(), 0);
});

test("a question group needs every answer and preserves the order",async()=>{
  const f=fixture();
  const questions=[{question:"When?"},{question:"Location?",options:["Here","There"]}];
  const call=f.call("ask_user",{questions});
  const send=answers=>f.answer({chat:"club",call:"one",answers});
  assert.equal(send(["Sunday"]).error,"empty");
  assert.equal(send(["Sunday",""]).error,"empty");
  assert.equal(send([" Sunday ","Here"]).success,true);
  assert.deepEqual(JSON.parse((await call).output),{answers:["Sunday","Here"]});
  assert.equal(f.count(),0);
});

test("identical call IDs stay separate across chats, reject duplicates and consume a single answer", async () => {
  const f = fixture(), controller = new AbortController();
  const first = f.call("ask_user", examples.ask_user, { signal: controller.signal });
  const second = f.call("ask_user", { question: "Preferred date?" }, { chat: "other" });
  assert.equal(f.count(), 2);
  assert.equal((await f.call("ask_user", examples.ask_user)).isError, true);
  assert.equal((await f.call("ask_user", examples.ask_user, { id: "" })).isError, true);
  assert.deepEqual(f.answer({ chat: "club", call: "one", answer: "  " }), { error: "empty" });
  assert.deepEqual(f.answer({ chat: "unknown", call: "one", answer: "Friday" }), { error: "closed" });
  assert.equal(f.count(), 2);
  assert.deepEqual(f.answer({ chat: "other", call: "one", answer: " Sunday  " }), { success: true });
  assert.deepEqual(JSON.parse((await second).output), { answer: "Sunday" });
  assert.equal(f.count(), 1);
  assert.deepEqual(f.answer({ chat: "club", call: "one", answer: "Saturday" }), { success: true });
  const result = await first;
  assert.equal(result.isError, false);
  assert.deepEqual(JSON.parse(result.output), { answer: "Saturday" });
  assert.deepEqual(f.answer({ chat: "club", call: "one", answer: "Friday" }), { error: "closed" });
  assert.equal(f.count(), 0);
  assert.equal(getEventListeners(controller.signal, "abort").length, 0);
});

test("skip and abort release pending questions and listeners, including an already aborted signal", async () => {
  const f = fixture();
  for (const mode of ["skip", "abort", "already aborted"]) {
    const controller = new AbortController();
    if (mode === "already aborted") controller.abort();
    const result = f.call("ask_user", examples.ask_user, { signal: controller.signal });
    if (mode === "skip") assert.deepEqual(f.answer({ chat: "club", call: "one", skip: true }), { success: true });
    if (mode === "abort") controller.abort();
    assert.deepEqual(JSON.parse((await result).output), mode === "skip" ? { skipped: true } : { cancelled: true });
    assert.equal(f.count(), 0);
    assert.equal(getEventListeners(controller.signal, "abort").length, 0);
    assert.deepEqual(f.answer({ chat: "club", call: "one", answer: "too late" }), { error: "closed" });
  }
});
