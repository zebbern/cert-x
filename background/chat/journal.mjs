// Chrome clears storage.session on browser exit, but keeps it while a
// service worker sleeps. Reuse the old key so reopening a chat can tell
// the difference between those events.
export function browserSession(storage) {
  const key = "wb-browser-session";
  let pending;
  async function read() {
    const previous = (await storage.get(key))[key];
    if (typeof previous === "string" && previous) return previous;
    const id = crypto.randomUUID();
    await storage.set({[key]: id});
    return id;
  }
  return () => pending ??= read().catch(error => {
    pending = undefined;
    throw error;
  });
}

// Serialize all work for one chat, including converting files into stored
// attachments. Other chats can save while a slow attachment is still pending.
export function createJournal({append, onDegraded}) {
  const writes = new Map();
  const degraded = new Set();

  function flush(chatId) {
    return writes.get(chatId) ?? Promise.resolve();
  }

  function enqueue(chatId, prepare) {
    const next = flush(chatId).then(async () => {
      if (degraded.has(chatId)) return;
      const row = await prepare();
      if (row != null) await append(chatId, row);
    }).catch(async error => {
      degraded.add(chatId);
      try {
        await onDegraded?.(chatId, error);
      } catch (reportError) {
        console.warn("[history] storage failure notification failed", reportError);
      }
    }).finally(() => {
      if (writes.get(chatId) === next) writes.delete(chatId);
    });
    writes.set(chatId, next);
  }

  return {enqueue, flush, isDegraded: chatId => degraded.has(chatId)};
}
