import {Transcript} from "./transcript.mjs";
import {contextSummary, keepUserMessage, messageTokens, requestBudget, requestOverhead, transcriptTokens} from "./context.mjs";
import {ChatError, ErrorCode, chatError, isAbort} from "./errors.mjs";
import {generateReply} from "../models/stream.mjs";
import {completionBudget, withBudget} from "../models/budget.mjs";
import {providerAttempts, retryDelay, waitToRetry} from "../models/retry.mjs";
import {
  APIContextOverflowError, APIEmptyResponseError, APIModelUnavailableError,
  APIRequestTooLargeError, APIStatusError, isRetryableError, isMediaError,
} from "../models/errors.mjs";

// Keep manual instructions as literal text, including braces and markup.
const basePrompt = `You are about to run out of context. Write a first-person handoff note to
yourself so you can seamlessly continue this task after the earlier
conversation is cleared.

--- This message is a direct task, not part of the above conversation ---

Write the note as your own continuing train of thought — first person, present
tense, the way you would reason through the next move. Do not write a
third-party report about someone else's work, and do not impose rigid section
headings; let the shape follow the task. Write the note in the same language the
conversation has been using — do not switch to English just because these
instructions happen to be in English.

Make the note self-sufficient: the next turn will see only your most recent user
messages and this note — every assistant message, tool call, and tool result
above will be gone. In your own words, preserve what you genuinely need to
continue:

- What the latest request is actually asking for: your reading of its intent and
  any ambiguity you have already resolved — not a re-transcription, since what
  fits is kept verbatim in your most recent messages. But those kept messages are
  size-capped, so a long request is truncated there: if the latest request is
  large (a big paste or file), preserve the parts at risk of being dropped —
  above all the actual ask. If several requests are in play, say which one governs
  the next move, and re-quote any still-relevant earlier request that may have
  scrolled out of the kept messages.
- The instructions and constraints currently in force (user preferences,
  project rules, environment and tooling limits) — condensed to what still
  matters, keeping decisions you have already settled (what you chose and why)
  separate from questions still open, so you neither silently reopen a closed
  choice nor treat an undecided point as decided.
- What has actually been done, at high fidelity: keep the exact commands that
  were run, the exact file paths touched, and whether each succeeded or failed —
  and the results themselves, not just the commands: the concrete values
  returned, the key lines or error text, the schema or signature a lookup
  revealed, since re-running to recover them may be slow or impossible. Keep only
  the final working version of any code; drop intermediate attempts and
  already-resolved errors.
- What you still don't know: context the next step depends on that this
  conversation never established — files or paths referenced but not yet read,
  schemas or APIs assumed but unseen, questions the user has not answered. Name
  these gaps so the next turn goes and checks them instead of assuming.
- The forward plan — and this is the moment to invest in it. Right now you
  hold more context on this task than you ever will again; the next turn
  resumes with less, so the plan you commit here is the one it will follow.
  Give the exact next command or tool call, but don't stop at the next step:
  set out the remaining sequence to finish, the decisions you have already
  made for those upcoming steps (so the next turn doesn't reopen them), the
  obstacles or edge cases you can already foresee and how you mean to handle
  them, and any work you can commit to now — the exact patch, query, or shape
  of the final answer you already know you will produce. Anything you settle
  here is one less thing the next turn must rediscover. Include any required
  format for the final answer.

Your TODO list is re-attached automatically below this note from its live
source, so do not transcribe it — copying it wastes space and can contradict the
live version. What that list cannot hold is the reasoning between tasks — why one
was reordered or dropped, or a decision on one that constrains another — so
record that instead.

Be honest about uncertainty. If an earlier step claimed something was done but
was never verified (tests "passing", a fix "working", a file "created"), say so
plainly and treat it as unverified rather than fact — re-check before relying
on it.

Be concise, and keep the note proportional to the task: a long multi-step task
warrants detail, but a trivial or nearly finished exchange needs only a sentence
or two — do not pad it out. Include the critical data, identifiers, and
references needed to continue, and omit anything that does not change the next
move.

Respond with text only. Do not call any tools — you already have everything you
need in the conversation history.`;

export function compactionPrompt(instruction) {
  const text = instruction?.trim();
  return text ? basePrompt + "\n\n\nOptional user instruction:\n" + text : basePrompt;
}

// Some gateways return a generic HTTP 413 for both a large file and an
// overflowing transcript. Only infer context overflow above half the window.
const overflowRatio = 0.5;
// Reduce old context progressively on an oversized request. Each retry
// retains a smaller fraction, always starting with the most recent messages.
const keepFractions = [0.7, 0.5, 0.35];
// Truncated summaries are rebuilt from shorter history, not retransmitted.
// Preserve the existing five reductions and three overflow recoveries.
const maxReductions = 5;
const maxOverflows = 3;

function withoutToolDefinitions(messages) {
  const result = [];
  for (const item of messages) {
    // The original pending attachment stays in the transcript for the answer.
    // No need to send it to the summarizer as well.
    const message = item.content.some(part => part.currentAttachment)
      ? {...item, content:item.content.filter(part => !part.currentAttachment)}
      : item;
    if (message.origin?.kind === "system_trigger" && message.origin.name === "loadable-tools") continue;
    if (!message.tools?.length) {
      result.push(message);
    } else if (message.content.length || message.toolCalls.length) {
      const {tools, ...plain} = message;
      result.push(plain);
    }
  }
  return result;
}

function textOnly(messages) {
  const labels = {file:"[PDF]", image_url: "[image]", audio_url: "[audio]", video_url: "[video]"};
  let changed = false;
  const stripped = messages.map(message => {
    if (!message.content.some(part => labels[part.type])) return message;
    changed = true;
    const content = message.content.map(part => labels[part.type]
      ? {type: "text", text: part.fallback || labels[part.type]} : part);
    return {...message, content};
  });
  return changed ? stripped : messages;
}

function shorterHistory(messages, fraction) {
  let start = 1;
  if (fraction !== undefined) {
    let remaining = Math.floor(transcriptTokens(messages) * fraction);
    start = messages.length;
    while (start > 1) {
      remaining -= messageTokens(messages[start - 1]);
      if (remaining < 0) break;
      start--;
    }
  }
  while (messages[start]?.role === "tool") start++;
  return messages.slice(start);
}

class TruncatedSummary extends Error {}

function hasOutput(row) {
  return row.role === "tool" ||
    (row.role === "assistant" && (row.content.length || row.toolCalls?.length));
}

export class ChatCompactor {
  constructor(transcript, options) {
    this.transcript = transcript;
    this.options = options;
    this.overhead = requestOverhead(options.systemPrompt,options.loopTools);
    this.window = options.capability?.max_context_tokens ?? 0;
    this.lastSize = 0;
    this.overflows = 0;
  }

  budget(messages) {
    // A receipt already covers the prompt and schemas. A summary request
    // has its own projected history and always needs a fresh estimate.
    const inputs = !messages && this.transcript.lastReceipt
      ? {history:this.transcript.tokenCountWithPending}
      : {...this.overhead,history:transcriptTokens(messages ?? this.transcript.messages)};
    return requestBudget(inputs,this.window,this.options.capability?.maxOutputTokens);
  }

  estimateCurrentRequestTokens(messages) {
    return this.budget(messages).input;
  }

  hasEarlierWork() {
    // An empty assistant row is also appended at the start of a failed
    // request. Neither it nor the pending question can be summarized away.
    return this.transcript.history.some(hasOutput);
  }

  shouldRecoverFromContextOverflow(error, size = this.estimateCurrentRequestTokens()) {
    return error instanceof APIContextOverflowError ||
      (error instanceof APIStatusError && error.statusCode === 413 &&
       this.window > 0 && size >= this.window * overflowRatio);
  }

  observeContextOverflow(size) {
    if (!Number.isFinite(size) || size <= 0) return;
    const observed = Math.max(1, size - requestBudget({},size,this.options.capability?.maxOutputTokens).reserve);
    this.window = this.window > 0 ? Math.min(this.window, observed) : observed;
  }

  async handleOverflowError(signal, error) {
    if (!this.hasEarlierWork()) throw error;
    if (++this.overflows > maxOverflows) {
      throw new ChatError(ErrorCode.CONTEXT_OVERFLOW,
        "Compaction failed to bring the context under the model window after " + maxOverflows + " attempts.",
        {cause: error});
    }
    await this.compact(signal,undefined,true);
  }

  async beforeStep(signal) {
    if (this.window <= 0 || !this.hasEarlierWork()) return;
    const {input,nearLimit} = this.budget();
    if (nearLimit && input > this.lastSize) await this.compact(signal,undefined,true);
  }

  afterStep() {
    this.overflows = 0;
  }

  async compact(signal, instruction, automatic = false) {
    signal?.throwIfAborted();
    const snapshot = [...this.transcript.history];
    if (!snapshot.length) throw new ChatError(ErrorCode.COMPACTION_UNABLE, "No messages to compact in current history.");
    const tokensBefore = transcriptTokens(snapshot);
    // Before the first answer, the pending input belongs only in the next
    // request. Keep it after the summary so it remains an editable turn.
    const question = snapshot.findLastIndex(keepUserMessage);
    const pendingQuestion = automatic && question > snapshot.findLastIndex(hasOutput);
    const earlier = pendingQuestion ? snapshot.slice(0,question) : snapshot;
    let result;
    try {
      result = await this.summarize(earlier, instruction, signal);
    } catch (error) {
      if (isAbort(error)) throw error;
      if (error instanceof APIStatusError && error.statusCode === 404) {
        throw new APIModelUnavailableError(error.message, error.requestId, this.options.model ?? this.options.provider.modelName);
      }
      const details = chatError(error);
      throw new ChatError(ErrorCode.COMPACTION_FAILED, String(error), {cause: error, details});
    }
    signal?.throwIfAborted();
    // New user messages are preserved by applyCompaction. A changed prefix or
    // a new assistant response means the summary was made for another state.
    const current = this.transcript.history;
    if (snapshot.some((message, index) => message !== current[index]) ||
        !current.slice(snapshot.length).every(keepUserMessage)) {
      throw new DOMException("Compaction cancelled.", "AbortError");
    }
    const {contextSummary: savedSummary, ...record} = this.transcript.applyCompaction({
      summary: result.summary, contextSummary: contextSummary(result.summary),
      compactedCount: earlier.length, tokensBefore, droppedCount: result.dropped || undefined,
      ...(pendingQuestion && {pendingQuestion:true}),
    });
    this.lastSize = this.estimateCurrentRequestTokens();
    this.options.onCompaction?.(record);
    return record;
  }

  async summarize(snapshot, instruction, signal) {
    const {provider, capability, systemPrompt, loopTools, canRetry} = this.options;
    const contextSize = capability?.max_context_tokens ?? 0;
    // A model's output ceiling and its total context window are distinct.
    // Keep the previous 128k summary fallback only for unknown output limits.
    const maxOutputSize = capability?.maxOutputTokens ??
      (contextSize > 0 ? Math.min(contextSize, 128 * 1024) : undefined);
    const budget = completionBudget({maxOutputSize});
    const prompt = {role: "user", content: [{type: "text", text: compactionPrompt(instruction)}], toolCalls: []};
    let history = withoutToolDefinitions(snapshot);
    let dropped = 0, resized = 0, truncated = 0, attempt = 1;
    let mediaRemoved = false;
    for (;;) {
      const messages = this.transcript.project(history, {synthesizeMissing: true, dropOrphanResults: true});
      messages.push(prompt);
      try {
        const usedContextTokens = this.estimateCurrentRequestTokens(messages);
        const model = withBudget({provider, capability, budget, usedContextTokens});
        const reply = await generateReply(model, systemPrompt, [...loopTools], messages, undefined, {
          signal, onUnfinishedUsage:this.options.onSummaryUsage,
        });
        this.options.onSummaryUsage?.(reply.usage);
        if (reply.finishReason === "truncated") {
          throw new TruncatedSummary("Compaction response was truncated before producing a complete summary.");
        }
        const summary = reply.message.content.filter(part => part.type === "text").map(part => part.text).join("");
        if (!summary.trim()) throw new APIEmptyResponseError("The compaction response did not contain a non-empty summary.");
        return {summary, dropped};
      } catch (error) {
        const oversized = error instanceof APIRequestTooLargeError;
        if (!mediaRemoved && (oversized || isMediaError(error))) {
          mediaRemoved = true;
          const stripped = textOnly(history);
          if (stripped !== history) {
            history = stripped;
            attempt = 1;
            continue;
          }
        }
        const size = this.estimateCurrentRequestTokens(messages);
        const overflow = this.shouldRecoverFromContextOverflow(error, size);
        if (overflow) this.observeContextOverflow(size);
        const previous = history.length;
        if ((overflow || oversized) && previous > 1) {
          if (resized >= keepFractions.length) throw error;
          history = shorterHistory(history, keepFractions[resized++]);
        } else if ((error instanceof TruncatedSummary || error instanceof APIEmptyResponseError) && previous > 1) {
          if (++truncated > maxReductions) throw error;
          history = shorterHistory(history);
        } else {
          if (!isRetryableError(error, canRetry) || attempt >= providerAttempts) throw error;
          await waitToRetry(retryDelay(attempt++, error), signal);
          continue;
        }
        dropped += previous - history.length;
        attempt = 1;
      }
    }
  }
}

export function compactChat(options) {
  const compactor = new ChatCompactor(new Transcript(options.messages), options);
  return compactor.compact(options.signal, options.instruction);
}
