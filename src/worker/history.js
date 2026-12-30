const chatHistory = createHistory({
  removeWriting: kiClearWriting,
  titleFor: nk,
  async retentionState() {
    const [context, pending, writing] = await Promise.all([
      kiContextLoad(),
      kiPendingHistory(),
      kiDocumentIndex(),
    ]);
    return { chats: context.chats, pending, writing };
  },
});
