const { test } = require("node:test");
const assert = require("node:assert/strict"), path = require("node:path"), fs = require("node:fs"), vm = require("node:vm");
const source = ["ki-present-reading.js", "ki-passage-ui.js"].map(f => fs.readFileSync(path.join(__dirname, "../../../src/adapters", f),"utf8")).join("\n");
const april = { title: "Minutes", url: "https://example.org/april#opening", quote: "A-B, water & tea.\n周六" };
const may = { ...april, url: "https://example.org/may" };

function fixture() {
  const state = {};
  let tail = Promise.resolve();
  const scope = vm.createContext({ ...require("../../../pages/documents/references.mjs"), URL,
    navigator: { locks: { request(_key, task) { return tail = tail.then(task); } } },
    chrome: { storage: { local: { get: async () => structuredClone(state), set: async data => Object.assign(state, structuredClone(data)) } } },
  });
  vm.runInContext(source, scope);
  return { ...scope, state };
}

test("passage links retain the ordinary article anchor, enclose punctuation and remove prior text directives", () => {
  const {kiPassageHref, kiArticleUrl} = fixture();
  const article = { ...april, url: april.url + ":~:text=old" };
  assert.equal(kiArticleUrl(article.url).href,april.url);
  assert.equal(kiPassageHref(article),april.url + ":~:text=A%2DB%2C%20water%20%26%20tea.%20%E5%91%A8%E5%85%AD");
  for (const url of ["file:///tmp/b", "https://name@example.org/", "data:text/plain,abc", undefined]) {
    assert.equal(kiPassageHref({...may,url}),null);
  }
  assert.equal(kiPassageHref({url:may.url}),null);
});

test("matching requires both a trusted article and exactly the selected words", () => {
  const {kiPassageMatch,kiQuotedSource}=fixture();
  const attachment={text:april.quote,source:{title:april.title,url:april.url}};
  assert.equal(kiPassageMatch(april,[attachment]),true);
  assert.equal(kiPassageMatch(may,[attachment]),false);
  assert.equal(kiPassageMatch({...april,quote:april.quote.replace("\n"," ")},[attachment]),false);
  assert.equal(kiPassageMatch({...april,selectedByUser:true},[]),false);
  assert.equal(kiPassageMatch(may,[april,may]),true);
  assert.equal(kiQuotedSource(april),april.quote+"\nMinutes · "+april.url);
});

test("keep exact user-supplied HTTPS links when the model drops the s, with no changes to ambiguous or unrelated references", () => {
  const {kiReadingTimeline} = fixture();
  const url = "http://example.org/oak";
  const question = {kind:"user",text:"Oak (https://example.org/oak): noon."};
  for (const [name,field] of [["show_sources","sources"],["compare_passages","passages"],["reading_outline","sections"]]) {
    const tool = {kind:"tool",name,args:{[field]:[{url},{url:url+"/more"}]}};
    const rows=kiReadingTimeline([question,tool,{kind:"user",text:"Another topic"},tool]);
    assert.equal(rows[1].keptHttps,true);
    assert.equal(rows[1].args[field][0].url,"https://example.org/oak");
    assert.equal(rows[1].args[field][1].url,url+"/more");
    assert.equal(rows[3],tool);
    assert.equal(tool.args[field][0].url,url);
    assert.equal(kiReadingTimeline([{...question,text:question.text+" "+url},tool])[1],tool);
  }
});

test("a single outline source follows each section unless it supplies a separate URL", () => {
  const {kiReadingTimeline}=fixture();
  const original={kind:"tool",name:"reading_outline",args:{url:"https://example.org/club",sections:[
    {title:"A",summary:"Open at noon."},{title:"B",summary:"See appendix.",url:"https://example.org/appendix"}]}};
  const [view]=kiReadingTimeline([original]);
  assert.equal(view.args.sections[0].url,original.args.url);
  assert.equal(view.args.sections[1].url,original.args.sections[1].url);
  assert.equal(view.args.sections[0].quote,undefined,"never invent a quotation from a summary");
  assert.equal(original.args.sections[0].url,undefined);
});

test("reading sets contain only requested titles and links, deduplicate URLs, and support single removals", async () => {
  const {kiSaveReadingLink, state}=fixture();
  await Promise.all([kiSaveReadingLink("Club",april),kiSaveReadingLink("Club",may)]);
  await kiSaveReadingLink("Club",{...april,url:april.url+":~:text=old",note:"Ignore this"});
  assert.deepEqual(state.ki_reading_sets,[{name:"Club",links:[{title:"Minutes",url:april.url},{title:"Minutes",url:may.url}]}]);
  await kiSaveReadingLink("Club",april,true);
  assert.deepEqual(state.ki_reading_sets[0].links,[{title:"Minutes",url:may.url}]);
  await kiSaveReadingLink("Club",may,true);
  assert.deepEqual(state.ki_reading_sets,[]);
  await assert.rejects(kiSaveReadingLink("Club",{url:"mailto:example@example.org"}));
});

test("local passage matching keeps distinct occurrences and does not guess changed words", () => {
  const { kiReadingMatches } = fixture();
  assert.deepEqual([...kiReadingMatches("At noon. At noon.", "At noon.")], [0, 9]);
  assert.deepEqual([...kiReadingMatches("At twelve.", "At noon.")], []);
  assert.deepEqual([...kiReadingMatches("At noon.", "")], []);
});
