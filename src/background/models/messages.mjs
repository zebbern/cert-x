import {emptyUsage} from "./usage.mjs";
import {fallbackOutputTokens} from "./budget.mjs";
import {
  AnthropicError,
  APIError as StatusError,
  APIConnectionError as ConnectionError,
  APIConnectionTimeoutError as TimeoutError,
  Anthropic,
} from "../libraries/anthropic.mjs";
import {
  ChatProviderError,
  APIConnectionError,
  APITimeoutError,
  httpError,
} from "./errors.mjs";
function finishReason(reason) {
  if (reason == null)
    return {
      finishReason: null,
      rawFinishReason: null,
    };
  switch (reason) {
    case "end_turn":
    case "stop_sequence":
      return {
        finishReason: "completed",
        rawFinishReason: reason,
      };
    case "max_tokens":
      return {
        finishReason: "truncated",
        rawFinishReason: reason,
      };
    case "tool_use":
      return {
        finishReason: "tool_calls",
        rawFinishReason: reason,
      };
    case "pause_turn":
      return {
        finishReason: "paused",
        rawFinishReason: reason,
      };
    case "refusal":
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
var interleavedThinking = "interleaved-thinking-2025-05-14";
var modelVersion = /(?:opus|sonnet|haiku)[.-](\d+)[.-](\d{1,2})(?!\d)/;
var opusVersion = /opus[.-](\d+)[.-](\d{1,2})(?!\d)/;
var adaptiveMinimum = {
  major: 4,
  minor: 6,
};
var outputLimits = {
  "opus-4-7": 128e3,
  "opus-4-6": 128e3,
  "opus-4-5": 64e3,
  "opus-4-1": 32e3,
  "opus-4-0": 32e3,
  "opus-4": 32e3,
  "sonnet-4-6": 64e3,
  "sonnet-4-5": 64e3,
  "sonnet-4-0": 64e3,
  "sonnet-4": 64e3,
  "haiku-4-5": 64e3,
  "haiku-4": 64e3,
  "opus-3-5": 8192,
  "sonnet-3-5": 8192,
  "sonnet-3-7": 8192,
  "haiku-3-5": 8192,
  "opus-3": 4096,
  "sonnet-3": 4096,
  "haiku-3": 4096,
};

var byFamily = /(opus|sonnet|haiku)[-._](\d{1,2})(?!\d)(?:[-._](\d{1,2})(?!\d))?/;
var byVersion = /(\d{1,2})[-._](\d{1,2})[-._](opus|sonnet|haiku)/;
var byMajor = /(\d{1,2})[-._](opus|sonnet|haiku)/;
function readModel(id) {
  let t = id.toLowerCase();
  if (!t.includes("claude")) return null;
  let n = byFamily.exec(t);
  if (n !== null)
    return {
      family: n[1],
      major: Number.parseInt(n[2], 10),
      minor: n[3] === undefined ? null : Number.parseInt(n[3], 10),
    };
  let r = byVersion.exec(t);
  if (r !== null)
    return {
      major: Number.parseInt(r[1], 10),
      minor: Number.parseInt(r[2], 10),
      family: r[3],
    };
  let i = byMajor.exec(t);
  return i === null
    ? null
    : {
        major: Number.parseInt(i[1], 10),
        minor: null,
        family: i[2],
      };
}
function familyKey(model) {
  let { family: t, major: n, minor: r } = model;
  if (r !== null) {
    let e = outputLimits[`${t}-${n}-${r}`];
    if (e !== undefined) return e;
  }
  return outputLimits[`${t}-${n}`];
}
function outputLimit(id, preset) {
  let n = readModel(id);
  let r = n === null ? undefined : familyKey(n);
  return r === undefined ? (preset ?? fallbackOutputTokens) : preset === undefined ? r : Math.min(preset, r);
}
function versionNumbers(match) {
  let t = match[1];
  let n = match[2];
  if (t === undefined || n === undefined)
    throw Error("Model version regex did not capture major and minor versions.");
  return {
    major: Number.parseInt(t, 10),
    minor: Number.parseInt(n, 10),
  };
}
function meetsMinimum(actual, minimum) {
  return actual.major > minimum.major || (actual.major === minimum.major && actual.minor >= minimum.minor);
}
function isAdaptive(model) {
  let t = model.toLowerCase();
  let n = modelVersion.exec(t);
  return n === null ? false : meetsMinimum(versionNumbers(n), adaptiveMinimum);
}
function opusGeneration(model) {
  let t = opusVersion.exec(model.toLowerCase());
  if (t === null) return false;
  let n = versionNumbers(t);
  return n.major === 4 && n.minor === 7;
}
function supportsEffort(model) {
  let n = model.toLowerCase();
  return n.includes("opus-4-5") || n.includes("opus-4.5");
}
function adjustEffort(requested, model, adaptive) {
  return requested === "off"
    ? requested
    : (requested === "xhigh" && !opusGeneration(model)) || (requested === "max" && !adaptive)
      ? "high"
      : requested;
}
function thinkingBudget(effort) {
  switch (effort) {
    case "low":
      return 1024;
    case "medium":
      return 4096;
    case "high":
      return 32e3;
    case "off":
    case "xhigh":
    case "max":
      throw Error(`Unsupported budget-based thinking effort: ${effort}`);
  }
  throw Error(`Unknown thinking effort: ${String(effort)}`);
}
var cacheControl = {
  type: "ephemeral",
};
var cacheable = new Set([
  "text",
  "image",
  "document",
  "search_result",
  "tool_use",
  "tool_result",
  "server_tool_use",
  "web_search_tool_result",
]);
function cacheLast(messages) {
  let t = messages.at(-1);
  if (t === undefined) return;
  let n = t.content;
  if (!Array.isArray(n) || n.length === 0) return;
  let r = n.at(-1);
  if (r !== undefined && cacheable.has(r.type)) {
    r.cache_control = cacheControl;
  }
}
function isToolResult(message) {
  if (message.role !== "user") return false;
  let t = message.content;
  return !Array.isArray(t) || t.length === 0 ? false : t.every((e) => e.type === "tool_result");
}
var imageTypes = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);
function imageSource(url) {
  if (url.startsWith("data:")) {
    let t = url.slice(5).split(";base64,", 2);
    if (t.length !== 2 || t[0] === undefined || t[1] === undefined)
      throw new ChatProviderError(`Invalid data URL for image: ${url}`);
    let n = t[0];
    let r = t[1];
    if (!imageTypes.has(n))
      throw new ChatProviderError(`Unsupported media type for base64 image: ${n}, url: ${url}`);
    return {
      type: "image",
      source: {
        type: "base64",
        data: r,
        media_type: n,
      },
    };
  }
  return {
    type: "image",
    source: {
      type: "url",
      url: url,
    },
  };
}
function messageTool(tool) {
  return {
    name: tool.name,
    description: tool.description,
    input_schema: tool.parameters,
  };
}
function toBlocks(content, role) {
  let n = [];
  for (let e of role)
    if (e.type === "text") {
      if (e.text) {
        n.push({
          type: "text",
          text: e.text,
        });
      }
    } else {
      if (e.type === "image_url") {
        n.push(imageSource(e.imageUrl.url));
      }
    }
  return {
    type: "tool_result",
    tool_use_id: content,
    content: n,
  };
}
function toMessage(message) {
  let t = message.role;
  if (t === "system")
    return {
      role: "user",
      content: [
        {
          type: "text",
          text: `<system>${message.content.filter((e) => e.type === "text").map((e) => e.text).join(`
`)}</system>`,
        },
      ],
    };
  if (t === "tool") {
    if (message.toolCallId === undefined) throw new ChatProviderError("Tool message missing `toolCallId`.");
    return {
      role: "user",
      content: [toBlocks(message.toolCallId, message.content)],
    };
  }
  let n = [];
  for (let t of message.content)
    if (t.type === "text") {
      n.push({
        type: "text",
        text: t.text,
      });
    } else {
      if (t.type === "file") {
        const data = t.file.file_data.slice("data:application/pdf;base64,".length);
        n.push({type:"document", source:{type:"base64",media_type:"application/pdf",data}});
      } else if (t.type === "image_url") {
        n.push(imageSource(t.imageUrl.url));
      } else {
        if (t.type === "think") {
          if (t.encrypted === undefined) {
            if (t.think !== "") {
              n.push({
                type: "thinking",
                thinking: t.think,
              });
            }
          } else {
            n.push({
              type: "thinking",
              thinking: t.think,
              signature: t.encrypted,
            });
          }
        }
      }
    }
  if (message.toolCalls.length > 0)
    for (let t of message.toolCalls) {
      let e = {};
      if (t.arguments)
        try {
          let n = JSON.parse(t.arguments);
          if (typeof n == "object" && n && !Array.isArray(n)) e = n;
          else throw new ChatProviderError("Tool call arguments must be a JSON object.");
        } catch (e) {
          throw e instanceof ChatProviderError
            ? e
            : new ChatProviderError("Tool call arguments must be valid JSON.");
        }
      n.push({
        type: "tool_use",
        id: t.id,
        name: t.name,
        input: e,
      });
    }
  return {
    role: t,
    content: n,
  };
}
function normalizeMessagesError(error) {
  if (error instanceof TimeoutError) return new APITimeoutError(error.message);
  if (error instanceof ConnectionError) return new APIConnectionError(error.message);
  if (error instanceof StatusError && typeof error.status == "number") {
    let t = error.requestID ?? null;
    return httpError(error.status, error.message, t, error.headers);
  }
  return error instanceof AnthropicError
    ? new ChatProviderError(`Anthropic error: ${error.message}`)
    : error instanceof Error
      ? new ChatProviderError(`Error: ${error.message}`)
      : new ChatProviderError(`Error: ${String(error)}`);
}
class MessagesStream {
  id = null;
  model = null;
  usage = emptyUsage();
  finishReason = null;
  rawFinishReason = null;

  constructor(stream) {
    this.stream = stream;
  }

  cancel() {
    this.stream.controller?.abort();
  }

  updateUsage(usage) {
    if (!usage) return;
    const fields = {
      input_tokens: "inputOther", output_tokens: "output",
      cache_read_input_tokens: "inputCacheRead", cache_creation_input_tokens: "inputCacheCreation",
    };
    for (const [key, field] of Object.entries(fields)) {
      if (typeof usage[key] === "number") this.usage[field] = usage[key];
    }
  }

  async *[Symbol.asyncIterator]() {
    try {
      for await (const event of this.stream) {
        switch (event.type) {
          case "message_start":
            this.id = event.message.id;
            this.model = event.message.model || null;
            this.updateUsage(event.message.usage);
            break;
          case "content_block_start": {
            const block = event.content_block;
            if (block.type === "text") yield {type:"text", text:block.text};
            if (block.type === "thinking") yield {type:"think", think:block.thinking};
            if (block.type === "redacted_thinking") yield {type:"think", think:"", encrypted:block.data};
            if (block.type === "tool_use") {
              yield {type:"function", id:block.id, name:block.name, arguments:"", _streamIndex:event.index};
            }
            break;
          }
          case "content_block_delta": {
            const delta = event.delta;
            if (delta.type === "text_delta") yield {type:"text", text:delta.text};
            if (delta.type === "thinking_delta") yield {type:"think", think:delta.thinking};
            if (delta.type === "input_json_delta") {
              yield {type:"tool_call_part", argumentsPart:delta.partial_json, index:event.index};
            }
            if (delta.type === "signature_delta") yield {type:"think", think:"", encrypted:delta.signature};
            break;
          }
          case "message_delta":
            this.updateUsage(event.usage);
            if (event.delta?.stop_reason != null) Object.assign(this, finishReason(event.delta.stop_reason));
            break;
        }
      }
    } catch (error) {
      throw normalizeMessagesError(error);
    }
  }
}

export class Messages {
  name = "anthropic";

  constructor({model, apiKey, baseUrl, defaultHeaders, capabilities}) {
    this._model = model;
    this._client = new Anthropic({apiKey, baseURL: baseUrl, defaultHeaders, maxRetries: 0, dangerouslyAllowBrowser: true});
    this._generationKwargs = {max_tokens: capabilities?.maxOutputTokens ?? outputLimit(model), betaFeatures: [interleavedThinking]};
  }

  get modelName() {
    return this._model;
  }

  async generate(instructions, tools, messages, {signal} = {}) {
    const conversation = [];
    for (const message of messages.map(toMessage)) {
      const last = conversation.at(-1);
      if (last && isToolResult(last) && isToolResult(message)) {
        last.content = [...last.content, ...message.content];
      } else {
        conversation.push(message);
      }
    }
    cacheLast(conversation);
    const {betaFeatures, ...settings} = this._generationKwargs;
    const body = {model: this._model, messages: conversation, stream: true, ...settings};
    if (instructions) body.system = [{type: "text", text: instructions, cache_control: cacheControl}];
    if (tools.length) {
      body.tools = tools.map(messageTool);
      body.tools.at(-1).cache_control = cacheControl;
    }
    const headers = betaFeatures?.length ? {"anthropic-beta": betaFeatures.join(",")} : undefined;
    try {
      return new MessagesStream(await this._client.messages.create(body, {headers, signal}));
    } catch (error) {
      throw normalizeMessagesError(error);
    }
  }

  withThinking(effort, format) {
    // The catalog knows about aliases and newer levels. Only use the legacy
    // family rules for callers without model metadata.
    const adaptive = format === "adaptive" || (!format && isAdaptive(this._model));
    const level = format ? effort : adjustEffort(effort, this._model, adaptive);
    const betaFeatures = (this._generationKwargs.betaFeatures ?? [])
      .filter(feature => !(adaptive || format === "effort") || feature !== interleavedThinking);
    if (level === "off")
      return this._withGenerationKwargs({thinking:{type:"disabled"}, output_config:undefined, betaFeatures});
    const output_config = level === "on" ? undefined : {effort:level};
    if (format === "effort")
      return this._withGenerationKwargs({output_config, betaFeatures});
    if (adaptive)
      return this._withGenerationKwargs({
        thinking:{type:"adaptive", display:"summarized"}, output_config, betaFeatures,
      });

    // Manual thinking requires a smaller budget than the response limit.
    const budget = Math.min(thinkingBudget(level), this._generationKwargs.max_tokens - 1);
    return this._withGenerationKwargs({
      thinking:{type:"enabled", budget_tokens:budget},
      output_config:supportsEffort(this._model) ? output_config : undefined,
      betaFeatures,
    });
  }
  _withGenerationKwargs(settings) {
    const copy = Object.assign(Object.create(Messages.prototype), this);
    copy._generationKwargs = {...this._generationKwargs, ...settings};
    return copy;
  }
}
