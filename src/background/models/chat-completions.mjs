import {
  OpenAIError,
  APIError as StatusError,
  APIConnectionError as ConnectionError,
  APIConnectionTimeoutError as TimeoutError,
  OpenAI,
} from "../libraries/openai.mjs";
import {
  ChatProviderError,
  APIConnectionError,
  APITimeoutError,
  APIContentFilterError,
  httpError,
  retryAfter,
} from "./errors.mjs";

import { modelSchema } from "./schema.mjs";
const contentFilters = new Set(["content_filter"]);
function stringField(item, key) {
  let n = item[key];
  return typeof n == "string" ? n : undefined;
}
function nestedError(e) {
  let t = e.error;
  return typeof t == "object" && t ? t : undefined;
}
function errorReasons(error) {
  let t = [];
  let n = error;
  for (let e = 0; n !== undefined && e < 3; e += 1) {
    let e = stringField(n, "code");
    if (e !== undefined) {
      t.push(e);
    }
    let r = stringField(n, "type");
    if (r !== undefined) {
      t.push(r);
    }
    n = nestedError(n);
  }
  return t;
}
function contentFilterError(error) {
  if (
    typeof error != "object" ||
    !error ||
    error.status !== 400 ||
    !errorReasons(error).some((e) => contentFilters.has(e))
  )
    return;
  let t = stringField(error, "message") ?? "";
  let n = stringField(error, "requestID") ?? null;
  let r = error.headers;
  return new APIContentFilterError(400, t, n, retryAfter(r));
}
function parseCallDelta(delta, pending) {
  if (delta.function === undefined || delta.function === null) return [];
  let n = delta.index;
  let r = delta.function.name;
  let i = delta.function.arguments;
  let a = typeof r == "string" && r.length > 0;
  let o = typeof i == "string" && i.length > 0;
  if (n === undefined)
    return a
      ? [
          {
            type: "function",
            id: delta.id ?? crypto.randomUUID(),
            name: r,
            arguments: i ?? null,
          },
        ]
      : o
        ? [
            {
              type: "tool_call_part",
              argumentsPart: i,
            },
          ]
        : [];
  let s = pending.get(n) ?? {
    arguments: "",
    emitted: false,
  };
  if (delta.id !== undefined) {
    s.id = delta.id;
  }
  if (!s.emitted) {
    if (!a) return (o && (s.arguments += i), pending.set(n, s), []);
    s.emitted = !0;
    let c = s.arguments.length > 0 ? s.arguments + (i ?? ``) : (i ?? null);
    return (
      (s.arguments = ``),
      pending.set(n, s),
      [
        {
          type: `function`,
          id: s.id ?? delta.id ?? crypto.randomUUID(),
          name: r,
          arguments: c,
          _streamIndex: n,
        },
      ]
    );
  }
  return o
    ? [
        {
          type: "tool_call_part",
          argumentsPart: i,
          index: n,
        },
      ]
    : [];
}
function contentBlock(part) {
  switch (part.type) {
    case "text":
      return {
        type: "text",
        text: part.text,
      };
    case "think":
      return null;
    case "image_url":
      return {
        type: "image_url",
        image_url:
          part.imageUrl.id === undefined
            ? {
                url: part.imageUrl.url,
              }
            : {
                url: part.imageUrl.url,
                id: part.imageUrl.id,
              },
      };
    case "file":
      return {type:"file",file:part.file};
    case "audio_url":
      if (part.audioUrl.data) return {type:"input_audio", input_audio:part.audioUrl};
      return {
        type: "audio_url",
        audio_url:
          part.audioUrl.id === undefined
            ? {
                url: part.audioUrl.url,
              }
            : {
                url: part.audioUrl.url,
                id: part.audioUrl.id,
              },
      };
    case "video_url":
      return {
        type: "video_url",
        video_url:
          part.videoUrl.id === undefined
            ? {
                url: part.videoUrl.url,
              }
            : {
                url: part.videoUrl.url,
                id: part.videoUrl.id,
              },
      };
    default:
      throw Error(`Unknown content part type: ${part.type}`);
  }
}
function functionSchema(tool) {
  return {
    type: "function",
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
    },
  };
}
var networkFailure = /network|connection|connect|disconnect|terminated/i;
var timeoutFailure = /timed?\s*out|timeout|deadline/i;
function connectionError(message) {
  return timeoutFailure.test(message)
    ? new APITimeoutError(message)
    : networkFailure.test(message)
      ? new APIConnectionError(message)
      : new ChatProviderError(`Error: ${message}`);
}
function normalizeOpenAIError(error, classify) {
  if (error instanceof ChatProviderError) return error;
  let n = classify?.(error);
  if (n !== undefined) return n;
  if (error instanceof TimeoutError) return new APITimeoutError(error.message);
  if (error instanceof ConnectionError) return new APIConnectionError(error.message);
  if (error instanceof StatusError && typeof error.status == "number") {
    let t = error.requestID ?? null;
    return httpError(error.status, error.message, t, error.headers);
  }
  return error instanceof StatusError && error.constructor === StatusError && error.error === undefined
    ? connectionError(error.message)
    : error instanceof OpenAIError
      ? new ChatProviderError(`Error: ${error.message}`)
      : error instanceof Error
        ? connectionError(error.message)
        : new ChatProviderError(`Error: ${String(error)}`);
}
function readUsage(usage) {
  if (!usage || typeof usage !== "object") return null;
  const count = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;
  const input = count(usage.prompt_tokens);
  const output = count(usage.completion_tokens);
  const cached = Math.min(input, count(usage.prompt_tokens_details?.cached_tokens ?? usage.cached_tokens));
  const written = Math.min(input - cached, count(usage.prompt_tokens_details?.cache_write_tokens));
  const reasoning = usage.completion_tokens_details?.reasoning_tokens;
  return {
    inputOther:input - cached - written,
    inputCacheRead:cached,
    inputCacheCreation:written,
    output,
    ...(Number.isSafeInteger(reasoning) && reasoning >= 0 && {reasoningTokens:reasoning}),
    ...(Number.isFinite(usage.cost) && usage.cost >= 0 && {cost:usage.cost}),
  };
}
function finishReason(reason) {
  if (reason == null)
    return {
      finishReason: null,
      rawFinishReason: null,
    };
  switch (reason) {
    case "stop":
      return {
        finishReason: "completed",
        rawFinishReason: reason,
      };
    case "tool_calls":
    case "function_call":
      return {
        finishReason: "tool_calls",
        rawFinishReason: reason,
      };
    case "length":
      return {
        finishReason: "truncated",
        rawFinishReason: reason,
      };
    case "content_filter":
      return {
        finishReason: "filtered",
        rawFinishReason: reason,
      };
    default:
      return {
        finishReason: "other",
        rawFinishReason: reason,
      };
  }
}
function onlyWhitespace(parts) {
  for (let t of parts) if (t.type !== "text" || t.text.trim() !== "") return false;
  return true;
}

function chatMessage(message, source) {
  let t = "";
  let n = [];
  for (let r of message.content)
    if (r.type === "think") {
      t += r.think;
    } else {
      n.push(r);
    }
  let r = {
    role: message.role,
  };
  let i = message.toolCalls.length > 0;
  if (!(message.role === "assistant" && i && onlyWhitespace(n))) {
    let e = n[0];
    if (n.length === 1 && e?.type === "text") {
      r.content = e.text;
    } else {
      if (n.length > 0) {
        r.content = n.map((e) => contentBlock(e)).filter((e) => e !== null);
      }
    }
  }
  if (message.name !== undefined) {
    r.name = message.name;
  }
  if (i) {
    r.tool_calls = message.toolCalls.map((e) => {
      let t = {
        type: e.type,
        id: e.id,
        function: {
          name: e.name,
          arguments: e.arguments,
        },
      };
      if (e.extras !== undefined) {
        t.extras = e.extras;
      }
      return t;
    });
  }
  if (message.toolCallId !== undefined) {
    r.tool_call_id = message.toolCallId;
  }
  const state = message.continuation;
  if (message.role === "assistant" && state?.source === source) {
    if (state.details?.length) r.reasoning_details = state.details;
    else if (i && state.reasoning) r.reasoning = state.reasoning;
  } else if (t) {
    r.reasoning_content = t;
  }
  return r;
}
function chatTool(tool) {
  if (tool.name.startsWith("$"))
    return {
      type: "builtin_function",
      function: {
        name: tool.name,
      },
    };
  let t = functionSchema(tool);
  return {
    ...t,
    function: {
      ...t.function,
      parameters: modelSchema(tool.parameters),
    },
  };
}
class ChatStream {
  id = null;
  model = null;
  usage = null;
  finishReason = null;
  rawFinishReason = null;

  constructor(stream, source) {
    this.stream = stream;
    this.source = source;
  }

  cancel() {
    this.stream.controller?.abort();
  }

  async *[Symbol.asyncIterator]() {
    const pending = new Map();
    try {
      for await (const chunk of this.stream) {
        if (chunk.id) this.id = chunk.id;
        if (!this.model && chunk.model) this.model = chunk.model;
        const choice = chunk.choices?.[0];
        const usage = readUsage(chunk.usage ?? choice?.usage);
        if (usage) this.usage = usage;
        if (!choice) continue;
        if (choice.finish_reason != null) Object.assign(this, finishReason(choice.finish_reason));

        // A gateway may put the stop reason or token accounting in a separate event.
        const delta = choice.delta;
        if (!delta) continue;
        // Keep provider state in wire order. It must accompany the tool
        // result on the same connection and never become a visible part.
        if (Array.isArray(delta.reasoning_details) && delta.reasoning_details.length) {
          this.continuation ??= {source:this.source};
          this.continuation.details ??= [];
          this.continuation.details.push(...delta.reasoning_details);
          delete this.continuation.reasoning;
        } else if (typeof delta.reasoning === "string" && delta.reasoning && !this.continuation?.details) {
          this.continuation ??= {source:this.source};
          this.continuation.reasoning = (this.continuation.reasoning ?? "") + delta.reasoning;
        }
        const thought = delta.reasoning_content;
        if (typeof thought === "string" && thought) yield {type: "think", think: thought};
        if (delta.content) yield {type: "text", text: delta.content};
        if (!thought && !delta.content && !delta.tool_calls?.length &&
            (delta.ki_alive || delta.reasoning || delta.reasoning_details?.length)) {
          yield {type: "ki_alive"};
        }
        for (const call of delta.tool_calls ?? []) yield* parseCallDelta(call, pending);
      }
    } catch (error) {
      throw normalizeOpenAIError(error, contentFilterError);
    }
  }
}

function reasoningControls(format, level) {
  if (level === undefined) return {};
  const toggle = level === "on" || level === "off";
  if (format === "openrouter")
    return {reasoning: toggle ? {enabled:level === "on"} : {effort:level}};
  if (format === "thinking")
    return {thinking:{type:level === "off" ? "disabled" : "enabled"}, ...(!toggle && {reasoning_effort:level})};
  return {reasoning_effort:level === "off" ? "none" : level};
}

export class ChatCompletions {
  name = "chat-completions";

  constructor({model, apiKey, baseUrl, defaultHeaders, thinkingLevel, reasoningFormat, configure, connectionId, catalogRevision, capabilities}) {
    this.modelName = model;
    this.source = connectionId ? JSON.stringify([connectionId, catalogRevision, model]) : crypto.randomUUID();
    this.client = new OpenAI({apiKey, baseURL: baseUrl, defaultHeaders, maxRetries: 0, dangerouslyAllowBrowser: true});
    this.configure = configure;
    this.outputField = capabilities?.outputField ?? "max_completion_tokens";
    this.reasoning = reasoningControls(reasoningFormat, thinkingLevel);
  }

  withMaxCompletionTokens(limit, context) {
    const {usedContextTokens, maxContextTokens} = context ?? {};
    const remaining = usedContextTokens !== undefined && maxContextTokens > 0
      ? maxContextTokens - usedContextTokens : limit;
    const copy = Object.assign(Object.create(ChatCompletions.prototype), this);
    copy.outputLimit = Math.max(1, Math.min(limit, remaining));
    return copy;
  }

  async generate(instructions, tools, messages, {signal} = {}) {
    const body = {
      model: this.modelName,
      messages: messages.map(message => chatMessage(message, this.source)),
      stream: true,
      stream_options: {include_usage: true},
      ...this.reasoning,
    };
    if (instructions) body.messages.unshift({role: "system", content: instructions});
    if (tools.length) body.tools = tools.map(chatTool);
    if (this.outputLimit) body[this.outputField] = this.outputLimit;
    this.configure?.(body);
    try {
      return new ChatStream(await this.client.chat.completions.create(body, {signal}), this.source);
    } catch (error) {
      throw normalizeOpenAIError(error, contentFilterError);
    }
  }
}
