function kiCardRow(item) {
  if (item.kind === "tool" && item.kiDialog) return {...item,kind:"browser-dialog"};
  // Leave unknown, incomplete and failed tool records on the normal timeline.
  if (item.kind !== "tool" || !Object.hasOwn(kiCardLabels, item.name) || item.isError) return item;
  if (item.status !== "success" && !(item.status === "running" && item.kiCardReady === true)) return item;
  if (kiCardIssue(item.name, item.args)) return item;
  return { ...item, kind: "chat-card" };
}

function kiPendingQuestion(items) {
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];
    if (item.kind === "user") break;
    if (item.kind === "tool" && item.name === "ask_user" && item.status === "running" && kiCardRow(item).kind === "chat-card") return item;
  }
  return null;
}

function kiQuestionForm(item) {
  return [...document.querySelectorAll(".ki-question")].find(form => form.dataset.question === item.id);
}

function kiReviewQuestion(item) {
  const form = kiQuestionForm(item);
  if (!form) return;
  const target = form.querySelector("[data-unanswered] input") || form.querySelector("input:checked") || form.querySelector("input");
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: "center" });
}

function KiQuestionComposer({ item, text, lang, change, queue, canAnswer, canQueue }) {
  const zh = lang === "zh-CN";
  function transfer() {
    const form = kiQuestionForm(item);
    if (!form) return;
    const event = new CustomEvent("ki-use-answer", { detail: text, cancelable: true });
    if (!form.dispatchEvent(event)) change("", 0);
  }
  return A.jsxs("div", { className: "ki-question-options", children: [
    canAnswer ? A.jsx("button", { type: "button", onClick: transfer, children: zh ? "用作回答" : "Use as answer" })
      : A.jsx("span", { children: zh ? "回答仅支持文字" : "Answers use plain text only" }),
    A.jsx("button", { type: "button", disabled: !canQueue, onClick: queue, children: zh ? "另行排队" : "Queue separately" }),
  ] });
}

function KiChatQuestion({ data, item, chat, lang }) {
  const zh = lang === "zh-CN";
  const questions = data.questions || [data];
  if (item.status === "running") return A.jsx(KiQuestionForm, { data, item, chat, lang, questions });
  let result;
  try { result = JSON.parse(item.output); } catch {}
  const answers = result?.answers || [result?.answer];
  if (result?.skipped || !Array.isArray(answers) || answers.length !== questions.length || !answers.every(answer => typeof answer === "string")) {
    return A.jsx("p", { className: "ki-question-result", children: result?.skipped
      ? (zh ? "已跳过" : "Skipped") : (zh ? "问题已关闭" : "Question closed") });
  }
  return questions.map((question, i) => A.jsxs("p", { className: "ki-question-result", dir: "auto", children: [
    i > 0 && A.jsx("strong", { children: question.question }),
    (zh ? "你的回答 · " : "Your answer · ") + answers[i],
  ] }, i));
}

function KiQuestionForm({ data, item, chat, lang, questions }) {
  const zh = lang === "zh-CN", form = _.useRef(null), touched = _.useRef(false);
  const key = "ki_answer:" + JSON.stringify([chat, item.toolCallId]);
  // null means no selection yet, "" selects Other, and text always belongs
  // to Other. Tabbing past a selected option must not switch the answer.
  const [drafts, setDrafts] = _.useState(() => questions.map(() => ({ choice: null, text: "" })));
  const [sending, setSending] = _.useState(false), [error, setError] = _.useState("");
  const answers = drafts.map(draft => draft.choice || draft.text.trim());
  _.useEffect(() => {
    let live = true;
    chrome.storage.session.get(key).then(values => {
      const saved = values[key];
      if (!live || touched.current || !Array.isArray(saved) || saved.length !== questions.length) return;
      setDrafts(saved.map((draft, i) => ({
        choice: draft.choice === "" || questions[i].options?.includes(draft.choice) ? draft.choice : null,
        text: typeof draft.text === "string" ? draft.text : "",
      })));
    }).catch(() => {});
    return () => { live = false; };
  }, [key]);
  function update(index, patch) {
    touched.current = true;
    const next = drafts.map((row, i) => i === index ? { ...row, ...patch } : row);
    setDrafts(next);
    setError("");
    chrome.storage.session.set({ [key]: next }).catch(() =>
      setError(zh ? "无法保留未提交的回答。" : "Couldn’t keep this answer across a reload."));
  }
  _.useLayoutEffect(() => {
    const node = form.current;
    function transfer(event) {
      if (sending) return;
      const i = answers.findIndex(value => !value);
      if (i < 0) {
        setError(zh ? "请先清空要替换的回答。" : "Clear an answer before replacing it. Your message is still in the composer.");
        kiReviewQuestion(item);
        return;
      }
      update(i, { choice: "", text: event.detail });
      event.preventDefault();
      const field = node.querySelectorAll('input[type="text"]')[i];
      field.focus({ preventScroll: true });
      field.scrollIntoView({ block: "center" });
    }
    node.addEventListener("ki-use-answer", transfer);
    return () => node.removeEventListener("ki-use-answer", transfer);
  });
  async function send(skip) {
    if (sending || (!skip && !answers.every(Boolean))) return;
    setSending(true); setError("");
    try {
      const response = await chrome.runtime.sendMessage({ type: "KI_CHAT_CHOICE", chat, call: item.toolCallId,
        ...(skip ? { skip: true } : data.questions ? { answers } : { answer: answers[0] }) });
      if (response?.success !== true) throw Error(response?.error || "failed");
      void chrome.storage.session.remove(key).catch(() => {});
    } catch (err) {
      setError(err.message === "closed" ? (zh ? "问题已关闭。" : "This question is closed.")
        : zh ? "无法发送回答，请重试。" : "Couldn’t submit. Try again.");
      setSending(err.message === "closed");
    }
  }
  return A.jsxs("form", { className: "ki-question", ref: form, "data-question": item.id, onSubmit: event => {
    event.preventDefault(); event.stopPropagation(); void send(false);
  }, onKeyDown: event => event.stopPropagation(), children: [
    ...questions.map((question, i) => {
      const draft = drafts[i], name = "answer-" + i;
      const own = zh ? "你的回答" : "Your answer";
      return A.jsxs("fieldset", { disabled: sending, "aria-label": question.question, "data-unanswered": !answers[i] || undefined, children: [
        i > 0 && A.jsx("legend", { dir: "auto", children: question.question }),
        ...(question.options || []).map(option => A.jsxs("label", { children: [
          A.jsx("input", { type: "radio", name, checked: draft.choice === option,
            onChange: () => update(i, { choice: option }) }),
          A.jsx("span", { dir: "auto", children: option }),
        ] }, option)),
        A.jsxs("div", { className: "ki-question-other", children: [
          !!question.options?.length && A.jsx("input", { type: "radio", name, "aria-label": zh ? "其他" : "Other",
            checked: draft.choice === "", onChange: event => {
              update(i, { choice: "" }); event.currentTarget.nextElementSibling.focus();
            } }),
          A.jsx("input", { type: "text", dir: "auto", autoComplete: "off", "aria-label": own,
            placeholder: question.options?.length ? (zh ? "或输入其他回答" : "Or type another answer") : (zh ? "输入你的回答" : "Type your answer"),
            value: draft.text, tabIndex: draft.choice ? -1 : 0, onClick: () => { if (draft.choice) update(i, { choice: "" }); },
            onChange: event => update(i, { choice: "", text: event.target.value }) }),
        ] }),
      ] }, i);
    }),
    error && A.jsx("span", { role: "alert", children: error }),
    A.jsxs("div", { className: "ki-question-actions", children: [
      A.jsx("span", { children: zh ? "回答将发送给模型" : "Shared with the model" }),
      A.jsx("button", { type: "button", disabled: sending, onClick: () => send(true), children: zh ? "跳过" : "Skip" }),
      A.jsx("button", { type: "submit", disabled: sending || !answers.every(Boolean), children: zh ? "发送回答" : "Send answer" }),
    ] }),
  ] });
}

// Some models send just the requested buttons. Give the card, fieldset and
// printable packet the same label without changing the model's arguments.
function kiCardData(item, lang) {
  const data = item.args;
  return item.name === "ask_user" && !data.question && !data.questions
    ? { ...data, question: lang === "zh-CN" ? "请选择一项" : "Choose an option" }
    : data;
}

// Only a proved same-response duplicate starts folded. Keep both cards mounted
// under their original IDs so each retains its own filters and packet entry.
function kiTableRepeatsChart(item, timeline, lang) {
  if (item.name !== "present_table" || !item.kiResponseId || item.args.columnTypes) return false;
  const index = timeline.findIndex(row => row.id === item.id);
  let start = index - 1;
  while (start >= 0 && timeline[start].kind !== "user") start--;
  const prompt = timeline[start]?.text;
  // Prefer leaving an extra view open if the request isn't clearly about a plot.
  if (!prompt || !/\b(charts?|plots?|graphs?)\b|图表|折线图|柱状图/i.test(prompt) ||
      /\b(tables?|csv|grids?|spreadsheets?|excel|xlsx|tabular|columns?|rows?|lists?|downloads?|export|both|separate|separately)\b|表格|电子表|数据表|导出|下载|单独/i.test(prompt)) return false;
  const siblings = timeline.filter(row => row.kiResponseId === item.kiResponseId &&
    (row.name === "present_chart" || row.name === "present_table") && row.args?.title === item.args.title);
  if (siblings.length !== 2) return false;
  const chart = siblings.find(row => row.name === "present_chart");
  if (!chart || kiCardRow(chart).kind !== "chat-card") return false;
  const {columns, rows} = item.args, {labels, series} = chart.args;
  return columns.length === series.length + 1 && rows.length === labels.length &&
    kiChartColumns(chart.args, lang).every((label, i) => label === columns[i]) &&
    rows.every((row, i) => row[0] === labels[i] && series.every((s, j) => Object.is(row[j + 1], s.values[i])));
}

function KiChatCard({ item, chat, lang, selections, timeline }) {
  const [manual, setClosed] = _.useState(null);
  const repeated = kiTableRepeatsChart(item, timeline, lang);
  const closed = manual ?? repeated;
  const data = kiCardData(item, lang), name = item.name, zh = lang === "zh-CN";
  const heading = name === "ask_user" ? (data.questions?.[0].question || data.question) : data.title;
  const type = kiCardLabels[name][zh ? 1 : 0], active = name === "ask_user" && item.status === "running";
  const component = {
    ask_user: KiChatQuestion, present_table: KiPresentTable, present_chart: KiPresentChart,
    create_document: KiWritingDocument, compare_drafts: KiWritingCompare,
    propose_revision: KiWritingProposal, compare_passages: KiPassageCompare,
    reading_outline: KiReadingOutline, prepare_packet: KiPreparePacket,
    show_sources: KiReadingSources, read_aloud: KiReadingAloud,
  }[name];
  return A.jsxs("section", { className: "ki-chat-card", "data-presentation": name, "data-reading-id": chat + ":" + item.toolCallId, "aria-label": heading,
    // A late chart must never close a table the user is already working in.
    onFocusCapture: name === "present_table" && !closed && manual === null ? () => setClosed(false) : undefined,
    children: [
    A.jsxs("header", { children: [
      A.jsxs("div", { children: [
        A.jsx("div", { className: "ki-card-type", children: repeated && closed
          ? (zh ? "表格 · 与图表数据相同，展开可筛选和导出 CSV" : "Table · Same data as chart · Expand to filter or export CSV") : type }),
        A.jsx("h3", { dir: "auto", children: heading }),
      ] }),
      !active && A.jsx("button", { type: "button", className: "ki-card-fold", "aria-expanded": !closed,
        "aria-label": (closed ? (zh ? "展开" : "Expand") : (zh ? "收起" : "Collapse")) + " " + heading,
        onClick: () => setClosed(!closed), children: kiSvg(closed ? "M3 5l4 4 4-4" : "M3 9l4-4 4 4", 14) }),
    ] }),
    item.keptHttps && !closed && A.jsx("p", { className: "ki-reading-note", children: zh
      ? "模型返回了 HTTP 链接。这里保留你提供的 HTTPS 链接。"
      : "The model returned HTTP. Kept the HTTPS link you supplied." }),
    (!closed || name === "present_table" || name === "present_chart" || name === "prepare_packet") && A.jsx(component, { data, lang, chat, item, closed, selections, timeline, shareable:!kiWideId, id: chat + ":" + item.toolCallId }),
  ] });
}
