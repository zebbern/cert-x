const {test} = require("node:test");
const assert = require("node:assert/strict");
const {createChatTabs} = require("../../../background/chat/tabs.mjs");

function fixture() {
  const groups = new Map();
  const tabs = new Map([[1,{id:1,groupId:-1}],[2,{id:2,groupId:-1}]]);
  function area() {
    const state = {};
    return {
      async get(key) { return {[key]:structuredClone(state[key])}; },
      async set(values) { Object.assign(state,structuredClone(values)); },
    };
  }
  const browser = {
    storage:{local:area(),session:area()},
    tabs:{
      async get(id) { return tabs.get(id); },
      async group({tabIds,groupId=10}) {
        if (!groups.has(groupId)) groups.set(groupId,{id:groupId});
        tabs.get(tabIds).groupId=groupId;
        return groupId;
      },
      async query({groupId}) { return [...tabs.values()].filter(tab=>tab.groupId===groupId); },
    },
    tabGroups:{
      TAB_GROUP_ID_NONE:-1,
      async get(id) {
        if (!groups.has(id)) throw Error("Group closed");
        return groups.get(id);
      },
      async update(id,patch) { Object.assign(groups.get(id),patch); },
      async query({title}) { return [...groups.values()].filter(group=>group.title===title); },
    },
  };
  return {browser,tabs,groups,open:()=>createChatTabs(browser)};
}

test("a panel and a restarted worker agree about renamed groups, replacement tabs and independent chats",async()=>{
  const {open,browser,groups}=fixture();
  const panel=open(),worker=open();
  await Promise.all([panel.bindTab(1,"chat-first"),worker.bindTab(2,"chat-other")]);
  assert.deepEqual(await worker.findChatForTab(1),{sessionName:"chat-first"});
  await panel.ensureTabGroup(1,"chat-first");
  assert.equal(await worker.updateGroupTitle("chat-first","Book club"),true);
  const restarted=open();
  assert.equal(groups.get(10).title,"Book club");
  assert.deepEqual(await restarted.findChatForTab(1),{sessionName:"chat-first",groupId:10});
  assert.equal(await panel.tabChat(1),null);
  await restarted.replaceSessionTab(2,3);
  assert.equal(await panel.tabChat(2),null);
  assert.deepEqual(await panel.boundTabs("chat-other"),[3]);
  assert.deepEqual(await panel.activeSessionIds(),new Set(["chat-first","chat-other"]));
  await restarted.clearChatTabs("chat-other");
  assert.deepEqual(await panel.activeSessionIds(),new Set(["chat-first"]));
  assert.deepEqual((await browser.storage.session.get("sidepanel_tab_bindings")).sidepanel_tab_bindings,{});
  groups.delete(10);
  assert.deepEqual(await restarted.removeClosedTabGroupBindings(),[10]);
  assert.deepEqual(await panel.activeSessionIds(),new Set());
});

test("legacy group titles survive a rename, while an unsaved group never erases a tab's fallback",async t=>{
  const {browser,tabs,groups,open}=fixture();
  const panel=open();
  await panel.bindTab(1,"chat-fallback");
  groups.set(7,{id:7,title:"agent:chat-old"});
  tabs.get(1).groupId=7;
  const save=browser.storage.local.set;
  const warning=t.mock.method(console,"warn",()=>{});
  browser.storage.local.set=async()=>{throw Error("temporary write failure");};
  assert.deepEqual(await panel.findChatForTab(1),{sessionName:"chat-old",groupId:7});
  assert.equal(await panel.tabChat(1),"chat-fallback");
  assert.equal(warning.mock.callCount(),1);
  browser.storage.local.set=save;
  await panel.findChatForTab(1);
  assert.equal(await panel.tabChat(1),null);
  groups.get(7).title="New name";
  assert.deepEqual(await open().findChatForTab(1),{sessionName:"chat-old",groupId:7});
});

test("startup keeps the newest chat binding if a group ID is reused while checking old groups",async()=>{
  const {browser,open}=fixture();
  const key="sidepanel_task_group_bindings";
  const old={sessionName:"chat-old",updatedAt:1}, current={sessionName:"chat-current",updatedAt:2};
  await browser.storage.local.set({[key]:{5:old,8:current,9:old,missing:old,12:{sessionName:"invalid"}}});
  const bindings=open();
  assert.equal(await bindings.groupForChat("chat-old"),5);
  browser.tabGroups.get=async id=>{
    if(id===5) {
      await browser.storage.local.set({[key]:{5:current,8:current,9:old}});
      throw Error("stale group");
    }
    if(id===9) throw Error("closed");
    return {id};
  };
  assert.deepEqual(await bindings.removeClosedTabGroupBindings(),[9]);
  assert.equal(await bindings.groupChat(5),"chat-current");
  assert.equal(await bindings.groupChat(8),"chat-current");
  assert.deepEqual(await bindings.activeSessionIds(),new Set(["chat-current"]));
});

test("history cleanup can distinguish missing bindings from a failed storage read",async()=>{
  const {browser,open}=fixture();
  const panel=open();
  assert.deepEqual(await panel.activeSessionIds(),new Set());
  browser.storage.session.get=async()=>{throw Error("temporary read failure");};
  await assert.rejects(panel.activeSessionIds(),/temporary read failure/);
});
