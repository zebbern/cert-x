import {withReplyUsage} from "../models/usage.mjs";
import {translate} from "../../pages/i18n/language.mjs";

export function insertCompaction(items, action) {
  const {id,summary,tokensBefore,tokensAfter,compactedCount,automatic} = action;
  const note = {kind:"compaction",id,summary,tokensBefore,tokensAfter,compactedCount,automatic};
  const index = action.pendingQuestion ? items.findLastIndex(item=>item.kind === "user") : -1;
  return index < 0 ? [...items,note] : items.toSpliced(index,0,note);
}

const warnings = {
  max_tokens: "run.truncatedLength",
  filtered: "run.filtered",
  paused: "run.endedAbnormally",
  unknown: "run.endedAbnormally",
};

// The worker, panel and history replay all receive the same step.end.
// Derive the warning from that record even when no panel was open.
export function finishReply(items, event, language, child = false) {
  const {uuid, finishReason} = event;
  let answer;
  const rows = items.map(row => {
    if (row.kind !== "assistant" && row.kind !== "reasoning") return row;
    if (row.stepUuid !== uuid && !(row.streaming && !row.stepUuid)) return row;
    if (row.kind === "assistant" && row.text.trim()) answer = row.id;
    return {...row,streaming:false,stepUuid:uuid,finishReason};
  });
  const finished = withReplyUsage(rows,event);
  const key = warnings[finishReason];
  if (child || !key) return finished;
  return [...finished,{
    kind:"notice", id:"finish-"+uuid, level:"warn", finishReason,
    text:translate(language,key,{reason:event.rawFinishReason ?? finishReason}),
    ...(answer && finishReason === "max_tokens" && {action:"continueReply"}),
  }];
}
