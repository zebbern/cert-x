async function answerSelection({ cardId, mode, quote, language, signal, onText }) {
  signal.throwIfAborted();
  const model = await untilAborted(kiSelectionModel(signal),signal);
  signal.throwIfAborted();
  if (!model) return "setup";
  const translation = mode === "translate" ? EF(language, quote.text ?? "") : undefined;
  const timeline = reduceTimeline([], {
    type: "user_message",
    id: "card",
    text: translation?.request ?? "",
    attachments: [quote],
  });
  try {
    const { result } = await runChat({
      messages: messagesFromTimeline(timeline),
      signal,
      conversationId: cardId,
      selection: model,
      profile: translation ? "quick-translate" : "quick-explain",
      quickTranslateFormat: translation?.format,
      onEvent(event) {
        if (event.type !== "text.delta") return;
        const text = WP(event.delta);
        if (text) onText(text);
      },
    });
    return result.stopReason === "aborted" ? "aborted" : "success";
  } catch (error) {
    if (error instanceof TurnSetupError || error instanceof APIModelUnavailableError) return "setup";
    throw error;
  }
}
