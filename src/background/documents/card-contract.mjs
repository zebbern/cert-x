// Share shape checks between the provider-facing calls and the local reader.
// A malformed or older tool record should never take down the conversation.
export const kiDialogNote = "Browser dialog interrupted the page.";
export const kiCardLabels = {
  ask_user: ["Question", "问题"],
  present_table: ["Table", "表格"],
  create_document: ["Document", "文档"],
  compare_drafts: ["Comparison", "对比"],
  propose_revision: ["Proposed revision", "修订建议"],
  compare_passages: ["Passages", "段落对比"],
  reading_outline: ["Reading outline", "阅读提纲"],
  prepare_packet: ["Export packet", "导出资料包"],
  present_chart: ["Chart", "图表"],
  show_sources: ["Sources", "来源"],
  read_aloud: ["Read aloud", "朗读"],
};

export function kiCardIssue(name, data) {
  const text = s => typeof s === "string" && !!s.trim();
  const list = a => Array.isArray(a) && a.length > 0;
  const validLink = raw => {
    if (!text(raw)) return false;
    try {
      const url = new URL(raw);
      return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password;
    } catch { return false; }
  };
  if (!Object.hasOwn(kiCardLabels, name)) return "Unknown presentation.";
  if (!data || typeof data !== "object" || Array.isArray(data)) return "Supply an object.";
  if (name === "ask_user") {
    const group = data.questions === undefined ? [data] : data.questions;
    if (data.questions !== undefined && (data.question !== undefined || data.options !== undefined)) return "Supply either a question or a group.";
    const choicesOnly = data.questions === undefined && data.question === undefined &&
      Array.isArray(data.options) && data.options.length >= 2;
    if (data.questions === undefined && !text(data.question) && Array.isArray(data.options) && data.options.length === 1)
      return 'Send a question and a separate entry per choice in options, for example {"question":"Which one?","options":["First","Second"]}. Use the original choice labels.';
    if (!choicesOnly && (!list(group) || !group.every(item=>text(item?.question)))) return "Provide a question.";
    for (const { options } of group) {
      if (options !== undefined && (!Array.isArray(options) || !options.every(text)
        || new Set(options.map(s => s.trim())).size !== options.length)) return "Use distinct text options.";
    }
    return null;
  }
  if (!text(data.title)) return "Include a short title.";
  switch (name) {
    case "present_table":
      if (!list(data.columns) || !data.columns.every(text)) return "Provide nonempty column names.";
      if (data.columnTypes !== undefined && (!list(data.columnTypes) || data.columnTypes.length !== data.columns.length ||
          !data.columnTypes.every(type=>["number","text","auto"].includes(type)))) return "Supply one number, text or auto type per column.";
      if (!Array.isArray(data.rows) || !data.rows.every(row => Array.isArray(row) && row.length === data.columns.length &&
        row.every(cell => cell === null || typeof cell === "boolean" || typeof cell === "string" || Number.isFinite(cell)))) {
        return "Supply one text, number, boolean or null cell per column in every row.";
      }
      break;
    case "create_document":
    case "read_aloud":
      if (!text(data.text)) return "Supply the complete text.";
      break;
    case "propose_revision":
      if (!text(data.documentId) || !Number.isSafeInteger(data.baseRevision) || data.baseRevision < 0 ||
          (data.explanation !== undefined && !text(data.explanation))) return "Use the shared document ID and revision.";
      // falls through
    case "compare_drafts":
      if (typeof data.before !== "string" || typeof data.after !== "string" ||
          !(text(data.before) || text(data.after))) return "Provide before and after text.";
      if ([data.beforeLabel, data.afterLabel].some(label => label !== undefined && !text(label))) return "Use text for draft labels.";
      break;
    case "present_chart":
      if (!["bar", "line"].includes(data.type)) return "Choose bar or line.";
      if (!list(data.labels) || !data.labels.every(text)) return "Supply text labels.";
      if (!list(data.series) || !data.series.every(s => text(s?.name) && Array.isArray(s.values) &&
        s.values.length === data.labels.length && s.values.every(Number.isFinite))) return "Each named series needs one finite number per label.";
      if (data.unit !== undefined && typeof data.unit !== "string") return "Use text for the unit.";
      break;
    case "prepare_packet":
      if (data.items !== undefined && (!Array.isArray(data.items) || !data.items.every(text))) return "List the titles of items in this conversation.";
      break;
    case "reading_outline":
    case "compare_passages":
    case "show_sources": {
      const items = name === "show_sources" ? data.sources : name === "reading_outline" ? data.sections : data.passages;
      if (!list(items) || (name === "compare_passages" && items.length < 2)) return "Provide the requested sections or passages.";
      if (name === "reading_outline" && data.url !== undefined && !validLink(data.url)) return "Supply a valid article URL.";
      for (const source of items) {
        const description = name === "show_sources" ? "claim" : name === "reading_outline" ? "summary" : "quote";
        if (!text(source?.title) || !text(source[description]) || (source.quote !== undefined && !text(source.quote)) ||
            (source.note !== undefined && !text(source.note))) return "Provide text for each title and " + description + ".";
        if (name !== "show_sources" && source.url === undefined) continue;
        if (!validLink(source.url)) return "Use a complete public HTTP or HTTPS URL without login details.";
      }
      break;
    }
  }
  return null;
}
