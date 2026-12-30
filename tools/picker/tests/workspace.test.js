const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const kiJobRecords = require("../../../background/local/jobs.mjs");
const source = fs.readFileSync(path.join(__dirname, "../../../src/adapters/ki-workspace.js"), "utf8");
function fixture() {
  const data = { ki_native_settings: { enabled: true, servers: [] }, ki_mcp_servers: [{ url: "https://example.com", token: "PRIVATE-TOKEN" }], sidepanel_connections: [{ apiKey: "PRIVATE-KEY" }] };
  let host = { version: 1, revision: 2, features: ["command_jobs"], node: "v24", platform: "win32" };
  const files = new Map(), listeners = [];
  const context = vm.createContext({ console, URL, Date, crypto: require("node:crypto").webcrypto, atob, btoa, kiJobRecords,
    chrome: { runtime: { id: "test", getManifest: () => ({ version: "1.0.0" }), getURL: path => "chrome-extension://test/" + path, onMessage: { addListener: fn => listeners.push(fn) } },
      storage: { local: { get: async () => ({ ...data }), set: async update => Object.assign(data, update) } } },
    KI_POLICY_KEY: "ki_tool_permissions", kiMcpCache: { tools: [], errors: [] }, kiNativeCache: { tools: [], errors: [] },
    kiNativeSettings: async () => data.ki_native_settings,
    kiPolicyClean: () => ({ groups: {}, tools: {} }), kiPolicyRule: () => "inherit", kiPolicyBrowserMeta: name => ({ name, family: "browser" }),
    kiPolicyInventory: async () => ({ tools: [{ name: "echo", group: "mcp", family: "mcp" }, { name: "local_read_job", family: "local" }] }),
    XB: { snapshot: async () => ({ connected: false }) },
    kiNativeRpc: async (op, params) => {
      if (op === "status") { if (host instanceof Error) throw host; return host; }
      if (op === "read_file") { const bytes = files.get(params.path); if (!bytes) throw Error("ENOENT"); const chunk = bytes.subarray(params.offset, params.offset + params.max_bytes); return { content: chunk.toString("base64"), size: bytes.length, nextOffset: params.offset + chunk.length, bytesRead: chunk.length, truncated: params.offset + chunk.length < bytes.length }; }
      if (op === "job_list") return [];
      throw Error(op);
    },
  });
  vm.runInContext(source, context);
  return { context, data, files, host: value => host = value, request: (message, sender) => new Promise(resolve => listeners[0]({ type: "KI_WORKSPACE", ...message }, sender, resolve)) };
}
test("a capability name search is labelled and never presented as the entire catalog",async()=>{
  const {context}=fixture();
  const registry=["click","mouse_click",...Array.from({length:200},(_,i)=>"entry"+i),"read_page","list_tabs"];
  context.kiPolicyInventory=async()=>({tools:registry.map(name=>({name,family:"browser"}))});
  const check=async args=>JSON.parse((await context.kiProductTools()[0].resolveExecution(args).execute()).output);
  const filter=await check({tool:"click"});
  assert.deepEqual(filter.permissions.tools.map(item=>item.name),["click","mouse_click"]);
  assert.equal(filter.permissions.filter,"click");
  assert.equal(filter.permissions.toolCount,2);
  assert.equal(filter.permissions.totalToolCount,registry.length);
  assert.equal(filter.browserControl.optional,true);
  assert.equal(filter.browserControl.connected,false);
  const summary=await check({});
  assert.deepEqual(summary.permissions.availableTools,registry);
  assert.equal(summary.permissions.truncated,false);
  const full=await check({detail:"full"});
  assert.equal(full.permissions.tools.length,200);
  assert.equal(full.permissions.truncated,true);
});

test("capabilities distinguish configured from ready, detect host upgrades and omit credentials", async () => {
  const f = fixture(); f.host({ version: 1, node: "v22", platform: "win32" });
  const health = await f.context.kiWorkspaceHealth();
  assert.equal(health.local.host.updateNeeded, true); assert.equal(health.mcp.discoveredTools, 0);
  assert.equal(health.permissions.tools.find(tool => tool.name === "echo").available, false);
  assert.equal(JSON.stringify(health).includes("PRIVATE-"), false);
  f.host(Error("Specified native messaging host not found"));
  assert.equal((await f.context.kiWorkspaceHealth()).local.host.state, "unavailable");
});
test("outputs are scoped to task and retain exact bytes across read chunks", async () => {
  const f = fixture(), bytes = Buffer.alloc(300001); for (let i = 0; i < bytes.length; i++) bytes[i] = i % 256;
  f.files.set("C:\\output.bin", bytes);
  await f.context.kiWorkspaceCapture({ family: "local", name: "local_write_file" }, {}, { output: JSON.stringify({ path: "C:\\output.bin", bytesWritten: bytes.length }) }, "task-a");
  const [item] = f.data.ki_task_outputs; assert.equal(item.owner, "task-a"); assert.equal(item.data, undefined);
  const content = await f.context.kiWorkspaceReadOutput(item.id);
  assert.deepEqual(Buffer.from(content.content, "base64"), bytes);
  f.data.ki_native_settings.enabled = false;
  await assert.rejects(f.context.kiWorkspaceReadOutput(item.id), /Enable Local computer/);
});
test("MCP results cannot register arbitrary local paths as native file outputs", async () => {
  const f = fixture();
  await f.context.kiWorkspaceCapture({ family: "mcp", name: "local_write_file" }, {}, { output: JSON.stringify({ path: "C:\\secret" }) }, "task");
  assert.equal(f.data.ki_task_outputs, undefined);
});
test("completed jobs cannot regress, output IDs stay stable and disconnect marks running jobs", async () => {
  const f = fixture(), job = { jobId: "job", owner: "task", state: "completed", outputs: [{ path: "C:\\file.txt", size: 4 }] };
  await f.context.kiWorkspaceJob(job); const id = f.data.ki_task_outputs[0].id;
  await f.context.kiWorkspaceJob({ ...job, state: "running", outputs: [] });
  assert.equal(f.data.ki_command_jobs[0].state, "completed");
  await f.context.kiWorkspaceJob(job); assert.equal(f.data.ki_task_outputs[0].id, id);
  await f.context.kiWorkspaceJob({ jobId: "active", owner: "task", state: "running" });
  await f.context.kiWorkspaceHostLost();
  assert.equal(f.data.ki_command_jobs.find(job => job.jobId === "active").state, "interrupted");
});
test("one transition produces one notice in the owning chat even for concurrent duplicate updates", async () => {
  const f = fixture(), notices = [], owner = {};
  f.context.UI = new Map([["reading",owner]]);
  f.context.Q = (chat,notice) => notices.push({chat,notice});
  for (const state of ["completed","failed","cancelled","timed_out"]) {
    const job = {jobId:state,owner:"reading",state};
    await Promise.all([f.context.kiWorkspaceJob(job),f.context.kiWorkspaceJob(job)]);
    await f.context.kiWorkspaceJob({...job,state:"cancelling"});
    assert.equal(notices.length,1);
    const {chat,notice} = notices.pop();
    assert.equal(chat,owner);
    assert.equal(notice.level,["failed","timed_out"].includes(state)?"error":"info");
    assert.equal(notice.text,"Background command "+state.replaceAll("_"," ")+".");
  }
});
test("persisted job records keep metadata and bounded previews without output chunks", async()=>{
  const f = fixture(), store = f.context.chrome.storage.local;
  for (let i=0;i<65;i++) {
    await kiJobRecords.record(store,{jobId:String(i),owner:"reading",state:"running",
      command:"x".repeat(200),chunks:["private output"],cursor:i});
  }
  assert.equal(f.data.ki_command_jobs.length,64);
  assert.equal(f.data.ki_command_jobs[0].jobId,"1");
  assert.deepEqual(f.data.ki_command_jobs.at(-1),{jobId:"64",owner:"reading",state:"running",
    command:"x".repeat(180),cursor:64});
});
test("host snapshots spare recent and present jobs, explicit disconnect interrupts all active jobs", async()=>{
  const f = fixture(), store = f.context.chrome.storage.local;
  f.data.ki_command_jobs=[
    {jobId:"done",state:"completed",startedAt:50},
    {jobId:"missing",state:"cancelling",startedAt:4999},
    {jobId:"started",state:"running",startedAt:5000},
    {jobId:"present",state:"running",startedAt:40},
  ];
  const after = await kiJobRecords.reconcile(store,[{jobId:"present"}],7000);
  assert.deepEqual(after.map(job=>job.state),["completed","interrupted","running","running"]);
  assert.equal(after[1].error,"Native host disconnected or restarted.");
  await f.context.kiWorkspaceHostLost();
  assert.deepEqual(f.data.ki_command_jobs.map(job=>job.state),["completed","interrupted","interrupted","interrupted"]);
  assert.equal(f.data.ki_command_jobs[2].error,"Native host disconnected.");
  assert.equal(f.data.ki_command_jobs[1].error,"Native host disconnected or restarted.");
});
test("workspace UI APIs reject web-page and content-script senders", async () => {
  const f = fixture();
  const result = await f.request({ op: "output_read", id: "anything" }, { id: "test", url: "https://example.com" });
  assert.equal(result.ok, false);
});
