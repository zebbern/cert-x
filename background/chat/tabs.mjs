import {sameValue,updateStorage} from "../../providers/storage.mjs";

const groupPrefix = "agent:";
const colors = ["green","yellow","cyan","orange","pink","grey"];

export function createChatId() {
  return "chat-" + crypto.randomUUID();
}

function isChat(id) {
  return typeof id === "string" && id.startsWith("chat-");
}

export function chatFromGroupTitle(title) {
  const id = title?.startsWith(groupPrefix) && title.slice(groupPrefix.length);
  return isChat(id) ? id : null;
}

// A tab anchor lasts for the browser session. Group assignments must also
// survive browser restarts and user renames, so they live in local storage.
function bindings(storage,area,key,onError) {
  function decode(rows) {
    const result = {};
    if (!rows || typeof rows !== "object" || Array.isArray(rows)) return result;
    for (const [id,row] of Object.entries(rows)) {
      if (!/^\d+$/.test(id) || !isChat(row?.sessionName)) continue;
      result[id] = {
        sessionName:row.sessionName,
        updatedAt:typeof row.updatedAt === "number" ? row.updatedAt : 0,
        ...(area === "local" && typeof row.title === "string" && {title:row.title}),
      };
    }
    return result;
  }
  async function read() {
    return decode((await storage[area].get(key))[key]);
  }
  async function lookup() {
    try { return await read(); }
    catch (error) {
      console.warn("[storage] Could not read",key,error);
      return {};
    }
  }
  async function change(merge) {
    try {
      return await updateStorage(area,key,{merge:rows=>merge(decode(rows))},storage);
    } catch (error) {
      console.warn("[storage] Could not save",key,error);
      onError?.(error);
    }
  }
  async function save(id,sessionName,title) {
    if (!isChat(sessionName)) return true;
    return !!await change(rows=>{
      const groupTitle = title ?? rows[id]?.title;
      rows[id] = {sessionName,updatedAt:Date.now(),...(groupTitle !== undefined && {title:groupTitle})};
      return rows;
    });
  }
  async function remove(id) {
    await change(rows=>{
      if (!rows[id]) return;
      delete rows[id];
      return rows;
    });
  }
  async function forChat(id) {
    return Object.entries(await lookup()).filter(([,row])=>row.sessionName===id)
      .sort(([,a],[,b])=>b.updatedAt-a.updatedAt).map(([key])=>Number(key));
  }
  return {read,change,save,remove,forChat,chat:async id=>(await lookup())[id]?.sessionName ?? null};
}

export function createChatTabs({tabs,tabGroups,storage},onQuota) {
  const groups = bindings(storage,"local","sidepanel_task_group_bindings");
  const anchors = bindings(storage,"session","sidepanel_tab_bindings",onQuota);
  const groupIds = new Map(), titles = new Map();
  let nextColor = 0;

  async function activeSessionIds() {
    // A failed read must not look like an empty active set during history cleanup.
    const [saved,temporary] = await Promise.all([groups.read(),anchors.read()]);
    return new Set([...Object.values(saved),...Object.values(temporary)].map(row=>row.sessionName));
  }

  async function readTabSession(tabId) {
    try {
      const {groupId} = await tabs.get(tabId);
      if (groupId == null || groupId === tabGroups.TAB_GROUP_ID_NONE) return null;
      const group = await tabGroups.get(groupId);
      const legacy = chatFromGroupTitle(group.title);
      if (legacy) {
        const bindingPersisted = await groups.save(groupId,legacy,group.title);
        return {groupId,sessionName:legacy,bindingPersisted};
      }
      const sessionName = await groups.chat(groupId);
      return sessionName ? {groupId,sessionName,bindingPersisted:true} : null;
    } catch { return null; }
  }

  async function findChatForTab(tabId) {
    const group = await readTabSession(tabId);
    if (group) {
      if (group.bindingPersisted) await anchors.remove(tabId);
      return {sessionName:group.sessionName,groupId:group.groupId};
    }
    const sessionName = await anchors.chat(tabId);
    return sessionName ? {sessionName} : null;
  }

  async function replaceSessionTab(removed,added) {
    await anchors.change(rows=>{
      if (!rows[removed]) return;
      rows[added] = {...rows[removed],updatedAt:Date.now()};
      delete rows[removed];
      return rows;
    });
  }

  async function clearChatTabs(chatId) {
    await anchors.change(rows=>{
      const matches = Object.keys(rows).filter(id=>rows[id].sessionName===chatId);
      if (!matches.length) return;
      for (const id of matches) delete rows[id];
      return rows;
    });
  }

  async function removeClosedTabGroupBindings() {
    const before = await groups.read();
    const closed = [];
    for (const id of Object.keys(before)) {
      try { await tabGroups.get(Number(id)); }
      catch { closed.push(id); }
    }
    if (!closed.length) return [];
    let removed;
    const saved = await groups.change(rows=>{
      // A panel can bind an ID again while Chrome answers the group lookups.
      removed = closed.filter(id=>sameValue(rows[id],before[id]));
      if (!removed.length) return;
      for (const id of removed) delete rows[id];
      return rows;
    });
    return saved ? removed.map(Number) : [];
  }

  async function forgetGroup(groupId) {
    for (const [chat,id] of groupIds) if (id===groupId) groupIds.delete(chat);
    await groups.remove(groupId);
  }

  async function groupForChat(chatId) {
    return (await groups.forChat(chatId))[0] ?? null;
  }

  async function findGroup(chatId) {
    const cached = groupIds.get(chatId);
    const id = cached ?? await groupForChat(chatId);
    if (id != null) {
      try {
        const group = await tabGroups.get(id);
        if (group.title) titles.set(chatId,group.title);
        groupIds.set(chatId,id);
        return id;
      } catch {
        if (cached == null) await forgetGroup(id);
        else {
          groupIds.delete(chatId);
          return findGroup(chatId);
        }
      }
    }
    const [group] = await tabGroups.query({title:groupPrefix+chatId});
    if (!group) return null;
    groupIds.set(chatId,group.id);
    await groups.save(group.id,chatId,group.title);
    return group.id;
  }

  async function updateGroupTitle(chatId,value) {
    const title = value?.trim();
    if (!title) return false;
    const id = await findGroup(chatId);
    titles.set(chatId,title);
    if (id == null) return false;
    try {
      await tabGroups.update(id,{title});
      await groups.save(id,chatId,title);
      return true;
    } catch { return false; }
  }

  async function ensureTabGroup(tabId,chatId,value) {
    // Chrome can reject a group operation while the user moves a tab.
    // Keep the existing three attempts, rechecking membership each time.
    for (let attempt=0;attempt<3;attempt++) {
      if (attempt) await new Promise(resolve=>setTimeout(resolve,60));
      try {
        const existing = await findGroup(chatId);
        const title = value?.trim() || undefined;
        if (title) titles.set(chatId,title);
        const id = await tabs.group({tabIds:tabId,...(existing != null && {groupId:existing})});
        if (existing == null) {
          const name = titles.get(chatId) ?? groupPrefix+chatId;
          const color = colors[nextColor++ % colors.length];
          await tabGroups.update(id,{title:name,color,collapsed:false});
          groupIds.set(chatId,id);
          await groups.save(id,chatId,name);
        } else {
          if (title) await tabGroups.update(id,{title});
          await groups.save(id,chatId,title);
        }
        if ((await tabs.get(tabId)).groupId===id) return id;
      } catch {}
    }
    console.warn("[tab-group] Unable to group tab",tabId,chatId);
    return null;
  }

  async function groupedTabs(chatId) {
    try {
      const groupId = await findGroup(chatId);
      if (groupId == null) return [];
      return (await tabs.query({groupId})).map(tab=>tab.id).filter(id=>id != null);
    } catch { return []; }
  }

  return {
    activeSessionIds,readTabSession,findChatForTab,replaceSessionTab,clearChatTabs,
    bindTab:anchors.save,removeTabBinding:anchors.remove,tabChat:anchors.chat,boundTabs:anchors.forChat,
    removeClosedTabGroupBindings,groupForChat,groupChat:groups.chat,forgetGroup,
    ensureTabGroup,updateGroupTitle,groupedTabs,
  };
}
