const tokenCache = new WeakMap();
function textTokens(text) {
  let t = 0;
  let n = 0;
  for (let r of text)
    if (r.codePointAt(0) <= 127) {
      t++;
    } else {
      n++;
    }
  return Math.ceil(t / 4) + n;
}
function transcriptTokens(messages) {
  let t = 0;
  for (let n of messages) t += messageTokens(n);
  return t;
}
function toolTokens(tools) {
  let t = 0;
  for (let n of tools) {
    t += textTokens(n.name);
    t += textTokens(n.description);
    t += textTokens(JSON.stringify(n.parameters));
  }
  return t;
}
function messageTokens(message) {
  let t = tokenCache.get(message);
  if (t !== undefined) return t;
  let n = textTokens(message.role);
  n += contentTokens(message.content);
  if (message.toolCalls !== void 0)
    for (let t of message.toolCalls)
      ((n += textTokens(t.name)), (n += textTokens(JSON.stringify(t.arguments))));
  if (message.tools !== undefined) {
    n += toolTokens(message.tools);
  }
  tokenCache.set(message, n);
  return n;
}
function contentTokens(content) {
  let t = 0;
  for (let n of content) t += partTokens(n);
  return t;
}
const mediaEstimate = 2e3;
function partTokens(part) {
  switch (part.type) {
    case "text":
      return textTokens(part.text);
    case "think":
      return textTokens(part.think);
    case "image_url":
    case "audio_url":
    case "video_url":
      return mediaEstimate;
    default:
      return 0;
  }
}
const summaryPrefix = `The conversation so far has been compacted to free up context. What follows is your own working summary of this task — use it to continue your train of thought rather than starting over. Treat it as notes, not proof: where it says a step was done, tests passed, or a fix worked, verify that yourself before relying on it. Any user messages earlier in this context are preserved verbatim from the compacted conversation; where a system-reminder note among them marks an omitted middle section, the user messages it replaced are covered by this summary.`;
const userMessageBudget = 2e4;
const firstMessagesBudget = 2e3;
const elisionMarker = "compaction_elision";
function retention(origin) {
  if (origin === undefined) return "keep";
  switch (origin.kind) {
    case "user":
      return "keep";
    case "skill_activation":
    case "plugin_command":
      return origin.trigger === "user-slash" ? "keep" : "drop";
    case "injection":
    case "shell_command":
    case "compaction_summary":
    case "system_trigger":
    case "background_task":
    case "cron_job":
    case "cron_missed":
    case "hook_result":
    case "retry":
      return "drop";
    default:
      return "drop";
  }
}
function plainText(content) {
  let t = "";
  for (let n of content)
    if (n.type === "text") {
      t += n.text;
    }
  return t;
}
function isSummary(message) {
  return message.origin?.kind === "compaction_summary";
}
function keepUserMessage(message) {
  return message.role === "user" && retention(message.origin) === "keep";
}
function userMessages(messages) {
  return messages.filter((e) => keepUserMessage(e) && !isSummary(e));
}
function prefixWithinBudget(text, budget) {
  if (budget <= 0) return "";
  let n = 0;
  let r = 0;
  let i = 0;
  for (let a of text) {
    if (a.codePointAt(0) <= 127) {
      n++;
    } else {
      r++;
    }
    if (Math.ceil(n / 4) + r > budget) break;
    i += a.length;
  }
  return text.slice(0, i);
}
function suffixWithinBudget(text, budget) {
  if (budget <= 0) return "";
  let n = 0;
  let r = 0;
  let i = text.length;
  for (let a = text.length - 1; a >= 0; a--) {
    let o = false;
    let s = text.charCodeAt(a);
    if (s >= 56320 && s <= 57343 && a > 0) {
      let t = text.charCodeAt(a - 1);
      if (t >= 55296 && t <= 56319) {
        a--;
      }
    } else o = s <= 127;
    if (o) {
      n++;
    } else {
      r++;
    }
    if (Math.ceil(n / 4) + r > budget) break;
    i = a;
  }
  return text.slice(i);
}
function excerpt(message, text) {
  return {
    ...message,
    content: [
      {
        type: "text",
        text: text,
      },
    ],
    toolCalls: [],
  };
}
function prefixMessage(message, budget) {
  return excerpt(message, prefixWithinBudget(plainText(message.content), budget));
}
function fitUserMessages(messages, budget = userMessageBudget, headBudget = firstMessagesBudget) {
  let r = 0;
  for (let t of messages) r += messageTokens(t);
  if (r <= budget)
    return {
      head: [],
      tail: [...messages],
      elided: false,
      omittedTokens: 0,
    };
  let i = Math.min(Math.max(headBudget, 0), budget);
  let a = budget - i;
  let o = [];
  let s = a;
  let c = messages.length;
  let l = null;
  for (let t = messages.length - 1; t >= 0 && s > 0; t--) {
    let n = messages[t];
    let r = messageTokens(n);
    if (r <= s) {
      o.push(n);
      s -= r;
      c = t;
      continue;
    }
    let i = plainText(n.content);
    let a = suffixWithinBudget(i, s);
    o.push(excerpt(n, a));
    c = t;
    let u = i.slice(0, i.length - a.length);
    if (u.length > 0) {
      l = excerpt(n, u);
    }
    break;
  }
  o.reverse();
  let u = messages.slice(0, c);
  if (l !== null) {
    u.push(l);
  }
  let d = [];
  let f = i;
  for (let e of u) {
    if (f <= 0) break;
    let t = messageTokens(e);
    if (t <= f) {
      d.push(e);
      f -= t;
      continue;
    }
    d.push(prefixMessage(e, f));
    break;
  }
  let p = 0;
  for (let e of d) p += messageTokens(e);
  for (let e of o) p += messageTokens(e);
  return {
    head: d,
    tail: o,
    elided: true,
    omittedTokens: Math.max(0, r - p),
  };
}
function omissionNotice(omittedTokens) {
  return [
    "<system-reminder>",
    `Some of this conversation's user messages were omitted here during compaction: the messages above this note are the oldest user input, the messages below are the most recent, and roughly ${String(omittedTokens)} tokens in between were dropped. The omitted content is covered by the compaction summary at the end of the conversation.`,
    "</system-reminder>",
  ].join(`
`);
}
function contextSummary(summary) {
  let t = summary.trim();
  return `${summaryPrefix}\n${t.length > 0 ? t : "(no summary available)"}`;
}

export {textTokens, transcriptTokens, toolTokens, messageTokens, elisionMarker, keepUserMessage, userMessages, fitUserMessages, omissionNotice, contextSummary};
