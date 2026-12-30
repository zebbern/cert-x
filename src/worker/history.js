const chatHistory = createHistory({
  removeWriting: kiClearWriting,
  async retentionState() {
    const [context, pending, writing] = await Promise.all([
      kiContextLoad(),
      kiPendingHistory(),
      kiDocumentIndex(),
    ]);
    return { chats: context.chats, pending, writing };
  },
});
