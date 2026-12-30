const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const scope = vm.createContext({...require("../../../background/documents/card-contract.mjs")});
for (const file of ["ki-chat-cards.js", "ki-present-data.js"])
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../../../src/adapters",file), "utf8"), scope);

test("only an unrequested exact copy of the chart in this response starts folded", () => {
  const card = (name,args) => ({ kind:"tool", status:"success", id:name, toolCallId:name, name, args, kiResponseId:"one" });
  const chart = card("present_chart",{title:"Loans", type:"line", labels:["April","June"], unit:"books",
    series:[{name:"North",values:[1,2]}, {name:"East",values:[4,3]}]});
  const table = card("present_table",{title:"Loans", columns:["Category","North (books)","East (books)"],
    rows:[["April",1,4],["June",2,3]]});
  const check = (t=table,c=chart,prompt="Plot monthly loans") =>
    scope.kiTableRepeatsChart(t,[{kind:"user",text:prompt},c,t],"en");
  assert.equal(check(),true);
  assert.equal(check(table,chart,"Show both a chart and a separate table"),false);
  assert.equal(check(table,chart,"Plot monthly loans with downloadable CSV"),false);
  assert.equal(check(table,chart,"Show both the plot and a breakdown"),false);
  assert.equal(check(table,chart,"Share monthly loans"),false);
  assert.equal(check(table,{...chart,kiResponseId:"two"}),false);
  assert.equal(check({...table,kiResponseId:null},{...chart,kiResponseId:null}),false);
  for(const patch of [{isError:true},{status:"running"},{args:{...chart.args,unit:"items"}},{args:{...chart.args,labels:["May","June"]}}])
    assert.equal(check(table,{...chart,...patch}),false);
  for(const patch of [{title:"Previous loans"},{columns:["Month","North (books)","East (books)"]},
    {rows:[["April","1",4],["June",2,3]]},{rows:[...table.args.rows].reverse()},
    {columnTypes:["text","number","number"]}])
    assert.equal(check({...table,args:{...table.args,...patch}}),false);
});

test("a live view follows its other window and ignores delayed echoes, stale reads and unrelated cards",async()=>{
  let listener, close, resolve, written;
  const key="ki_table:chat:books", state=[];
  const initialRead=new Promise(done=>{resolve=done;});
  const env=vm.createContext({
    crypto:require("node:crypto").webcrypto,
    chrome:{storage:{session:{
      get:()=>initialRead, set:async data=>{written=data[key];},
      onChanged:{addListener(fn){listener=fn;},removeListener(fn){assert.equal(fn,listener);listener=null;}}
    }}},
    _:{useRef:current=>({current}),useEffect:effect=>{close=effect();},
      useState(initial){const value=typeof initial==="function"?initial():initial;
        return [value,next=>{if(typeof next==="object")state.push(next.query);}];}},
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname,"../../../src/adapters/ki-present-data.js"),"utf8"),env);
  const [,update]=env.kiPresentState(key,{query:""});
  assert.equal(typeof listener,"function");
  listener({other:{newValue:{query:"unrelated"}}});
  listener({[key]:{newValue:{query:"from reader"}}});
  resolve({[key]:{query:"stale read"}});
  await initialRead;
  update({query:"local"});
  const earlier=written;
  update({query:"typing"});
  listener({[key]:{newValue:earlier}});
  assert.deepEqual(state,["from reader","local","typing"]);
  close();
  assert.equal(listener,null);
});

test("table search and numeric sorting keep the original data intact and missing values last", () => {
  const rows = [["Book 10", -1], ["Book 2", 12], ["Apple", 5], ["Book 1", null], ["Book 3", 0]];
  const initial = structuredClone(rows);
  const ids = (query, sort) => scope.kiPresentRows(rows, query, sort, "en").map(([label]) => label);
  assert.deepEqual(ids(" boOK ", { column: 1, desc: true }), ["Book 2", "Book 3", "Book 10", "Book 1"]);
  assert.deepEqual(ids("Book", { column: 0 }), ["Book 1", "Book 2", "Book 3", "Book 10"]);
  assert.deepEqual(ids("12", null), ["Book 2"]);
  assert.deepEqual(ids("absent", null), []);
  assert.deepEqual(rows, initial);
});

test("a scoped search combines with an exact cell filter without flattening values", () => {
  const rows = [["Ruby", "East", 2], ["East", "Ruby", 2], ["Ruby", "East", "2"], ["Ruby", "West", null], ["Ruby", "East", 20]];
  const filter = (query, scopeColumn, value) => scope.kiPresentRows(rows,query,{column:1},"en",[],scopeColumn,
    value === undefined ? null : {column:2,value});
  assert.deepEqual(filter("EAST",0),[rows[1]]);
  assert.deepEqual(filter("east",1,2),[rows[0]]);
  assert.deepEqual(filter("",null,"2"),[rows[2]]);
  assert.deepEqual(filter("",null,null),[rows[3]]);
  assert.deepEqual(filter("  east  ",null),[rows[0],rows[2],rows[4],rows[1]]);
});

test("downloaded CSV quotes headers, multiline cells and formula-like strings while retaining typed numbers", () => {
  const csv = scope.kiPresentCsv(["=total", "Price"], [['A "title",\nnext line', -1.5], [" +total", null], ["\tconcat", false]]);
  assert.equal(csv, `"'=total","Price"\r\n"A ""title"",\nnext line",-1.5\r\n"' +total",\r\n"'\tconcat",false\r\n`);
});

test("chart scale includes zero and stays finite across all-zero, signed and large values", () => {
  const scale = values => scope.kiPresentScale([{values}]);
  assert.equal(scale([0, 0]).y(0), 1);
  assert.equal(scale([-3, -9]).y(0), 0);
  assert.equal(scale([5, 8]).y(0), 1);
  const mixed = scope.kiPresentScale([{values: [-2, 0]}, {values: [0, 2]}]);
  assert.deepEqual([-2, 0, 2].map(mixed.y), [1, .5, 0]);
  const max = Number.MAX_VALUE;
  assert.deepEqual([-max, 0, max].map(scale([max,-max]).y), [1, .5, 0]);
});

test("column interpretation is stable across order and filtering, with identifier text intact", () => {
  const sort = (values, types, desc = false, query = "") =>
    scope.kiPresentRows(values.map(v => [v]), query, { column: 0, desc }, "en", types).flat();
  for (const order of [[-10,-2,"-5"], [-2,"-5",-10], ["-5",-10,-2]]) {
    assert.deepEqual(sort(order), [-10,"-5",-2]);
    assert.deepEqual(sort(order, ["number"], true), [-2,"-5",-10]);
  }
  assert.deepEqual(sort([1.05,1.2,"1.10"]), [1.05,"1.10",1.2]);
  assert.equal(scope.kiPresentMode([["0012"],["18"]], 0), "text");
  assert.deepEqual(sort(["0012","2","3",null],["number"]),["2","3","0012",null]);
  assert.deepEqual(sort(["0012",null,-10,"none","-5"],["number"]),[-10,"-5","0012","none",null]);
  assert.equal(scope.kiPresentMode([[-1],["-2"]],0,"text"), "text");
  assert.equal(scope.kiPresentMode([["-1"],["-2"]],0), "number");
  assert.equal(scope.kiPresentMode([["10010000000000001"],["3"]],0), "text");
});

test("table pages scale with column cost without cutting off CSV output", () => {
  const columns = ["Book", "Count", "Shelf", "Loaned"], rows = Array.from({length:1200},(_,i)=>["Book "+(i+1), i+1, "Top", true]);
  const size = scope.kiPresentPageSize(columns);
  assert.ok(size > 0 && size < rows.length);
  assert.ok(scope.kiPresentPageSize(columns.slice(0,2)) > size);
  assert.equal(scope.kiPresentPageSize(Array(2000)),1);
  const csv = scope.kiPresentCsv(columns,scope.kiPresentRows(rows,"",{column:1,desc:true},"en"));
  const lines = csv.trimEnd().split("\r\n");
  assert.equal(lines.length,rows.length+1);
  assert.deepEqual(lines.slice(1),Array.from({length:1200},(_,i)=>'"Book '+(1200-i)+'",'+(1200-i)+',"Top",true'));
});

test("row selection survives reordering and paging, preserves duplicates and excludes hidden rows", () => {
  const rows = Array.from({length:1200},(_,i)=>["Book "+i,i]);
  rows[3]=[...rows[1]];
  const index = new Map(rows.map((row,i)=>[row,i]));
  const chosen = [1,3,1199,1];
  const sorted = scope.kiPresentRows(rows,"",{column:1,desc:true},"en");
  const {checked, selectedRows} = scope.kiPresentSelection(index,sorted,chosen);
  assert.equal(checked.size,3);
  assert.deepEqual(selectedRows.map(row=>index.get(row)),[1199,1,3]);
  const filtered = scope.kiPresentRows(rows,"Book 1199",null,"en");
  assert.deepEqual(scope.kiPresentSelection(index,filtered,chosen).selectedRows,[rows[1199]]);
  assert.deepEqual(scope.kiPresentSelection(index,rows,[]).selectedRows,[]);
});
