import {APIEmptyResponseError, APIIncompleteResponseError, APITimeoutError} from "./errors.mjs";

// A reasoning provider can spend over a minute between visible tokens. Only
// silence on the wire for the whole 90s window indicates a stalled stream.
const defaultIdleMs = 90_000;
// A disconnected proxy may never resolve the iterator's pending read. Give
// SDK cleanup one second before returning control to the Stop button.
const closeGraceMs = 1_000;

function throwIfStopped(signal) {
  if (signal?.aborted) throw new DOMException("The operation was aborted.", "AbortError");
}

async function readNext(iterator, signal, idleMs) {
  throwIfStopped(signal);
  let timer, onAbort;
  const interrupted = new Promise((_, reject) => {
    if (idleMs > 0) timer = setTimeout(() => {
      reject(new APITimeoutError("The response stream stalled — no chunk arrived for " + idleMs + "ms."));
    }, idleMs);
    if (signal) {
      onAbort = () => reject(new DOMException("The operation was aborted.", "AbortError"));
      signal.addEventListener("abort", onAbort, {once: true});
    }
  });
  try {
    return await Promise.race([iterator.next(), interrupted]);
  } finally {
    clearTimeout(timer);
    if (onAbort) signal.removeEventListener("abort", onAbort);
  }
}

async function closeStream(stream, iterator) {
  let timer;
  try {
    const cleanup = Promise.allSettled([
      Promise.resolve().then(() => stream.cancel?.()),
      Promise.resolve().then(() => iterator.return?.()),
    ]);
    await Promise.race([cleanup, new Promise(resolve => {timer = setTimeout(resolve, closeGraceMs);})]);
  } finally {
    clearTimeout(timer);
  }
}

// Only this layer owns the assembled reply. Provider-specific stream parsers
// emit complete call identities and incremental argument fragments.
function assemble(message, listener) {
  const calls = new Map();
  let last;
  function emitArguments(call, args) {
    listener?.onToolCallDelta?.({toolCallId: call.id, name: call.name,
      ...(args == null ? {} : {argumentsPart: args})});
  }
  return async part => {
    if (part.type === "ki_alive") return;
    if (listener?.onMessagePart) await listener.onMessagePart(structuredClone(part));
    if (part.type === "tool_call_part") {
      const call = part.index === undefined ? last : calls.get(part.index);
      if (call?.type === "function" && part.argumentsPart != null) {
        call.arguments = (call.arguments ?? "") + part.argumentsPart;
        emitArguments(call, part.argumentsPart);
      }
      return;
    }
    if (part.type === "function") {
      const {id, name, arguments: args, extras, _streamIndex} = part;
      last = {type: "function", id, name, arguments: args, extras};
      if (_streamIndex !== undefined) calls.set(_streamIndex, last);
      message.toolCalls.push(last);
      emitArguments(last, args);
      return;
    }
    if (last?.type === "text" && part.type === "text") {
      last.text += part.text;
    } else if (last?.type === "think" && part.type === "think" && last.encrypted === undefined) {
      last.think += part.think;
      if (part.encrypted !== undefined) last.encrypted = part.encrypted;
    } else {
      last = part;
      message.content.push(part);
    }
  };
}

function verifyReply({content, toolCalls}, stream, provider) {
  const context = " Provider: " + provider.name + ", model: " + provider.modelName;
  if (!content.length && !toolCalls.length) {
    throw new APIEmptyResponseError("The API returned an empty response." + context);
  }
  if (!toolCalls.length && content.some(part => part.type === "think") &&
      !content.some(part => part.type === "text" && part.text.trim())) {
    throw new APIEmptyResponseError("The API returned only thinking content without any text or tool calls." + context);
  }
  if (stream.finishReason == null && stream.rawFinishReason == null) {
    throw new APIIncompleteResponseError("The response stream ended without a finish reason." + context);
  }
}

export async function generateReply(provider, instructions, tools, messages, listener, options = {}) {
  const {signal, streamIdleTimeoutMs = defaultIdleMs} = options;
  throwIfStopped(signal);
  options.onRequestStart?.();
  const stream = await provider.generate(instructions, tools, messages, options);
  const iterator = stream[Symbol.asyncIterator]();
  const message = {role: "assistant", content: [], toolCalls: []};
  const append = assemble(message, listener);
  try {
    for (;;) {
      const next = await readNext(iterator, signal, streamIdleTimeoutMs);
      throwIfStopped(signal);
      if (next.done) break;
      await append(next.value);
    }
    options.onStreamEnd?.();
    verifyReply(message, stream, provider);
  } catch (error) {
    // A provider may have already charged a stream that did not finish.
    if (stream.usage != null) options.onUnfinishedUsage?.(stream.usage);
    await closeStream(stream, iterator);
    throwIfStopped(signal);
    throw error;
  }
  // Video navigation may end with an ordinary answer, yet the next question
  // still needs the provider's original, ordered continuation blocks.
  if (stream.continuation && (message.toolCalls.length ||
      (stream.continuation.details?.length && messages.some(row => row.content.some(part => part.type === "video_url")))))
    message.continuation = stream.continuation;
  if (listener?.onToolCall) {
    for (const call of message.toolCalls) {
      throwIfStopped(signal);
      await listener.onToolCall(call);
    }
  }
  const {id, model, usage, finishReason, rawFinishReason} = stream;
  return {id, model, usage, finishReason, rawFinishReason, message};
}
