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
    connectionId: connection.id,
    catalogRevision: connection.catalogRevision,
    baseUrl: connectionHost(connection),
    apiKey: connection.apiKey || "local",
    model: selection.modelId,
    systemPrompt,
    thinkingLevel: selection.thinkingLevel,
    reasoningFormat: selection.reasoningFormat,
    maxContextTokens: selection.maxContextTokens,
    capabilities: selection.capabilities,
    omitOutputCap: selection.route === "chat-completions",
    configure: kiProviderToolOptions,
    canRetry: kiRetryable,
    streamIdleTimeoutMs,
  });
}

function conversationInstructions(chatId, skills, textOnly) {
  const base = textOnly ? "Answer from the conversation and attachments. This model has no live tools."
    : chatInstructions(skills.getModelSkillListing()) + kiPresentationPrompt(chatId);
  return base + kiContextPrompt(chatId);
}

// A preview only reads local configuration and already-discovered schemas.
// Use a separate key so typing in one panel can't mutate a running turn.
async function estimateChatOverhead(session, textOnly) {
  const [context,saved] = await Promise.all([kiContextResolve(session),textOnly ? [] : readSavedSkills()]);
  const skills = createSkillRegistry(saved);
  const preview = crypto.randomUUID();
  kiContextTurns.set(preview,context);
  try {
    const instructions = conversationInstructions(preview,skills,textOnly);
    return requestOverhead(instructions,textOnly ? [] : BP(preview,null,skills));
  } finally {
    kiContextTurns.delete(preview);
  }
}

async function prepareChat(selection, chatId, profile = "agent", translateFormat, signal) {
  signal?.throwIfAborted();
  const textOnly = profile === "scheduled-writing" || isTextOnlyProfile(profile) || selection.capabilities?.tools === false;
  const skills = createSkillRegistry(textOnly ? [] : await untilAborted(readSavedSkills(),signal));
  let systemPrompt;
  if (profile === "scheduled-writing") {
    systemPrompt = "Write the requested standalone text. You have no access to pages, files or tools.";
  } else if (profile === "quick-translate") {
    systemPrompt = await untilAborted(translationInstructions(translateFormat),signal);
  } else if (profile === "quick-explain") {
    systemPrompt = await untilAborted(explanationInstructions(),signal);
  } else {
    systemPrompt = conversationInstructions(chatId,skills,textOnly);
  }
  const model = await untilAborted(connectChatModel(selection, systemPrompt),signal);
  return {...model, skills};
}

async function runChat(request) {
  const { llm, provider, skills } = await prepareChat(
    request.selection,
    request.conversationId,
    request.profile,
    request.quickTranslateFormat,
    request.signal
  );
  return runConversation({
    turnId: request.turnId,
    previousReceipt:request.previousReceipt,
    initialMessages: await resolveMessageMedia(request.messages, request.selection, request.conversationId, false, request.signal, request.onEvent, request.retry),
    conversationId: request.conversationId,
    turnProfile: request.profile,
    llm,
    signal: request.signal,
    onEvent: request.onEvent,
    skills,
    chatProvider: provider,
    onCompaction: request.onCompaction,
    onSummaryUsage: usage => recordAdditionalUsage(request.conversationId, "summary", usage),
    includeBrowserContext: !isTextOnlyProfile(request.profile) && llm.capability.tools !== false,
    onContextMessage: request.onContextMessage,
    onChildEvent: request.onChildEvent,
  });
}
async function compactCurrentChat(request) {
  const { llm: t, provider: n, skills: i } = await prepareChat(request.selection, request.conversationId, "agent", undefined, request.signal);
  return compactChat({
    canRetry: kiRetryable,
    messages: await resolveMessageMedia(request.messages, request.selection, request.conversationId, true, request.signal),
    provider: n,
    model: t.modelName,
    systemPrompt: t.systemPrompt,
    capability: t.capability,
    loopTools: t.capability.tools === false ? [] :
      (await prepareChatTools(request.conversationId, request.signal), BP(request.conversationId, t, i)),
    onSummaryUsage: usage => recordAdditionalUsage(request.conversationId, "summary", usage),
    instruction: request.instruction,
    signal: request.signal,
  });
}
