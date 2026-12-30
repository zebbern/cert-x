import {chatRecords} from "./store.mjs";
import {titleFromMessage} from "./title.mjs";

// Keep the ten most recent ordinary chats. The product's existing history
// limit only applies to unpinned chats, never to workspaces, backups, chats
// with saved edits, or items that can still be restored from the trash.
const ordinaryHistorySize = 10;

function ordinaryChat(row, {userId, chats, pending, writing}) {
  const {chatId} = row;
  const context = chats[chatId];
  return (row.userId ?? "") === userId && !row.archived &&
    !context?.workspaceId && !context?.kept &&
    !writing.has(chatId) && !Object.hasOwn(pending,chatId);
}

export function retentionCandidates(rows, policy) {
  const {active} = policy;
  const ordinary = rows.filter(row => row.lastActiveAt !== undefined && ordinaryChat(row, policy));
  const excess = ordinary.length - ordinaryHistorySize;
  if (excess <= 0) return [];
  return ordinary
    .filter(chat => !active.has(chat.chatId))
    .sort((a,b) => a.lastActiveAt - b.lastActiveAt)
    .slice(0,excess)
    .map(chat => chat.chatId);
}
function usable(row) {
  return row && row.degradedAt === undefined && !row.frozen;
}

export function createHistory({removeWriting, retentionState}) {
  async function remove(chatId) {
    await chatRecords.remove(chatId);
    await removeWriting(chatId);
  }

  async function prune(userId, active, recover = false) {
    const policy = {...await retentionState(), userId, active};
    const remaining = [];
    const interrupted = [];
    for (const row of await chatRecords.list()) {
      if (recover && ordinaryChat(row, policy) && !active.has(row.chatId) &&
          (row.lastActiveAt === undefined || !usable(row))) {
        interrupted.push(row.chatId);
      } else {
        remaining.push(row);
      }
    }
    const ids = [...interrupted, ...retentionCandidates(remaining, policy)];
    for (const id of ids) await remove(id);
    return ids;
  }

  return {
    remove,
    prune,
    importCopies:chatRecords.importCopies,
    metadata:chatRecords.get,
    async canResume(id) { return !!usable(await chatRecords.get(id)); },
    async markDegraded(id) {
      await chatRecords.change(id, row => ({degradedAt:row.degradedAt ?? Date.now()}));
    },
    async list(userId, active) {
      const rows = await chatRecords.list();
      return rows.filter(row => row.lastActiveAt !== undefined && (row.userId ?? "") === userId &&
        (active.has(row.chatId) || usable(row)))
        .sort((a,b)=>b.lastActiveAt-a.lastActiveAt)
        .map(row => ({
          chatId:row.chatId,title:row.title ?? row.preview ?? "",preview:row.preview ?? "",
          lastActiveAt:row.lastActiveAt,
          ...(row.archived ? {archived:true,archiveSource:row.archiveSource,documentCount:row.documentCount} : {})
        }));
    },
    async recordPrompt(chatId, prompt, userId, time) {
      const text = prompt.replaceAll("\uFFFC","").replace(/\s+/g," ").trim();
      // Match the existing history row and manual rename widths.
      const preview = text.length > 80 ? text.slice(0,79)+"…" : text;
      const title = titleFromMessage(text) ?? preview;
      await chatRecords.change(chatId, row => ({
        lastActiveAt:time,
        ...(row.userId === undefined ? {userId} : {}),
        ...(row.title === undefined && title ? {title} : {}),
        ...(row.preview === undefined && preview ? {preview} : {})
      }));
    },
    async touch(id,time) {
      await chatRecords.change(id,row => row.lastActiveAt === undefined ? {} : {lastActiveAt:time});
    },
    async rename(id,value) {
      const title = value.replace(/\s+/g," ").trim().slice(0,40).trim();
      if (!title) return null;
      return (await chatRecords.change(id,()=>({title})))?.title ?? null;
    },
    async archive(id,userId,active) {
      const row = await chatRecords.get(id);
      if (!row || (row.userId ?? "") !== userId) return;
      if (row.lastActiveAt === undefined || !usable(row)) {
        const policy = {...await retentionState(), userId};
        if (!active.has(id) && ordinaryChat(row, policy)) await remove(id);
        return;
      }
      await prune(userId,active);
    },
    recover: (userId,active) => prune(userId,active,true),
  };
}
