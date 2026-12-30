import { kiDialogNote } from "../documents/card-contract.mjs";
import { totalTokens } from "../models/usage.mjs";
import { ChatError, ErrorCode } from "./errors.mjs";
import {
  textTokens,
  contextSummary,
  transcriptTokens,
  elisionMarker,
  keepUserMessage,
  userMessages,
  fitUserMessages,
  omissionNotice,
} from "./context.mjs";
function toolMessage(toolCallId, result) {
  const content =
    typeof result === "string"
      ? [
          {
            type: "text",
            text: result,
          },
        ]
      : result;
  return {
    role: "tool",
    content,
    toolCalls: [],
    toolCallId,
  };
}
const toolFailure = "<system>ERROR: Tool execution failed.</system>";
const emptyOutput = "<system>Tool output is empty.</system>";
const emptyFailure = "<system>ERROR: Tool execution failed. Tool output is empty.</system>";
const emptyResult = "Tool output is empty.";
function toolResultWithNote(result) {
  if (result.note === kiDialogNote)
    return toolResult({
      ...result,
      isError: false,
    });
  let t = toolResult(result);
  if (result.note === undefined || result.note.length === 0) return t;
  let n = t[0];
  return t.length === 1 && n?.type === "text"
    ? [textBlock(`${n.text}\n${result.note}`)]
    : [...t, textBlock(result.note)];
}
function toolResult(result) {
  let t = result.output;
  let n = typeof t == "string" ? t : singleText(t);
  if (n !== undefined)
    return result.isError === true
      ? n.length === 0
        ? [textBlock(emptyFailure)]
        : [textBlock(`${toolFailure}\n${n}`)]
      : isBlank(n)
        ? [textBlock(emptyOutput)]
        : [textBlock(n)];
  let r = t;
  return isEmptyOutput(r)
    ? [textBlock(result.isError === true ? emptyFailure : emptyOutput)]
    : result.isError === true
      ? [textBlock(toolFailure), ...r]
      : [...r];
}
function singleText(content) {
  let t = content[0];
  return content.length === 1 && t?.type === "text" ? t.text : undefined;
}
function textBlock(text) {
  return {
    type: "text",
    text: text,
  };
}
function isBlank(text) {
  return text.trim().length === 0 || text.trim() === emptyResult;
}
function isEmptyOutput(content) {
  return content.every((e) => e.type === "text" && e.text.trim().length === 0);
}
function projectMessages(messages, options) {
  let result = normalizeMessages(messages);
  if (options?.dedupeDuplicateToolCalls) result = removeDuplicates(result);
  result = pairToolResults(result, options?.synthesizeMissing);
  if (options?.mergeConsecutiveAssistants) result = mergeAssistants(result);
  if (options?.dropOrphanResults) result = removeOrphans(result);
  if (options?.dropLeadingNonUser) {
    const first = result.findIndex(message => message.role === "user");
    return first < 0 ? [] : result.slice(first);
  }
  return result;
}

function pairToolResults(messages, synthesizeMissing) {
  const lastTurn = messages.findLastIndex(message => message.role !== "tool");
  const paired = new Set();
  const result = [];
  for (const [index,message] of messages.entries()) {
    if (paired.has(index)) continue;
    result.push(message);
    if (message.role !== "assistant" || !message.toolCalls.length) continue;

    // A restored transcript may contain a user message between a call and
    // its receipt. Keep each batch together, preserving arrival order.
    const pending = new Set(message.toolCalls.map(call => call.id));
    for (let i = index + 1; i < messages.length && pending.size; i++) {
      const receipt = messages[i];
      if (paired.has(i) || receipt.role !== "tool" || receipt.toolCallId === undefined) continue;
      if (pending.delete(receipt.toolCallId)) {
        result.push(receipt);
        paired.add(i);
      }
    }
    // An unfinished last turn may still receive results. Strict replay
    // and compaction require a complete exchange even at that boundary.
    if (index < lastTurn || synthesizeMissing) {
      for (const id of pending) result.push(missingToolResult(id));
    }
  }
  return result;
}

function removeDuplicates(messages) {
  const calls = new Set(), receipts = new Set(), result = [];
  for (const message of messages) {
    if (message.role === "assistant" && message.toolCalls.length) {
      const toolCalls = message.toolCalls.filter(call => {
        if (calls.has(call.id)) return false;
        calls.add(call.id);
        return true;
      });
      if (toolCalls.length || message.content.length) result.push({...message,toolCalls});
      continue;
    }
    if (message.role === "tool" && message.toolCallId !== undefined) {
      if (receipts.has(message.toolCallId)) continue;
      receipts.add(message.toolCallId);
    }
    result.push(message);
  }
  return result;
}

function removeOrphans(messages) {
  const calls = new Set();
  for (const message of messages) {
    if (message.role === "assistant") for (const call of message.toolCalls) calls.add(call.id);
  }
  return messages.filter(message =>
    message.role !== "tool" || message.toolCallId === undefined || calls.has(message.toolCallId)
  );
}

function mergeAssistants(messages) {
  const result = [];
  for (const message of messages) {
    const previous = result.at(-1);
    if (previous?.role === "assistant" && message.role === "assistant") {
      result[result.length - 1] = {
        ...previous,
        content: [...previous.content, ...message.content],
        toolCalls: [...previous.toolCalls, ...message.toolCalls],
        ...(message.continuation && {continuation:message.continuation}),
      };
    } else {
      result.push(message);
    }
  }
  return result;
}

function missingToolResult(toolCallId) {
  return {
    role: "tool",
    content: [{
      type: "text",
      text: "Tool result is not available in the current context. Do not assume the tool completed successfully.",
    }],
    toolCalls: [],
    toolCallId,
  };
}

function normalizeMessages(messages) {
  const result = [];
  for (const row of messages) {
    const message = normalizeMessage(row);
    if (!message) continue;
    const previous = result.at(-1);
    if (previous && isUserInput(previous) && isUserInput(message)) {
      result[result.length - 1] = mergeUserMessages(previous, message);
    } else {
      result.push(message);
    }
  }
  return result.map(copyMessage);
}

function normalizeMessage(message) {
  if (message.partial === true) return null;
  const parts = message.role === "tool"
    ? toolResultWithNote({ output: message.content, note: message.note, isError: message.isError })
    : message.content;
  const content = parts.filter(part => part.type !== "text" || part.text.trim().length > 0);
  if (message.role === "tool" && !content.length) {
    throw new ChatError(
      ErrorCode.REQUEST_INVALID,
      "Tool result message content cannot be empty after removing empty text blocks.",
      { details: { toolCallId: message.toolCallId } }
    );
  }
  if (!message.tools?.length && !content.length && !message.toolCalls.length) return null;
  return {...message,content};
}
function isUserInput(message) {
  return message.role === "user" && message.origin?.kind === "user";
}
function mergeUserMessages(previous, next) {
  let n = messageText(previous);
  let r = messageText(next);
  let i = [
    ...previous.content.filter((e) => e.type !== "text"),
    ...next.content.filter((e) => e.type !== "text"),
  ];
  return {
    role: "user",
    content: [
      {
        type: "text",
        text: `${n}\n\n${r}`,
      },
      ...i,
    ],
    toolCalls: [],
    origin: previous.origin,
  };
}
function messageText(message) {
  return message.content
    .filter((e) => e.type === "text")
    .map((e) => e.text)
    .join("");
}
function copyMessage(message) {
  return {
    role: message.role,
    name: message.name,
    content: message.content.map((e) => ({
      ...e,
    })),
    toolCalls: message.toolCalls.map((e) => ({
      ...e,
    })),
    toolCallId: message.toolCallId,
    ...(message.continuation && {continuation:message.continuation}),
    partial: message.partial,
    tools: message.tools?.map((e) => ({
      ...e,
    })),
  };
}
const omittedMedia = {
  file: "[PDF omitted to fit the request]",
  image_url: "[image omitted: dropped to fit the provider request size limit; re-read the file to view it]",
  audio_url: "[audio omitted: dropped to fit the provider request size limit; re-read the file to hear it]",
  video_url: "[video omitted: dropped to fit the provider request size limit; re-read the file to view it]",
};
const rejectedMedia = {
  file: "[PDF unavailable to the selected model]",
  image_url:
    "[image omitted: the provider rejected this image; re-read the file for conversion instructions]",
  audio_url: "[audio omitted: rejected media in the earlier request]",
  video_url: "[video omitted: rejected media in the earlier request]",
};
function isMedia(part) {
  return part.type in omittedMedia;
}
export function omittedPart(type, fallback, labels = rejectedMedia) {
  return {type:"text",text:fallback || labels[type]};
}
function limitMedia(messages, keep, labels = omittedMedia) {
  let r = messages.reduce((e, t) => e + t.content.filter(isMedia).length, 0);
  let i = Math.max(0, r - keep);
  return i === 0
    ? messages
    : messages.map((e) => {
        if (i === 0 || !e.content.some(isMedia)) return e;
        let t = e.content.map((e) =>
          i === 0 || !isMedia(e) || e.currentAttachment
            ? e
            : (--i, omittedPart(e.type,e.fallback,labels))
        );
        return {
          ...e,
          content: t,
        };
      });
}
const interruptedResult =
  "Tool execution was interrupted before its result was recorded. Do not assume the tool completed successfully.";
class Transcript {
  _history = [];
  _tokenCount = 0;
  lastReceipt;
  tokenCountCoveredMessageCount = 0;
  openSteps = new Map();
  pendingToolResultIds = new Set();
  deferredMessages = [];
  constructor(messages = [], previousReceipt) {
    this._history.push(...messages);
    if (previousReceipt) {
      const lastAnswer = messages.findLastIndex(message=>message.role === "assistant");
      if (lastAnswer >= 0) {
        this.lastReceipt = previousReceipt;
        this._tokenCount = previousReceipt.tokens;
        this.tokenCountCoveredMessageCount = lastAnswer + 1;
      }
    }
  }
  get history() {
    return this._history;
  }
  get tokenCountWithPending() {
    let e = this._history.slice(this.tokenCountCoveredMessageCount);
    return this._tokenCount + transcriptTokens(e);
  }
  get currentReceipt() {
    // A browser-resume reminder is appended when history opens. It doesn't
    // invalidate the last provider measurement, but an unanswered prompt does.
    if (this._history.slice(this.tokenCountCoveredMessageCount).some(row=>row.origin?.kind !== "injection")) return;
    return this.lastReceipt;
  }
  project(messages, options) {
    return projectMessages(messages, options);
  }
  get messages() {
    return this.project(this.history, {
      dropOrphanResults: true,
    });
  }
  get strictMessages() {
    return this.project(this.history, {
      synthesizeMissing: true,
      dropOrphanResults: true,
      dedupeDuplicateToolCalls: true,
      dropLeadingNonUser: true,
      mergeConsecutiveAssistants: true,
    });
  }
  get mediaDegradedMessages() {
    return limitMedia(this.messages, 2);
  }
  get mediaStrippedMessages() {
    return limitMedia(this.messages, 0, rejectedMedia);
  }
  undo(count) {
    this.lastReceipt = undefined;
    if (count <= 0 || this._history.length === 0) return;
    let t = 0;
    for (let n = this._history.length - 1; n >= 0; n--) {
      let r = this._history[n];
      if (
        r !== undefined &&
        r.origin?.kind !== "injection" &&
        (r.origin?.kind === "compaction_summary" ||
          (this._history.splice(n, 1),
          n < this.tokenCountCoveredMessageCount &&
            (this.tokenCountCoveredMessageCount--, (this._tokenCount -= transcriptTokens([r]))),
          keepUserMessage(r) && (t++, t >= count)))
      )
        break;
    }
    this.openSteps.clear();
    this.pendingToolResultIds.clear();
    this.deferredMessages = [];
  }
  applyCompaction(record) {
    const users = userMessages(this._history);
    const keepLatest = record.pendingQuestion || (record.keepLatest ?? users.at(-1)?.content.some(part => part.currentAttachment));
    const t = fitUserMessages(users, undefined, undefined, keepLatest);
    let n = t.elided
      ? {
          role: "user",
          content: [
            {
              type: "text",
              text: omissionNotice(t.omittedTokens),
            },
          ],
          toolCalls: [],
          origin: {
            kind: "injection",
            variant: elisionMarker,
          },
        }
      : null;
    let r = n === null ? [...t.head, ...t.tail] : [...t.head, n, ...t.tail];
    // The journal stores the human-readable summary. Recreate the reminder
    // that a live turn saw, unless a complete context block was already saved.
    let i = record.contextSummary ?? contextSummary(record.summary);
    const pending = [];
    if (record.pendingQuestion && users.length) {
      pending.push(r.pop());
      const last = this._history.findLastIndex(keepUserMessage);
      pending.push(...this._history.slice(last+1).filter(row=>row.origin?.kind === "injection"));
    }
    let a = record.tokensAfter ?? textTokens(i) + transcriptTokens(r) + transcriptTokens(pending);
    let o = record.keptUserMessageCount ?? t.head.length + t.tail.length;
    let s = record.keptHeadUserMessageCount ?? (t.elided ? t.head.length : undefined);
    let c = {
      summary: record.summary,
      contextSummary: i,
      compactedCount: record.compactedCount,
      tokensBefore: record.tokensBefore,
      tokensAfter: a,
      keptUserMessageCount: o,
      keptHeadUserMessageCount: s,
      droppedCount: record.droppedCount,
      ...(keepLatest && {keepLatest:true}),
      ...(record.pendingQuestion && {pendingQuestion:true}),
    };
    let l = {
      role: "user",
      content: [
        {
          type: "text",
          text: i,
        },
      ],
      toolCalls: [],
      origin: {
        kind: "compaction_summary",
      },
    };
    this._history = [...r, l, ...pending];
    this.lastReceipt = undefined;
    this.openSteps.clear();
    this.pendingToolResultIds.clear();
    this.deferredMessages = [];
    this._tokenCount = c.tokensAfter;
    this.tokenCountCoveredMessageCount = this._history.length;
    return c;
  }
  closePendingToolResults(reason = interruptedResult) {
    if (this.pendingToolResultIds.size === 0) return [];
    let t = [...this.pendingToolResultIds];
    for (let n of t)
      this.appendLoopEvent({
        type: "tool.result",
        parentUuid: n,
        toolCallId: n,
        result: {
          output: reason,
          isError: true,
        },
      });
    return t;
  }
  closeAbandonedToolExchange(reason) {
    return this.closePendingToolResults(reason).length;
  }
  appendLoopEvent(event) {
    switch (event.type) {
      case "step.begin": {
        this.closePendingToolResults();
        let n = {
          role: "assistant",
          content: [],
          toolCalls: [],
        };
        this.pushHistory(n);
        this.openSteps.set(event.uuid, n);
        return;
      }
      case "step.end": {
        let t = this.openSteps.get(event.uuid);
        this.openSteps.delete(event.uuid);
        if (t && event.continuation) t.continuation = event.continuation;
        this.lastReceipt = undefined;
        if (event.usage !== void 0) {
          let n = t === void 0 ? -1 : this._history.indexOf(t),
            r = n === -1 ? this._history.length : n + 1,
            i = totalTokens(event.usage);
          if (i > 0) {
            this._tokenCount = i;
            this.lastReceipt = {tokens:i,source:event.contextSource};
          } else {
            let e = this.tokenCountCoveredMessageCount;
            this._tokenCount += transcriptTokens(this._history.slice(e, r));
          }
          this.tokenCountCoveredMessageCount = r;
        }
        this.flushDeferredMessagesIfToolExchangeClosed();
        return;
      }
      case "content.part": {
        let t = this.openSteps.get(event.stepUuid);
        if (t === undefined)
          throw Error(
            `Received content_part for unknown step_uuid '${event.stepUuid}' (no open step_begin)`
          );
        t.content.push(event.part);
        return;
      }
      case "tool.call": {
        let t = this.openSteps.get(event.stepUuid);
        if (t === undefined)
          throw Error(`Received tool_call for unknown step_uuid '${event.stepUuid}' (no open step_begin)`);
        t.toolCalls.push({
          type: "function",
          id: event.toolCallId,
          name: event.name,
          arguments: event.args === undefined ? null : JSON.stringify(event.args),
          extras: event.extras,
        });
        this.pendingToolResultIds.add(event.toolCallId);
        return;
      }
      case "tool.result": {
        if (!this.pendingToolResultIds.has(event.toolCallId)) return;
        let t = toolMessage(event.toolCallId, event.result.output);
        this.pushHistory({
          ...t,
          role: "tool",
          isError: event.result.isError,
          note: event.result.note,
        });
        this.pendingToolResultIds.delete(event.toolCallId);
        this.flushDeferredMessagesIfToolExchangeClosed();
        return;
      }
    }
  }
  appendMessage(message) {
    if (this.hasOpenToolExchange()) {
      this.deferredMessages.push(message);
      return;
    }
    this.pushHistory(message);
  }
  appendUserMessage(
    content,
    origin = {
      kind: "user",
    }
  ) {
    if (content.length !== 0) {
      this.appendMessage({
        role: "user",
        content: [...content],
        toolCalls: [],
        origin: origin,
      });
    }
  }
  appendSystemReminder(text, origin) {
    let n = `<system-reminder>\n${text.trim()}\n</system-reminder>`;
    this.appendMessage({
      role: "user",
      content: [
        {
          type: "text",
          text: n,
        },
      ],
      toolCalls: [],
      origin: origin,
    });
  }
  flushDeferredMessagesIfToolExchangeClosed() {
    if (this.hasOpenToolExchange() || !this.deferredMessages.length) return;
    this.pushHistory(...this.deferredMessages);
    this.deferredMessages = [];
  }
  hasOpenToolExchange() {
    return this.pendingToolResultIds.size > 0;
  }
  pushHistory(...e) {
    this._history.push(...e);
  }
};
const resumeOrigin = "conversation_resumed";
function resumeMarker(date) {
  let t = new Transcript();
  t.appendSystemReminder(
    [
      `This conversation was reopened from history on ${date.toISOString()}.`,
      `The browser tabs used before this point are no longer attached to this conversation: they may have been closed, or may show different content now. Tab ids, page contents and form state seen earlier are not valid.`,
      "Work from the current browser environment. Reopen a page by its URL if you need it again, and re-inspect before acting.",
    ].join(`
`),
    {
      kind: "injection",
      variant: resumeOrigin,
    }
  );
  let n = t.history[0];
  if (n === undefined) throw Error("resume marker was not appended");
  return n;
}
function isResumeMarker(record) {
  return (
    record?.type === "context.append_message" &&
    record.message.origin?.kind === "injection" &&
    record.message.origin.variant === resumeOrigin
  );
}

export {Transcript, resumeMarker, isResumeMarker};
