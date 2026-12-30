import { kiDocumentIndex, kiLocalWriting } from "./store.mjs";
import { kiBackupFormat, kiDisplayChoices, kiBackupDisplay, kiPlanBackup, kiTextBackup } from "./backup.mjs";

// A single instance per worker keeps import and export serialized. Search
// reads the same records without waiting behind a pending restore.
export function createChatArchive(host) {
  async function kiHistoryWithWriting() {
    const [entries, saved] = await Promise.all([host.list(await host.userId(), await host.active()), kiDocumentIndex(host.local)]);
    return entries.map(entry => ({ ...entry, documentCount: saved.get(entry.chatId)?.length || entry.documentCount || 0 }));
  }

  async function kiReadBackup(entry, context, index, include = false) {
    const records = await host.read(entry.chatId);
    if (entry.archived) {
      const saved = records.find(item => item.type === kiBackupFormat);
      return kiTextBackup({ ...saved?.chat, title: entry.title, documents: include ? saved?.chat?.documents : undefined });
    }
    // The existing timeline reader accounts for undone turns. Do not resolve
    // file data or include internal records, connection settings or tool output.
    const { items } = await host.replay(records);
    const chat = context.chats[entry.chatId];
    const messages = items.filter(item => item.kind === "user" || item.kind === "assistant")
      .map(item => ({ role: item.kind, text: (item.text || "").replaceAll("\uFFFC", "") }));
    return kiTextBackup({ id: entry.chatId, title: entry.title, date: entry.lastActiveAt,
      kept: !!(chat?.workspaceId || chat?.kept || index.has(entry.chatId)), messages,
      documents: include ? await kiLocalWriting(entry, items, index.get(entry.chatId), host.local) : undefined });
  }

  // Use the same replay as chat history so undone turns never reappear. Backups
  // have no message IDs, but their immutable message order gives stable anchors.
  async function kiHistoryTimeline(entry, signal) {
    const records = await host.read(entry.chatId);
    signal?.throwIfAborted();
    if (!entry.archived) return (await host.replay(records)).items;
    const chat = kiTextBackup(records.find(row => row.type === kiBackupFormat)?.chat);
    return chat.messages.map(({role, text}, index) => ({ kind: role, id: "archive-" + index, text }));
  }

  function kiHistoryHits(entry, items, query) {
    const hits = [];
    const messages = items.filter(item => item.kind === "user" || item.kind === "assistant");
    for (const [messageIndex, item] of messages.entries()) {
      const text = (item.text || "").replaceAll("\uFFFC", "");
      const at = text.toLowerCase().indexOf(query);
      if (at < 0) continue;
      // Return a few lines of context for the narrow panel, not the transcript.
      const start = Math.max(0, at - 45), end = at + query.length + 65;
      hits.push({ messageId: item.id, messageIndex, role: item.kind,
        snippet: (start ? "…" : "") + text.slice(start, end).replace(/\s+/g, " ") + (end < text.length ? "…" : "") });
    }
    if (!hits.length && !entry.title.toLowerCase().includes(query)) return null;
    return { chatId: entry.chatId, hits };
  }

  function kiChatPanelSender(sender) {
    return sender?.id === host.runtime.id && sender.url?.split("?")[0] === host.runtime.getURL("pages/sidepanel.html");
  }

  // Read in recency order, outside the backup write queue. Closing the search
  // cancels further reads and even skips replay of a still-pending record.
  async function kiSearchHistory(input, signal, emit) {
    const query = input.trim().toLowerCase();
    if (!query) return;
    const [userId, active, pending] = await Promise.all([host.userId(), host.active(), host.pending()]);
    signal.throwIfAborted();
    for (const entry of await host.list(userId, active)) {
      signal.throwIfAborted();
      if (Object.hasOwn(pending,entry.chatId)) continue;
      const items = await kiHistoryTimeline(entry, signal);
      signal.throwIfAborted();
      const match = kiHistoryHits(entry, items, query);
      if (match) emit(match);
    }
  }

  function kiHistorySearchPort(port) {
    if (port.name !== "ki-history-search") return;
    if (!kiChatPanelSender(port.sender)) { port.disconnect(); return; }
    const search = new AbortController();
    port.onDisconnect.addListener(() => search.abort());
    port.onMessage.addListener(async function start({query}) {
      port.onMessage.removeListener(start);
      function send(row) {
        if (search.signal.aborted) return;
        try { port.postMessage(row); } catch { search.abort(); }
      }
      try {
        await kiSearchHistory(query, search.signal, send);
        send({done:true});
      } catch { send({error:true}); }
    });
  }

  async function kiBackupRequest(request) {
    const [userId, context, pending, saved] = await Promise.all([host.userId(), host.context(), host.pending(), kiDocumentIndex(host.local)]);
    const list = (await host.list(userId, await host.active())).filter(item => !Object.hasOwn(pending, item.chatId));
    if (request.op === "timeline") {
      const entry = list.find(item => item.chatId === request.id);
      if (!entry) throw Error("missing");
      return { items: await kiHistoryTimeline(entry) };
    }
    if (request.op === "documents") {
      const documents = [];
      for (const entry of list) {
        if (!entry.documentCount && !saved.has(entry.chatId)) continue;
        const local = entry.archived ? (await kiReadBackup(entry, context, saved, true)).documents || [] :
          await kiLocalWriting(entry, (await host.replay(await host.read(entry.chatId))).items, saved.get(entry.chatId), host.local);
        for (const record of local) documents.push({ ...record, entry });
      }
      return { documents: documents.sort((a,b) => b.updatedAt - a.updatedAt) };
    }
    if (request.op === "export") {
      const selected = new Set(request.ids);
      const entries = list.filter(item => selected.has(item.chatId));
      if (!entries.length || selected.size !== entries.length) throw Error("missing");
      const chats = [];
      for (const entry of entries) chats.push(await kiReadBackup(entry, context, saved, request.documents === true));
      const data = { format: kiBackupFormat, version: 1, chats };
      if (request.display) data.display = kiBackupDisplay(await host.local.get(Object.keys(kiDisplayChoices)));
      return { data };
    }
    if (request.op === "read") {
      const entry = list.find(item => item.chatId === request.id && item.archived);
      if (!entry) throw Error("missing");
      return { chat: await kiReadBackup(entry, context, saved, true) };
    }
    const data = request.data;
    if (!["preview", "restore"].includes(request.op) || data?.format !== kiBackupFormat || data.version !== 1 ||
        !Array.isArray(data.chats) || !data.chats.length) throw Error("invalid");
    const chats = data.chats.map(kiTextBackup), ids = new Set(chats.map(chat => chat.id));
    const documentCount = chats.reduce((count,chat) => count + (chat.documents?.length || 0), 0);
    const known = [];
    for (const entry of list) {
      if (ids.has(entry.archiveSource || entry.chatId)) known.push(await kiReadBackup(entry, context, saved, documentCount > 0));
    }
    const display = kiBackupDisplay(data.display);
    const { insert, ...counts } = kiPlanBackup(chats, known, request.copies);
    if (request.op === "preview") return { ...counts, documentCount, display: Object.keys(display).length > 0 };
    await host.insert(insert, userId);
    let displayError = false;
    if (request.display && Object.keys(display).length) {
      try { await host.local.set(display); } catch { displayError = true; }
    }
    return { ...counts, restored: insert.length, displayError };
  }

  let kiBackupQueue = Promise.resolve();
  function kiRunBackup(request) {
    const job = kiBackupQueue.then(() => kiBackupRequest(request));
    kiBackupQueue = job.catch(() => {});
    return job;
  }

  return {
    kiHistoryWithWriting, kiChatPanelSender, kiHistorySearchPort, kiRunBackup,
    kiHistoryTimeline, kiHistoryHits, kiSearchHistory,
  };
}
