async function XL(chatId) {
  ensureChatStore();
  const t = await groupForChat(chatId);
  await discardLiveChat(chatId, {
    archive: false,
  });
  if (t != null) {
    await forgetGroup(t);
  }
  await flushTranscript(chatId);
  await chatHistory.remove(chatId);
  await chrome.storage.local.remove("ki_kept_draft:" + chatId);
}
async function renameSavedChat(chatId, title) {
  ensureChatStore();
  await flushTranscript(chatId);
  const n = await chatHistory.rename(chatId, title);
  if (n !== null) {
    await updateGroupTitle(chatId, n).catch(() => false);
  }
  return n;
}
async function QL(chatId) {
  return (await chatHistory.metadata(chatId))?.title;
}
async function openSavedChat(chatId) {
  if ((await chatHistory.metadata(chatId))?.archived)
    return {
      status: "missing",
    };
  ensureChatStore();
  if ((await activeHistoryChats()).has(chatId)) {
    let t = await groupForChat(chatId),
      n =
        (t == null
          ? void 0
          : (
              await chrome.tabs.query({
                groupId: t,
              })
            )[0]?.id) ?? (await boundTabs(chatId))[0];
    if (n !== void 0) {
      const e = await chrome.tabs.update(n, {
        active: !0,
      });
      return (
        e?.windowId !== void 0 &&
          (await chrome.windows
            .update(e.windowId, {
              focused: !0,
            })
            .catch(() => void 0)),
        {
          status: `focused`,
        }
      );
    }
  }
  const t = await AI(chatId);
  if (t.length === 0)
    return {
      status: "missing",
    };
  if (!isResumeMarker(t[t.length - 1])) {
    recordContextMessage(chatId, resumeMarker(new Date()));
    await flushTranscript(chatId);
  }
  const n = UI.get(chatId);
  if (n !== undefined && !n.running && n.ports.size === 0) {
    UI.delete(chatId);
  }
  return {
    status: "resumed",
  };
}
