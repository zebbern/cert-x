import {ChatCompletions} from "./chat-completions.mjs";
import {Messages} from "./messages.mjs";
import {APIModelUnavailableError, isRetryableError} from "./errors.mjs";
import {generateReply} from "./stream.mjs";
import {completionBudget, modelCapability, withBudget} from "./budget.mjs";
import {emptyUsage} from "./usage.mjs";

function providerFor(options) {
  for (const key of ["baseUrl", "apiKey", "model"]) {
    if (!options[key]) throw new Error("createModel: " + key + " is required");
  }
  switch (options.route) {
    case "chat-completions": return new ChatCompletions(options);
    case "messages": {
      const provider = new Messages(options);
      return options.thinkingLevel === undefined ? provider : provider.withThinking(options.thinkingLevel, options.reasoningFormat);
    }
    default: throw new Error("Unknown provider route: " + options.route);
  }
}

async function chat(provider, systemPrompt, request, streamIdleTimeoutMs) {
  let started, firstToken, ended, reply;
  const listener = {
    onMessagePart(part) {
      firstToken ??= Date.now();
      if (part.type === "text") request.onTextDelta?.(part.text);
      if (part.type === "think") request.onThinkDelta?.(part.think);
    },
    onToolCallDelta: request.onToolCallDelta,
  };
  try {
    reply = await generateReply(provider, systemPrompt, [...request.tools], request.messages, listener, {
      signal: request.signal,
      streamIdleTimeoutMs,
      onUnfinishedUsage:request.onUnfinishedUsage,
      onRequestStart() { started = Date.now(); },
      onStreamEnd() { ended = Date.now(); },
    });
  } catch (error) {
    if (request.signal?.aborted) throw new DOMException("The operation was aborted.", "AbortError");
    // A provider may answer an unusable model with 404, 400 or 429.
    if (firstToken === undefined && error instanceof APIModelUnavailableError) {
      throw new APIModelUnavailableError(error.message, error.requestId, provider.modelName, error.statusCode);
    }
    throw error;
  }
  for (const part of reply.message.content) {
    if (part.type === "text") await request.onTextPart?.(part);
    if (part.type === "think") await request.onThinkPart?.(part);
  }
  return {
    toolCalls: reply.message.toolCalls,
    ...(reply.message.continuation && {continuation:reply.message.continuation}),
    providerFinishReason: reply.finishReason ?? undefined,
    rawFinishReason: reply.rawFinishReason ?? undefined,
    usage: reply.usage ?? emptyUsage(),
    ...(reply.model == null ? {} : {responseModel: reply.model}),
    streamTiming: firstToken === undefined ? undefined : {
      firstTokenLatencyMs: Math.max(0, firstToken - started),
      streamDurationMs: Math.max(0, ended - firstToken),
    },
  };
}

export function createModel(options) {
  const provider = providerFor(options);
  const capability = modelCapability(options.maxContextTokens, options.capabilities);
  const budget = options.omitOutputCap ? undefined : completionBudget();
  const model = withBudget({provider, capability, budget});
  const systemPrompt = options.systemPrompt ?? "";
  const llm = {
    modelName: options.model,
    capability,
    systemPrompt,
    chat: request => chat(model, systemPrompt, request, options.streamIdleTimeoutMs),
    isRetryableError: error => isRetryableError(error, options.canRetry),
  };
  return {provider, llm};
}
