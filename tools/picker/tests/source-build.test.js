const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const root = path.resolve(__dirname,"../../..");
const outputs = require("../outputs.cjs");

test("the installed application and selection toolbar never depend on the retired account gateway",()=>{
  for (const file of [outputs.worker,outputs.panel,outputs.record,outputs.selection,
    "background/models/chat-completions.mjs","background/models/messages.mjs",
    "pages/i18n/en.mjs","pages/i18n/zh-CN.mjs"]) {
    const source = fs.readFileSync(path.join(root,file),"utf8");
    for (const token of ["https://agent-gw.", "AGENTGW_SIGN_IN_START", "AGENTGW_GET_ACCESS_TOKEN", "/membership/pricing",
      "https://api.moonshot.ai/v1","moonshot-ai.kosong","Allegro subscribers","升级会员"]) {
      assert(!source.includes(token),file+" still contains "+token);
    }
  }
});
