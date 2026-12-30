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
  let n = normalizeMessages(messages, options?.onAnomaly);
  if (options?.dedupeDuplicateToolCalls === true) {
    n = removeDuplicates(n, options.onAnomaly);
  }
  n = pairToolResults(n, options);
  if (options?.mergeConsecutiveAssistants === true) {
    n = mergeAssistants(n, options.onAnomaly);
  }
  if (options?.dropOrphanResults === true) {
    n = removeOrphans(n, options.onAnomaly);
  }
  if (options?.dropLeadingNonUser === true) {
    n = dropBeforeUser(n, options.onAnomaly);
  }
  return n;
}
const missingResult =
  "Tool result is not available in the current context. Do not assume the tool completed successfully.";
function pairToolResults(messages, options) {
  let n = messages.length - 1;
  for (; n >= 0 && messages[n]?.role === "tool";) --n;
  let r = [];
  let i = new Set();
  for (let a = 0; a < messages.length; a++) {
    if (i.has(a)) continue;
    let o = messages[a];
    if (o.role !== "assistant" || o.toolCalls.length === 0) {
      r.push(o);
      continue;
    }
    r.push(o);
    let s = new Set(o.toolCalls.map((e) => e.id));
    let c = false;
    for (let n = a + 1; n < messages.length && s.size > 0; n++) {
      if (i.has(n)) continue;
      let a = messages[n];
      let o = a.toolCallId;
      if (a.role === "tool" && o !== undefined && s.has(o)) {
        {
          r.push(a);
          i.add(n);
          s.delete(o);
          if (c) {
            options?.onAnomaly?.({
              kind: "tool_result_reordered",
              toolCallId: o,
            });
          }
        }
      } else {
        c = true;
      }
    }
    let l = a < n;
    if (options?.synthesizeMissing === true || l)
      for (let e of s) {
        r.push(missingToolResult(e));
        options?.onAnomaly?.({
          kind: "tool_result_synthesized",
          toolCallId: e,
          trailing: !l,
        });
      }
  }
  return r;
}
function removeDuplicates(messages, onAnomaly) {
  let n = new Set();
  let r = new Set();
  let i = [];
  for (let a of messages) {
    if (a.role === "assistant" && a.toolCalls.length > 0) {
      let e = a.toolCalls.filter((e) =>
        n.has(e.id)
          ? (onAnomaly?.({
              kind: "duplicate_tool_call_dropped",
              toolCallId: e.id,
            }),
            false)
          : (n.add(e.id), true)
      );
      if (e.length === a.toolCalls.length) {
        i.push(a);
      } else {
        if (e.length > 0 || a.content.length > 0) {
          i.push({
            ...a,
            toolCalls: e,
          });
        }
      }
      continue;
    }
    if (a.role === "tool" && a.toolCallId !== undefined) {
      if (r.has(a.toolCallId)) {
        onAnomaly?.({
          kind: "duplicate_tool_result_dropped",
          toolCallId: a.toolCallId,
        });
        continue;
      }
      r.add(a.toolCallId);
    }
    i.push(a);
  }
  return i;
}
function removeOrphans(messages, onAnomaly) {
  let n = new Set();
  for (let t of messages) if (t.role === "assistant") for (let e of t.toolCalls) n.add(e.id);
  return messages.filter((e) =>
    e.role !== "tool" || e.toolCallId === undefined || n.has(e.toolCallId)
      ? true
      : (onAnomaly?.({
          kind: "orphan_tool_result_dropped",
          toolCallId: e.toolCallId,
        }),
        false)
  );
}
function mergeAssistants(messages, onAnomaly) {
  let n = [];
  for (let r of messages) {
    let e = n.at(-1);
    if (e !== undefined && e.role === "assistant" && r.role === "assistant") {
      n[n.length - 1] = {
        ...e,
        content: [...e.content, ...r.content],
        toolCalls: [...e.toolCalls, ...r.toolCalls],
      };
      onAnomaly?.({
        kind: "consecutive_assistants_merged",
      });
      continue;
    }
    n.push(r);
  }
  return n;
}
function dropBeforeUser(messages, onAnomaly) {
  let n = 0;
  for (; n < messages.length && messages[n].role !== "user";) {
    onAnomaly?.({
      kind: "leading_non_user_dropped",
      role: messages[n].role,
    });
    n += 1;
  }
  return n === 0 ? [...messages] : messages.slice(n);
}
function missingToolResult(toolCallId) {
  return {
    role: "tool",
    content: [
      {
        type: "text",
        text: missingResult,
      },
    ],
    toolCalls: [],
    toolCallId: toolCallId,
  };
}
function normalizeMessages(messages, onAnomaly) {
  let n = [];
  for (let r of messages) {
    let e = normalizeMessage(r, onAnomaly);
    if (e === null) continue;
    let i = n.at(-1);
    if (isUserInput(e) && i !== undefined && isUserInput(i)) {
      n[n.length - 1] = mergeUserMessages(i, e);
      continue;
    }
    n.push(e);
  }
  return n.map(copyMessage);
}
function normalizeMessage(message, onAnomaly) {
  if (message.partial === true) return null;
  let n =
    message.role === "tool"
      ? {
          ...message,
          content: toolResultWithNote({
            output: message.content,
            note: message.note,
            isError: message.isError,
          }),
        }
      : message;
  let r;
  for (let [e, i] of n.content.entries()) {
    if (i.type === "text" && i.text.trim().length === 0) {
      r ??= n.content.slice(0, e);
      if (i.text.length > 0) {
        onAnomaly?.({
          kind: "whitespace_text_dropped",
          role: n.role,
        });
      }
      continue;
    }
    r?.push(i);
  }
  let i =
    r === undefined
      ? n
      : {
          ...n,
          content: r,
        };
  if (i.role === "tool" && i.content.length === 0)
    throw new ChatError(
      ErrorCode.REQUEST_INVALID,
      "Tool result message content cannot be empty after removing empty text blocks.",
      {
        details: {
          toolCallId: i.toolCallId,
        },
      }
    );
  return i.tools !== undefined && i.tools.length > 0
    ? i
    : i.content.length === 0 && i.toolCalls.length === 0
      ? null
      : i;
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
    partial: message.partial,
    tools: message.tools?.map((e) => ({
      ...e,
    })),
  };
}
const omittedMedia = {
  image_url: "[image omitted: dropped to fit the provider request size limit; re-read the file to view it]",
  audio_url: "[audio omitted: dropped to fit the provider request size limit; re-read the file to hear it]",
  video_url: "[video omitted: dropped to fit the provider request size limit; re-read the file to view it]",
};
const rejectedMedia = {
  image_url:
    "[image omitted: the provider rejected this image; re-read the file for conversion instructions]",
  audio_url: "[audio omitted: dropped along with a rejected image; re-read the file to hear it]",
  video_url: "[video omitted: dropped along with a rejected image; re-read the file to view it]",
};
function isMedia(part) {
  return part.type in omittedMedia;
}
function limitMedia(messages, keep, labels = omittedMedia) {
  let r = messages.reduce((e, t) => e + t.content.filter(isMedia).length, 0);
  let i = Math.max(0, r - keep);
  return i === 0
    ? messages
    : messages.map((e) => {
        if (i === 0 || !e.content.some(isMedia)) return e;
        let t = e.content.map((e) =>
          i === 0 || !isMedia(e)
            ? e
            : (--i,
              {
                type: "text",
                text: labels[e.type],
              })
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
  tokenCountCoveredMessageCount = 0;
  openSteps = new Map();
  pendingToolResultIds = new Set();
  deferredMessages = [];
  constructor(messages = []) {
    this._history.push(...messages);
  }
  get history() {
    return this._history;
  }
  get tokenCount() {
    return this._tokenCount;
  }
  get tokenCountWithPending() {
    let e = this._history.slice(this.tokenCountCoveredMessageCount);
    return this._tokenCount + transcriptTokens(e);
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
    let t = fitUserMessages(userMessages(this._history));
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
    let a = record.tokensAfter ?? textTokens(i) + transcriptTokens(r);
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
    this._history = [...r, l];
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
        if (event.usage !== void 0) {
          let n = t === void 0 ? -1 : this._history.indexOf(t),
            r = n === -1 ? this._history.length : n + 1,
            i = totalTokens(event.usage);
          if (i > 0) this._tokenCount = i;
          else {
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
    if (!(this.pendingToolResultIds.size > 0 || this.deferredMessages.length === 0)) {
      {
        this.pushHistory(...this.deferredMessages);
        this.deferredMessages = [];
      }
    }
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
