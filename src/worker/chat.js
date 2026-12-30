let streamIdleTimeoutMs;
function createChatModel(options) {
  return createModel({
    ...options,
    configure: kiProviderToolOptions,
    canRetry: kiRetryable,
    streamIdleTimeoutMs,
  });
}
async function prepareChat(selection, chatId, profile = "agent", translateFormat) {
  const connection = (await fu()).find((item) => item.id === selection.connectionId);
  if (!connection) throw new TurnSetupError("connection-not-found");
  if (!connection.apiKey && !presetById(connection.presetId)?.keyOptional)
    throw new TurnSetupError("no-api-key");
  const skills = createSkillRegistry(isTextOnlyProfile(profile) ? [] : await readSavedSkills());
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
  const model = createChatModel({
    route: selection.route,
    baseUrl: Dc(connection, selection.route),
    apiKey: connection.apiKey || "local",
    model: selection.modelId,
    systemPrompt,
    thinkingLevel: selection.thinkingLevel,
    maxContextTokens: selection.maxContextTokens,
    omitOutputCap: selection.route === "chat-completions",
  });
  return {
    ...model,
    skills,
  };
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
    injectors: (context) =>
      isTextOnlyProfile(request.profile)
        ? []
        : [new PageContext(context, () => getBrowserContext(request.conversationId))],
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
      (await kiContextPrepare(request.conversationId),
      await kiMcpRefresh(request.conversationId),
      await kiPtkLoad(),
      await kiDastLoad(),
      await kiAuthzLoad(),
      await kiBrowseLoad(),
      BP(request.conversationId, t, i)),
    instruction: request.instruction,
    signal: request.signal,
  });
}
