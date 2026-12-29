// These tools present user-facing content inline. They do not read pages,
// operate tabs, run commands or grant access to other features.
function kiCardSpecs() {
  const text = { type: "string" }, texts = { type: "array", items: text };
  const object = (properties, required = Object.keys(properties)) =>
    ({ type: "object", properties, required, additionalProperties: false });
  const rows = { type: "array", items: { type: "array", items: {
    anyOf: ["string", "number", "boolean", "null"].map(type => ({ type })),
  } } };
  const spec = (name, description, parameters) => ({ name, description, parameters });
  const question = object({ question: text, options: texts }, ["question"]);
  const passage = object({ title: text, url: {type:"string", description:"Put the supplied source link here, separate from its title."},
    quote: {type:"string", description:"Verbatim excerpt without any surrounding quotation marks used as delimiters."}, note: text }, ["title", "quote"]);
  return [
    spec("ask_user", "Ask in chat and wait. Supply options for clickable choices or a single questions array for a form with all requested decisions.",
      object({ question: text, options: texts, questions: { type: "array", description: "One form with all requested decisions.", minItems: 1, items: question } }, [])),
    spec("present_table", "Show a searchable, sortable table with a built-in Download CSV button. Put cells in column order.",
      object({ title: text, columns: texts, rows, columnTypes: { type:"array", items: {type:"string", enum:["text","number","auto"]} } }, ["title","columns","rows"])),
    spec("create_document", "Create an editable draft the user can save locally, leaving blanks for missing optional details. To print existing work together use prepare_packet alone.",
      object({ title: text, text })),
    spec("compare_drafts", "Highlight exactly what changed between two supplied versions of the same writing, even a single sentence. Preserve the old and new text verbatim.",
      object({ title: text, before: text, after: text, beforeLabel: text, afterLabel: text }, ["title", "before", "after"])),
    spec("propose_revision", "Propose an edit the user can accept or reject. Copy documentId and baseRevision from the latest shared attachment and preserve unchanged lines in both drafts.",
      object({ title: text, documentId: text, baseRevision: { type:"integer", minimum:0 },
        before:{type:"string", description:"Full shared text, verbatim, without the documentId and baseRevision header."},
        after:{type:"string", description:"Full replacement text including unchanged lines."}, explanation:text },
        ["title","documentId","baseRevision","before","after"])),
    spec("compare_passages", "Highlight differences between excerpts from distinct sources side by side with attribution. Use compare_drafts for old and new versions of the same text.",
      object({ title:text, passages:{type:"array",minItems:2,items:passage} })),
    spec("reading_outline", "Outline a supplied reading in order. Give each section a summary and a verbatim quote when available, with its source link.",
      object({ title:text, url:{ type:"string", description:"Shared article URL for sections without a separate URL." },
        sections:{type:"array",items:object({title:text,summary:text,quote:text,url:text},["title","summary"])} }, ["title","sections"])),
    spec("prepare_packet", "Open the review checklist for a printable HTML download of existing chat items. Pass their exact titles and let the user choose what to download in the card.",
      object({ title:text, items:texts },["title"])),
    spec("present_chart", "Show numeric comparisons or trends with inspectable points and a built-in data table. Use one value per label and avoid a duplicate table.",
      object({ title: text, type: { type: "string", enum: ["bar", "line"] }, labels: texts, unit: text,
        series: { type: "array", items: object({ name: text, values: { type: "array", items: { type: "number" } } }) },
      }, ["title", "type", "labels", "series"])),
    spec("show_sources", "Present supplied facts as clickable citations with quotes. Use the links and exact supporting words already in the conversation.",
      object({ title: text, sources: { type: "array", items: object({ title: text,
        url: {type:"string",description:"Copy the supplied link exactly, including https, path, query and fragment."}, claim: text, quote: text }, ["title","url","claim"]) } })),
    spec("read_aloud", "Add a Play button in chat so the user can listen to the supplied text. The player works locally.",
      object({ title: text, text })),
  ];
}

const kiCardDefinitions = kiCardSpecs();
const kiOpenQuestions = new Map();
async function kiClearWriting(chat) {
  const keys = (await chrome.storage.local.getKeys()).filter(key => ["ki_writing:", "ki_writing_meta:"].some(prefix => key.startsWith(prefix + chat + ":")));
  if (keys.length) await chrome.storage.local.remove(keys);
  const temporary = (await chrome.storage.session.getKeys()).filter(key =>
    ["ki_table:", "ki_chart:", "ki_writing_draft:"].some(prefix => key.startsWith(prefix + chat + ":")));
  if (temporary.length) await chrome.storage.session.remove(temporary);
}
function kiCardResult(value, isError = false) {
  return { output: JSON.stringify(value), isError };
}

// The provider's ordered receipts can wait behind an unanswered question.
// Notify the panel only after validation and approval. This live marker
// carries no card data and never enters the provider or saved transcript.
function kiShowReadyCard(session, toolCallId) {
  const chat = typeof UI !== "undefined" && UI.get(session);
  if (chat && !chat.discarded) Q(chat,{type:"ki_card_ready",toolCallId});
}

function kiAskInChat(session, toolCallId, signal, count) {
  const key = JSON.stringify([session, toolCallId]);
  if (!toolCallId || kiOpenQuestions.has(key)) return kiCardResult({ error: "Question unavailable." }, true);
  return new Promise(resolve => {
    const stop = () => finish({ cancelled: true });
    function finish(result) {
      signal?.removeEventListener("abort", stop);
      kiOpenQuestions.delete(key);
      globalThis.chrome?.storage.session.remove("ki_answer:" + key).catch(() => {});
      resolve(kiCardResult(result));
    }
    kiOpenQuestions.set(key, { finish, count });
    if (signal?.aborted) stop();
    else {
      signal?.addEventListener("abort", stop, { once: true });
      kiShowReadyCard(session,toolCallId);
    }
  });
}

function kiAnswerInChat(request) {
  const pending = kiOpenQuestions.get(JSON.stringify([request.chat, request.call]));
  if (!pending) return { error: "closed" };
  const { finish, count } = pending;
  if (request.skip === true) finish({ skipped: true });
  else if (count) {
    if (!Array.isArray(request.answers) || request.answers.length !== count ||
        !request.answers.every(answer => typeof answer === "string" && answer.trim())) return { error: "empty" };
    finish({ answers: request.answers.map(answer => answer.trim()) });
  }
  else if (typeof request.answer === "string" && request.answer.trim()) finish({ answer: request.answer.trim() });
  else return { error: "empty" };
  return { success: true };
}

// The browser prompt otherwise sends some models looking for the requested
// UI on the active page. Only name choices the current chat can actually use.
function kiPresentationPrompt(session) {
  const tools = kiPresentationTools("main", session);
  if (!tools.length) return "";
  const offered = new Set(kiPolicyTools(tools, session).map(tool => tool.name));
  if (!offered.size) return "";
  const uses = {
    ask_user: "forms and necessary choices", read_aloud: "playback",
    propose_revision: "reviewable edits to a shared document",
    compare_drafts: "old and new versions of one text", compare_passages: "differences between sources",
    show_sources: "supplied citations", prepare_packet: "a printable bundle and its checklist",
  };
  const hints = Object.entries(uses).filter(([name]) => offered.has(name))
    .map(([name, use]) => name + " for " + use);
  return "\n\nKeep self-contained requests in chat. Answer simple questions directly. For diagrams use fenced mermaid blocks. For interactive output use one matching chat tool per item without inspecting tabs, fetching links or saving extra files." +
    (hints.length ? " Use " + hints.join(", ") + "." : "");
}

function kiPresentationChat(role, session) {
  if (role !== "main" || !session) return false;
  const context = kiContextFor(session);
  return !context.tools.groups.ptk && context.profile.id !== "bugbounty";
}
function kiPresentationTools(role, session) {
  if (!kiPresentationChat(role,session)) return [];
  return kiCardDefinitions.map(spec => ({
    ...spec,
    kiPolicyMeta: { id: "presentation:" + spec.name, group: "presentation", family: "presentation",
      name: spec.name, label: kiCardLabels[spec.name][0], description: spec.description, defaultAsk: false },
    resolveExecution(args) {
      // Passive cards only acknowledge their own content. The transcript
      // commits results in call order, even when they finish independently.
      return { approvalRule: "allow", ...(spec.name === "ask_user" ? {} : {accesses:[]}), async execute({ signal, toolCallId }) {
        const error = kiCardIssue(spec.name, args);
        if (error) return kiCardResult({ error, retryable: false, recovery: "Correct the supplied content. " + error }, true);
        if (spec.name === "ask_user") return kiAskInChat(session, toolCallId, signal, args.questions?.length);
        if (!signal?.aborted) kiShowReadyCard(session,toolCallId);
        if (spec.name === "create_document") return kiCardResult({ presented: spec.name, title: args.title, documentId: toolCallId, baseRevision: 0 });
        // The original arguments are part of the transcript. Don't echo a
        // large document, table or chart into the provider's tool result.
        const result = { presented: spec.name, title: args.title };
        if (spec.name === "present_table") result.detailHint = "The user can sort, filter and download CSV from this table. No separate file is needed.";
        if (spec.name === "show_sources") result.detailHint = "The citations are displayed. This completes the citation request.";
        if (spec.name === "prepare_packet") result.detailHint = "The user can review the checklist and download HTML from this card.";
        return kiCardResult(result);
      } };
    },
  }));
}
