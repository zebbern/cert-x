let streamIdleTimeoutMs;
async function connectChatModel(selection, systemPrompt) {
  const connection = (await readConnections()).find((item) => item.id === selection.connectionId);
  // A provider can be edited while discovery is still waiting. Its ID
  // survives the edit, but a pending message belongs to the old endpoint.
  if (!connection || connection.catalogRevision !== selection.catalogRevision ||
      presetById(connection.presetId).route !== selection.route) {
    throw new TurnSetupError("The selected model connection changed or was removed.");
  }
  return createModel({
    route: selection.route,
    baseUrl: connectionHost(connection),
    apiKey: connection.apiKey || "local",
    model: selection.modelId,
    systemPrompt,
    thinkingLevel: selection.thinkingLevel,
    maxContextTokens: selection.maxContextTokens,
    omitOutputCap: selection.route === "chat-completions",
    configure: kiProviderToolOptions,
    canRetry: kiRetryable,
    streamIdleTimeoutMs,
  });
}

async function prepareChat(selection, chatId, profile = "agent", translateFormat) {
  const textOnly = profile === "scheduled-writing" || isTextOnlyProfile(profile);
  const skills = createSkillRegistry(textOnly ? [] : await readSavedSkills());
  let systemPrompt;
  if (profile === "scheduled-writing") {
    systemPrompt = "Write the requested standalone text. You have no access to pages, files or tools.";
  } else if (profile === "quick-translate") {
    systemPrompt = await translationInstructions(translateFormat);
  } else if (profile === "quick-explain") {
    systemPrompt = await explanationInstructions();
  } else {
    systemPrompt =
      chatInstructions(skills.getModelSkillListing()) +
      kiPresentationPrompt(chatId) +
      kiContextPrompt(chatId);
    await kiBrowseLoad();
    if (kiBrowseReady()) systemPrompt += KI_BROWSE_PROMPT;
  }
  const model = await connectChatModel(selection, systemPrompt);
  return {...model, skills};
}

async function runChat(request) {
  const { llm, provider, skills } = await prepareChat(
    request.selection,
    request.conversationId,
    request.profile,
    request.quickTranslateFormat
  );
  return runConversation({
    initialMessages: request.messages,
    conversationId: request.conversationId,
    turnProfile: request.profile,
    llm,
    signal: request.signal,
    onEvent: request.onEvent,
    skills,
    chatProvider: provider,
    onCompaction: request.onCompaction,
    includeBrowserContext: !isTextOnlyProfile(request.profile),
    onContextMessage: request.onContextMessage,
    onChildEvent: request.onChildEvent,
  });
}
async function compactCurrentChat(request) {
  const { llm: t, provider: n, skills: i } = await prepareChat(request.selection, request.conversationId);
  return compactChat({
    canRetry: kiRetryable,
    messages: request.messages,
    provider: n,
    model: t.modelName,
    systemPrompt: t.systemPrompt,
    capability: t.capability,
    loopTools:
      (await kiMcpRefresh(request.conversationId),
      await kiPtkLoad(),
      await kiDastLoad(),
      await kiAuthzLoad(),
      await kiBrowseLoad(),
      BP(request.conversationId, t, i)),
    instruction: request.instruction,
    signal: request.signal,
  });
}
