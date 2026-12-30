let transcriptWriter = null;
const currentBrowserSession = browserSession(chrome.storage.session);
function initializeChatStore({ onDegraded }) {
  if (typeof indexedDB === "undefined") return;
  transcriptWriter = createJournal({
    append: transcripts.append,
    async onDegraded(chatId) {
      onDegraded(chatId);
      await chatHistory.markDegraded(chatId);
    },
  });
}
function beginTranscript(chatId, extensionVersion) {
  transcriptWriter?.enqueue(chatId, async () => {
    const session = await currentBrowserSession();
    const { existed } = await transcripts.begin(chatId, session);
    if (!existed) {
      return {
        type: "metadata",
        protocol_version: "1.5",
        generator: "cert-x",
        chatId,
        extensionVersion,
        browserSession: session,
        time: Date.now(),
      };
    }
  });
}
function attachmentMetadata(file) {
  const metadata = {
    id: file.id,
    kind: file.kind,
    size: (file.imageUrl ?? file.text ?? "").length,
  };
  for (const key of ["fileName", "mimeType", "source", "fileSize", "nativePdf", "media"]) {
    if (file[key] != null) metadata[key] = file[key];
  }
  return metadata;
}
function storeOriginalAttachment(chatId, fileId, file) {
  transcriptWriter?.enqueue(chatId, async () => {
    try {
      await transcripts.storeAttachment(chatId, DN(fileId), ON(file));
    } catch (error) {
      console.warn("[history] original attachment unavailable", chatId, fileId, error);
    }
  });
}
function dropOriginalAttachment(chatId, fileId) {
  transcriptWriter?.enqueue(chatId, async () => {
    await transcripts.discardAttachments(chatId, [DN(fileId)]);
  });
}
function recordPrompt({ chatId, turnId, text, attachments, mentionedTabs, origin, reuse, itemId }) {
  transcriptWriter?.enqueue(chatId, async () => {
    for (const file of attachments ?? []) {
      const data = file.imageUrl ?? file.text;
      if (data === undefined) continue;
      await transcripts.storeAttachment(chatId, file.id, data);
      if (file.kind === "selection" && file.context !== undefined) {
        await transcripts.storeAttachment(chatId, eI(file.id), file.context);
      }
    }
    return {
      type: "turn.prompt",
      turnId,
      text,
      origin,
      time: Date.now(),
      ...(mentionedTabs?.length
        ? {
            mentionedTabs,
          }
        : {}),
      ...(attachments?.length
        ? {
            attachments: attachments.map(attachmentMetadata),
          }
        : {}),
      ...(reuse
        ? {
            reuse: true,
          }
        : {}),
      ...(itemId === undefined
        ? {}
        : {
            itemId,
          }),
    };
  });
  transcriptWriter?.enqueue(chatId, async () => {
    if (reuse) {
      await chatHistory.touch(chatId, Date.now());
    } else {
      const preview = text.trim()
        ? text
        : (attachments?.find((file) => file.kind === "selection")?.text ?? "");
      await chatHistory.recordPrompt(chatId, preview, await historyOwner(), Date.now());
    }
  });
}

// Preserve three recent screenshots for replay. Older entries keep a
// reference with a text fallback instead of retaining every large image.
var recentMediaLimit = 3;
var mediaByChat = new Map();
async function prepareLoopEvent(chatId, event) {
  if (event.type !== "tool.result") return event;
  const n = event.result.output;
  if (!Array.isArray(n) || n.filter((e) => e.type === "image_url").length === 0) return event;
  const r = mediaByChat.get(chatId) ?? [];
  const i = [];
  for (let t of n) {
    const n = t;
    if (n.type !== "image_url" || typeof n.imageUrl?.url != "string") {
      i.push(t);
      continue;
    }
    const a = `shot-${crypto.randomUUID()}`;
    await transcripts.storeAttachment(chatId, a, n.imageUrl.url);
    r.push(a);
    i.push({
      type: "image_ref",
      blobId: a,
      media:n.media,
    });
  }
  const a = r.splice(0, Math.max(0, r.length - recentMediaLimit));
  if (a.length > 0) {
    await transcripts.discardAttachments(chatId, a);
  }
  mediaByChat.set(chatId, r);
  return {
    ...event,
    result: {
      ...event.result,
      output: i,
    },
  };
}
function recordAdditionalUsage(chatId, category, usage) {
  if (UI.get(chatId)?.discarded !== false) return;
  recordLoopEvent(chatId,{type:"provider.usage", category, usage:usage ?? {}});
}

function recordLoopEvent(chatId, event) {
  if (!isTranscriptEvent(event)) return;
  const run = UI.get(chatId);
  if (run) {
    const spend = addChatSpend(run.spend, event);
    if (spend !== run.spend) {
      run.spend = spend;
      broadcastToChat(run,{kind:"context",context:contextSnapshot(run)});
    }
  }
  transcriptWriter?.enqueue(chatId, async () => ({
    type: "context.append_loop_event",
    event: await prepareLoopEvent(chatId, event),
    time: Date.now(),
  }));
}
function recordCompaction(chatId, result, instruction, itemId) {
  transcriptWriter?.enqueue(chatId, () => ({
    type: "context.apply_compaction",
    result,
    time: Date.now(),
    ...(instruction === undefined
      ? {}
      : {
          instruction,
        }),
    ...(itemId === undefined
      ? {}
      : {
          itemId,
        }),
  }));
}
function recordContextMessage(chatId, message) {
  transcriptWriter?.enqueue(chatId, () => ({
    type: "context.append_message",
    message,
    time: Date.now(),
  }));
}
function recordUndo(chatId, count) {
  transcriptWriter?.enqueue(chatId, () => ({
    type: "context.undo",
    count,
    time: Date.now(),
  }));
}
function recordTurnEnd({ chatId, turnId, reason, durationMs, failure, partial }) {
  transcriptWriter?.enqueue(chatId, () => ({
    type: "turn.ended",
    turnId,
    reason,
    ...(partial && {partial:true}),
    durationMs,
    time: Date.now(),
    ...(failure === undefined
      ? {}
      : {
          failure,
        }),
  }));
  transcriptWriter?.enqueue(chatId, async () => {
    await chatHistory.touch(chatId, Date.now());
  });
}
async function AI(chatId) {
  await flushTranscript(chatId);
  return transcripts.read(chatId);
}
function hasTranscript(chatId) {
  return !!transcriptWriter && !transcriptWriter.isDegraded(chatId);
}
async function flushTranscript(chatId) {
  await transcriptWriter?.flush(chatId);
}
async function readChatMessages(chatId) {
  if (!hasTranscript(chatId)) return null;
  try {
    await flushTranscript(chatId);
    const n = await transcripts.read(chatId);
    if (metadataOnly(n)) return null;
    const { accumulator: r, ignored: i } = await replayTranscript(n, {
      resolveAttachment: async (t) =>
        (await transcripts.readAttachment(chatId, t)) ?? (await mO(chatId, t)) ?? undefined,
    });
    if (i.length > 0) {
      console.warn("[chat-store] replay ignored unknown record types", chatId, i);
    }
    // The next turn needs original user boundaries and attachment ownership.
    // Project into the provider's message format only after resolving media.
    return r.history;
  } catch (t) {
    console.warn("[chat-store] rebuild failed", chatId, t);
    return null;
  }
}
function metadataOnly(records) {
  return records.every((e) => e.type === "metadata");
}
async function restoreChat(chatId) {
  if (!hasTranscript(chatId)) return null;
  try {
    await flushTranscript(chatId);
    if (!(await chatHistory.canResume(chatId))) return null;
  } catch {
    return null;
  }
  const n = await transcripts.read(chatId);
  if (metadataOnly(n)) return null;
  const r = async (t) =>
    (await transcripts.readAttachment(chatId, t)) ?? (await mO(chatId, t)) ?? undefined;
  const [i, a] = await Promise.all([
    rI(n, {
      resolveAttachment: r,
    }),
    replayTranscript(n, {
      resolveAttachment: r,
    }),
  ]);
  const o = [...i.items];
  for (let e of [...iI(n)].reverse()) {
    const t = i.marks[e.afterRecord - 1] ?? o.length;
    o.splice(t, 0, {
      kind: "notice",
      id: e.id,
      level: e.level,
      text: e.text,
      ...(e.action === undefined
        ? {}
        : {
            action: e.action,
          }),
      ...(e.variant === undefined
        ? {}
        : {
            variant: e.variant,
          }),
    });
  }
  if (a.ignored.length > 0) {
    console.warn("[chat-store] replay ignored unknown record types", chatId, a.ignored);
  }
  let spend;
  for (const row of n) {
    if (row.type === "context.append_loop_event") spend = addChatSpend(spend, row.event);
  }
  return {
    timeline: o,
    spend,
    receipt:a.accumulator.currentReceipt,
    messages: a.accumulator.messages,
  };
}
