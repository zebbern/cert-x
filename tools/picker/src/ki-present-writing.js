// Split at a middle snake of a shortest edit path (Myers). Dropping disjoint
// tokens and matching both ends first keeps large insertions and sparse edits
// cheap, even with repeated headings and blank lines.
function kiWritingMatches(left, right) {
  const matches = [];
  const indices = (lines, other) => {
    const present = new Set(other);
    return lines.map((_, i) => i).filter(i => present.has(lines[i]));
  };
  const a = indices(left, right), b = indices(right, left);
  const same = (i, j) => left[a[i]] === right[b[j]];
  function split(start, end, low, high) {
    const n = end - start, m = high - low, delta = n - m;
    // The two frontiers together cover at most n deletions and m additions.
    const steps = Math.ceil((n + m) / 2), zero = steps + 1;
    const wave = () => {
      const xs = new Int32Array(2 * steps + 3).fill(-1);
      xs[zero+1] = 0;
      return xs;
    };
    const ahead = wave(), behind = wave();
    for (let d = 0; d <= steps; d++) {
      for (const reverse of [false, true]) {
        const path = reverse ? behind : ahead;
        const other = reverse ? ahead : behind;
        for (let k = -d; k <= d; k += 2) {
          const i = zero + k;
          let x = k === -d || (k !== d && path[i-1] < path[i+1]) ? path[i+1] : path[i-1] + 1;
          let y = x - k;
          while (x < n && y < m && (reverse ? same(end - x - 1, high - y - 1) : same(start + x, low + y))) {
            x++; y++;
          }
          path[i] = x;
          const opposite = delta - k;
          const canMeet = reverse ? delta % 2 === 0 : delta % 2 !== 0;
          if (canMeet && Math.abs(opposite) <= (reverse ? d : d - 1) && x + other[zero+opposite] >= n) {
            return reverse ? [end - x, high - y] : [start + x, low + y];
          }
        }
      }
    }
  }
  function visit(start, end, low, high) {
    while (start < end && low < high && same(start, low)) matches.push([a[start++], b[low++]]);
    let suffix = 0;
    while (start < end && low < high && same(end - 1, high - 1)) { end--; high--; suffix++; }
    if (start < end && low < high) {
      if (end === start + 1 || high === low + 1) {
        find: for (let i = start; i < end; i++) for (let j = low; j < high; j++) {
          if (same(i, j)) { matches.push([a[i], b[j]]); break find; }
        }
      } else {
        const [mid, cut] = split(start, end, low, high);
        visit(start, mid, low, cut);
        visit(mid, end, cut, high);
      }
    }
    for (let n = 0; n < suffix; n++) matches.push([a[end + n], b[high + n]]);
  }
  visit(0, a.length, 0, b.length);
  return matches;
}

function kiWritingWords(before, after) {
  const tokens = text => text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[\p{L}\p{M}\p{N}]+|\s+|./gu) || [];
  const a = tokens(before), b = tokens(after), matches = kiWritingMatches(a, b);
  function side(parts, column) {
    const result = [];
    let next = 0;
    for (let i = 0; i < parts.length; i++) {
      const changed = matches[next]?.[column] !== i;
      if (!changed) next++;
      if (result.at(-1)?.changed === changed) result.at(-1).text += parts[i];
      else result.push({ text: parts[i], changed });
    }
    return result;
  }
  return { before: side(a, 0), after: side(b, 1) };
}

function kiWritingDiff(before, after) {
  const lines = text => text ? text.split(/\r\n?|\n/) : [];
  const left = lines(before), right = lines(after), blocks = [], changes = [];
  const matches = kiWritingMatches(left, right);
  let i = 0, j = 0;
  for (const [x, y] of [...matches, [left.length, right.length]]) {
    if (i < x || j < y) {
      const change = changes.length;
      const removed = left.slice(i, x), added = right.slice(j, y);
      changes.push({ removed, added });
      if (removed.length) blocks.push({ kind: "remove", lines: removed, change });
      if (added.length) blocks.push({ kind: "add", lines: added, change });
    }
    if (x < left.length) {
      if (blocks.at(-1)?.kind !== "same") blocks.push({ kind: "same", lines: [] });
      blocks.at(-1).lines.push(left[x]);
    }
    i = x + 1; j = y + 1;
  }
  return { blocks, changes, removed: left.length - matches.length, added: right.length - matches.length };
}

function kiWritingMerge(diff, decisions) {
  return diff.blocks.filter(block => block.kind === "same" ||
    (block.kind === "add" ? decisions[block.change] : !decisions[block.change]))
    .flatMap(block => block.lines).join("\n");
}

function KiWritingCompare({ data, lang, diff: supplied, decisions, onDecide }) {
  const zh = lang === "zh-CN", { before, after } = data;
  const { blocks, changes, added, removed } = _.useMemo(() => supplied || kiWritingDiff(before, after), [before, after, supplied]);
  const [only, setOnly] = _.useState(false), [current, setCurrent] = _.useState(0);
  const view = _.useRef(null);
  const from = data.beforeLabel || (zh ? "修改前" : "Before");
  const to = data.afterLabel || (zh ? "修改后" : "After");
  const words = _.useMemo(() => changes.map(({ removed, added }) =>
    removed.slice(0, added.length).map((line, i) => kiWritingWords(line, added[i]))), [changes]);
  if (!added && !removed) return A.jsx("p", { className: "ki-writing-status", children: zh ? "文本未更改" : "No text changes" });
  const at = Math.min(current, changes.length - 1);
  function jump(offset) {
    const next = (at + offset + changes.length) % changes.length;
    setCurrent(next);
    view.current.querySelector('[data-passage="' + next + '"]')?.scrollIntoView({ block: "nearest" });
  }
  function passage(block) {
    const side = block.kind === "add" ? "after" : "before";
    if (!words[block.change]?.length) return block.lines.join("\n") || "\n";
    return block.lines.map((line, i) => {
      const parts = words[block.change]?.[i]?.[side];
      return A.jsxs(_.Fragment, { children: [i > 0 && "\n", parts ? parts.map((p, j) =>
        p.changed ? A.jsx("mark", { children: p.text }, j) : p.text) : line] }, i);
    });
  }
  function decision(index, accept) {
    const label = accept ? (zh ? "接受" : "Accept") : (zh ? "拒绝" : "Reject");
    return A.jsx("button", { type: "button", "aria-label": label + (zh ? "更改 " : " change ") + (index + 1),
      "aria-pressed": decisions[index] === accept, onClick: () => onDecide(index, accept), children: label });
  }
  return A.jsxs("div", { className: "ki-writing-compare", children: [
    A.jsxs("div", { className: "ki-writing-key", children: [
      A.jsx("span", { "data-change": "remove", children: from + " · " + (zh ? "删除 " + removed + " 行" : removed + " removed") }),
      A.jsx("span", { "data-change": "add", children: to + " · " + (zh ? "新增 " + added + " 行" : added + " added") }),
      blocks.some(b => b.kind === "same") && A.jsxs("label", { children: [
        A.jsx("input", { type: "checkbox", checked: only, onChange: event => setOnly(event.target.checked) }),
        zh ? "仅看更改" : "Changes only",
      ] }),
    ] }),
    changes.length > 1 && A.jsxs("div", { className: "ki-writing-actions ki-review-nav", children: [
      A.jsx("button", { type: "button", "aria-label": zh ? "上一个更改" : "Previous change", onClick: () => jump(-1), children: "←" }),
      A.jsx("span", { role: "status", children: zh ? "更改 " + (at + 1) + " / " + changes.length : "Change " + (at + 1) + " of " + changes.length }),
      A.jsx("button", { type: "button", "aria-label": zh ? "下一个更改" : "Next change", onClick: () => jump(1), children: "→" }),
    ] }),
    A.jsx("div", { ref: view, className: "ki-writing-diff", role: "region", "aria-label": data.title, tabIndex: 0,
      children: blocks.map((block, i) => {
        const add = block.kind === "add", remove = block.kind === "remove";
        if (only && !add && !remove) return null;
        const index = block.change, last = index !== undefined && blocks[i+1]?.change !== index;
        return A.jsxs(_.Fragment, { children: [
          A.jsxs(add ? "ins" : remove ? "del" : "div", { "data-change": block.kind, "data-passage": index,
            "data-current": changes.length > 1 && index === at || undefined, children: [
              A.jsx("span", { "aria-hidden": true, children: add ? "+" : remove ? "−" : "" }),
              A.jsx("div", { dir: "auto", children: add || remove ? passage(block) : block.lines.join("\n") || "\n" }),
            ] }),
          onDecide && last && A.jsxs("div", { className: "ki-writing-actions ki-review-choices", children: [
            decision(index, true), decision(index, false),
          ] }),
        ] }, i);
      }),
    }),
  ] });
}



function kiWritingUseRecord(id, requireOriginal = false) {
  const [state, setState] = _.useState({ record: undefined });
  const [reload, retry] = _.useReducer(n => n + 1, 0);
  _.useEffect(() => {
    let token = 0;
    async function load() {
      const read = ++token;
      try {
        const original = requireOriginal ? await kiWritingBaseline(id) : null;
        // Never open a document from a model-supplied identifier alone.
        const record = requireOriginal && !original ? null : await kiWritingRead(id);
        if (read === token) setState({ record, original });
      } catch { if (read === token) setState({ failed: true }); }
    }
    function changed(changes, area) {
      if (area === "local" && (changes[kiWritingPrefix + id] || changes[kiWritingMetaPrefix + id])) void load();
    }
    chrome.storage.onChanged.addListener(changed);
    void load();
    return () => { token++; chrome.storage.onChanged.removeListener(changed); };
  }, [id, reload, requireOriginal]);
  return { ...state, retry, refresh: record => setState(old => ({ ...old, record })) };
}

function kiWritingExpected(record) {
  return { expectedText: record?.text ?? null, expectedRevision: record?.revision ?? 0 };
}

function KiVersionForm({ lang, onSave, onCancel, busy }) {
  const [name, setName] = _.useState("");
  const zh = lang === "zh-CN";
  return A.jsxs("form", { className: "ki-writing-actions ki-version-form", onSubmit: event => {
    event.preventDefault(); event.stopPropagation();
    if (!busy && name.trim()) onSave(name.trim());
  }, children: [
    A.jsx("input", { type: "text", autoFocus: true, value: name, disabled: busy, "aria-label": zh ? "版本名称" : "Version name",
      placeholder: zh ? "版本名称" : "Version name", onChange: event => setName(event.target.value) }),
    A.jsx("button", { type: "button", disabled: busy, onClick: onCancel, children: zh ? "取消" : "Cancel" }),
    A.jsx("button", { type: "submit", disabled: busy || !name.trim(), className: "ki-writing-primary",
      children: zh ? "保存命名版本" : "Save named version" }),
  ] });
}

function kiWritingFailure(error, zh) {
  if (error?.message === "That version name is already in use.") return zh ? "版本名称已存在。" : error.message;
  return zh ? "保存失败，请重试。" : "Couldn’t save. Your edits are still here.";
}

function KiWritingProposal({ data, lang, chat, id }) {
  const doc = data.documentId.startsWith(chat + ":") ? data.documentId : chat + ":" + data.documentId;
  return A.jsx(KiWritingReview, { data, lang, doc }, id + ":" + doc);
}

function kiWritingProposalText({ before, after, baseRevision }, record, original) {
  const current = record?.text ?? original?.text;
  if (!original) return { before, after, blocked: "missing" };
  if ((record?.revision ?? 0) !== baseRevision) {
    // Preserve the separate-version option for a known full earlier copy.
    const known = baseRevision === 0 ? original.text === before :
      record?.versions?.some(v => v.revision === baseRevision && v.text === before);
    return { before, after, blocked: "stale", canSaveCopy: !!known };
  }
  if (current === before) return { before, after };
  // A model may propose just a phrase. Even overlapping occurrences count.
  const at = current.indexOf(before);
  if (!before.trim() || at < 0) return { before, after, blocked: "mismatch" };
  if (current.indexOf(before, at + 1) !== -1) return { before, after, blocked: "ambiguous" };
  return { excerpt: true, before: current,
    after: current.slice(0, at) + after + current.slice(at + before.length) };
}

function KiWritingReview({ data, lang, doc }) {
  const zh = lang === "zh-CN", { baseRevision } = data;
  const { record, original, refresh, failed, retry } = kiWritingUseRecord(doc, true);
  const [decisions, decide] = _.useState([]), [finished, finish] = _.useState(null);
  const [busy, setBusy] = _.useState(false), [error, report] = _.useState(""), [naming, name] = _.useState(false);
  const proposal = _.useMemo(() => finished?.proposal || kiWritingProposalText(data, record, original),
    [data, record, original, finished]);
  const { before, after, blocked } = proposal;
  const diff = _.useMemo(() => kiWritingDiff(before, after), [before, after]);
  const accepted = decisions.filter(Boolean).length;
  const review = !!original && !failed && !blocked && !finished;
  const done = message => finish({ message, proposal });
  const choose = (i, accept) => decide(old => {
    const next = old.slice();
    next[i] = old[i] === accept ? undefined : accept;
    return next;
  });
  async function commit(versionName) {
    if (!original || busy || (versionName ? !review && !proposal.canSaveCopy : !review || !accepted)) return;
    setBusy(true); report("");
    try {
      const text = accepted && accepted < diff.changes.length && !blocked ? kiWritingMerge(diff, decisions) : after;
      const result = await kiWritingCommit(doc, { title: original.title, original: original.text,
        text, ...kiWritingExpected(record), versionName, versionOnly: !!versionName });
      if ("conflict" in result) { refresh(result.conflict); name(false); return; }
      refresh(result.saved);
      done(versionName ? (zh ? "已另存为版本 · " : "Saved separate version · ") + versionName
        : zh ? "已应用更改" : "Changes applied");
    } catch (e) { report(kiWritingFailure(e, zh)); }
    finally { setBusy(false); }
  }
  return A.jsxs("div", { className: "ki-writing-proposal", children: [
    A.jsx("p", { children: (zh ? "基于版本 " : "Based on revision ") + baseRevision }),
    proposal.excerpt && A.jsx("p", { children: zh ? "精确匹配一处选文，以下为完整文档对比。" : "Exact excerpt matched once. Showing the whole document." }),
    data.explanation && A.jsx("p", { dir: "auto", children: data.explanation }),
    !finished && (failed ? A.jsxs("p", { role: "alert", children: [
      zh ? "无法加载已保存版本。" : "Couldn’t load the saved revision. ",
      A.jsx("button", { type: "button", onClick: retry, children: zh ? "重试" : "Retry" }),
    ] }) : record !== undefined && blocked && A.jsx("p", { role: "alert",
      children: !original ? (zh ? "找不到原文，仅可对比。" : "Original document unavailable. Comparison only.")
        : blocked === "ambiguous" ? (zh ? "选文出现多次。请提供更多上下文。" : "This excerpt appears more than once. Include more surrounding text.")
        : blocked === "mismatch" ? (zh ? "找不到完全匹配的原文，仅可对比。" : "The original wording does not match. Comparison only.")
        : zh ? "此建议已过时，无法覆盖当前版本。" : "This suggestion is out of date. The saved document has changed." })),
    A.jsx(KiWritingCompare, { data, diff, lang, decisions, onDecide: review && !busy && !naming ? choose : null }),
    finished ? A.jsx("p", { role: "status", children: finished.message }) : (review || proposal.canSaveCopy) && diff.changes.length > 0 &&
      (naming ? A.jsxs(_.Fragment, { children: [
        A.jsx("p", { children: accepted && !blocked ? (zh ? "仅另存已接受的更改。" : "Save only accepted changes as a separate version.")
          : zh ? "另存完整建议，不修改当前版本。" : "Save the full proposal as a separate version. Your current text stays unchanged." }),
        A.jsx(KiVersionForm, { lang, onSave: commit, onCancel: () => { name(false); report(""); }, busy }),
      ] }) : A.jsxs("div", { className: "ki-writing-actions", children: [
        A.jsx("button", { type: "button", disabled: busy, onClick: () => done(zh ? "已保留当前版本" : "Current version kept"),
          children: zh ? "保留当前版本" : "Keep current" }),
        A.jsx("button", { type: "button", disabled: busy, onClick: () => name(true), children: zh ? "保存版本" : "Save version" }),
        review && A.jsx("button", { type: "button", className: "ki-writing-primary", disabled: busy || !accepted,
          onClick: () => commit(), children: zh ? "应用更改" : "Apply changes" }),
      ] })),
    review && !naming && A.jsx("p", { role: "status", children: zh ? "仅应用接受的更改 · " + accepted
      : "Only accepted changes will be applied · " + accepted }),
    error && A.jsx("span", { role: "alert", children: error }),
  ] });
}

function KiWritingVersions({ data, record, lang, onRestore, onClose, onShare }) {
  const ref = _.useRef(null), zh = lang === "zh-CN";
  const [selected, choose] = _.useState(String(record.versions.length - 1));
  const [message, notify] = _.useState("");
  _.useLayoutEffect(() => { ref.current.showModal(); }, []);
  const version = record.versions[Number(selected)] || { text: data.text, revision: 0 };
  return A.jsxs("dialog", { className: "ki-writing-editor ki-writing-versions", ref,
    "aria-label": zh ? "版本" : "Versions", onClose, onKeyDown: e => e.stopPropagation(), children: [
      A.jsx("h2", { children: data.title }),
      A.jsxs("select", { "aria-label": zh ? "选择版本" : "Choose version", value: selected,
        onChange: e => { choose(e.target.value); notify(""); }, children: [
          A.jsx("option", { value: "-1", children: zh ? "原文" : "Original" }),
          record.versions.map((v,i) => A.jsx("option", { value: String(i), children: v.name }, v.name)),
        ] }),
      A.jsx("div", { className: "ki-writing-preview", dir: "auto", tabIndex: 0, children: version.text }),
      A.jsx(KiWritingCompare, { lang, data: { title: data.title, before: record.text, after: version.text,
        beforeLabel: zh ? "当前" : "Current", afterLabel: zh ? "所选版本" : "Selected" } }),
      A.jsx("div", { role: "status", children: message }),
      A.jsxs("div", { className: "ki-writing-actions", children: [
        A.jsx("button", { type: "button", onClick: () => ref.current.close(), children: zh ? "关闭" : "Close" }),
        onShare && A.jsx("button", { type: "button", onClick: () => onShare(version, notify), children: zh ? "使用此版本" : "Use this revision" }),
        A.jsx("button", { type: "button", disabled: version.text === record.text, onClick: () => {
          ref.current.close(); onRestore(version.text);
        }, children: zh ? "恢复到编辑器" : "Restore to editor" }),
      ] }),
    ] });
}

function kiWritingFind(text, query) {
  if (!query) return [];
  const literal = query.replace(/[.*+?^$|{}()[\]\\]/g, "\\$&");
  return Array.from(text.matchAll(new RegExp(literal, "giu")), match => match.index);
}

function kiWritingSelect(field, start, end) {
  field.focus();
  field.setSelectionRange(start, end);
  if (field.scrollHeight <= field.clientHeight) return;
  // Chromium doesn't scroll a scripted selection into view. Measure the
  // wrapped prefix at the actual editing width, including any blank lines.
  const measure = field.cloneNode(false);
  measure.value = field.value.slice(0, start) + "\u200b";
  Object.assign(measure.style, { position: "absolute", visibility: "hidden", height: "0",
    width: field.offsetWidth + "px", overflowY: getComputedStyle(field).overflowY });
  field.after(measure);
  field.scrollTop = measure.scrollHeight - field.clientHeight / 2;
  measure.remove();
}

function KiWritingFind({ lang, area, text, change, close }) {
  const zh = lang === "zh-CN", field = _.useRef(null);
  const [query, setQuery] = _.useState(""), [replacement, setReplacement] = _.useState("");
  const [index, setIndex] = _.useState(0), [preview, show] = _.useState(null);
  const hits = _.useMemo(() => kiWritingFind(text, query), [text, query]), count = hits.length;
  const current = Math.min(index, count - 1);
  _.useLayoutEffect(() => { field.current?.focus(); }, []);
  function go(offset) {
    if (!count) return;
    const at = (current + offset + count) % count;
    setIndex(at); kiWritingSelect(area.current, hits[at], hits[at] + query.length);
  }
  function apply(next) {
    show(null); change(next); setIndex(0); area.current.focus();
  }
  function all() {
    const parts = [];
    let start = 0;
    for (const at of hits) {
      parts.push(text.slice(start, at), replacement);
      start = at + query.length;
    }
    show({ before: text, after: parts.join("") + text.slice(start) });
  }
  const item = (label, action, disabled, icon) => A.jsx("button", {
    type: "button", "aria-label": label, title: label, onClick: action, disabled, children: icon || label,
  });
  return A.jsxs("div", { className: "ki-writing-find", children: [
    A.jsxs("div", { className: "ki-writing-actions", children: [
      A.jsx("input", { ref: field, type: "text", "aria-label": zh ? "查找文本" : "Find text", placeholder: zh ? "查找" : "Find",
        value: query, onChange: e => { setQuery(e.target.value); setIndex(0); show(null); },
        onKeyDown: e => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); go(0); } } }),
      A.jsx("span", { role: "status", children: count ? (current + 1) + " / " + count : query ? (zh ? "无匹配" : "No matches") : "" }),
      item(zh ? "上一个匹配" : "Previous match", () => go(-1), !count, "↑"),
      item(zh ? "下一个匹配" : "Next match", () => go(1), !count, "↓"),
      item(zh ? "关闭查找" : "Close find", close, false, "×"),
    ] }),
    A.jsxs("div", { className: "ki-writing-actions", children: [
      A.jsx("input", { type: "text", "aria-label": zh ? "替换为" : "Replace with", placeholder: zh ? "替换为" : "Replace with",
        value: replacement, onChange: e => { setReplacement(e.target.value); show(null); } }),
      item(zh ? "替换" : "Replace", () => apply(text.slice(0,hits[current]) + replacement + text.slice(hits[current] + query.length)), !count),
      item(zh ? "全部替换" : "Replace all", all, !count),
    ] }),
    preview && preview.before === text && A.jsxs("div", { className: "ki-writing-replace", children: [
      A.jsx("strong", { children: (zh ? "替换预览 · " : "Preview replacements · ") + count }),
      A.jsx(KiWritingCompare, { data: { ...preview, title: zh ? "替换预览" : "Preview replacements" }, lang }),
      A.jsxs("div", { className: "ki-writing-actions", children: [
        item(zh ? "取消预览" : "Cancel preview", () => show(null)),
        item(zh ? "应用替换" : "Apply replacements", () => apply(preview.after), preview.after === text),
      ] }),
    ] }),
  ] });
}

function kiWritingDownload(title, text) {
  const link = document.createElement("a");
  const name = title.replace(/[<>:"/\\|?*\x00-\x1f]/g, "-").trim().replace(/\.txt$/i, "");
  link.download = (name || "document") + ".txt";
  link.href = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  try { link.click(); }
  finally {
    // Match the existing Markdown export grace period for browser handoff.
    setTimeout(() => URL.revokeObjectURL(link.href), 40000);
  }
}

function KiWritingDocument({ data, lang, id, shareable = true }) {
  return A.jsx(KiWritingView, { data, lang, id, shareable }, id);
}

function KiWritingBookmarks({ lang, area, marks, setMarks, line, saving }) {
  const zh = lang === "zh-CN", index = marks.indexOf(line);
  function move(next) {
    const at = next ? marks.find(n => n > line) ?? marks[0] : marks.findLast(n => n < line) ?? marks.at(-1);
    const field = area.current, lines = field.value.split("\n");
    const start = at ? lines.slice(0, at).join("\n").length + 1 : 0;
    kiWritingSelect(field, start, start + lines[at].length);
  }
  const action = (name, onClick, icon) => A.jsx("button", { type: "button", disabled: saving,
    "aria-label": name, title: name, onClick, children: icon || name });
  return A.jsxs("div", { className: "ki-writing-actions ki-writing-marks", children: [
    action(index < 0 ? (zh ? "添加书签" : "Bookmark line") : (zh ? "移除书签" : "Remove bookmark"), () => {
      setMarks(index < 0 ? [...marks, line].sort((a,b) => a-b) : marks.filter(n => n !== line));
      area.current.focus();
    }),
    !!marks.length && A.jsxs(A.Fragment, { children: [
      action(zh ? "上一个书签" : "Previous bookmark", () => move(false), "↑"),
      A.jsx("span", { role: "status", children: (index < 0 ? "" : (index + 1) + " / ") + marks.length }),
      action(zh ? "下一个书签" : "Next bookmark", () => move(true), "↓"),
    ] }),
  ] });
}

function KiWritingView({ data, lang, id, shareable }) {
  const zh = lang === "zh-CN", { record, refresh, failed, retry } = kiWritingUseRecord(id);
  const [draft, setDraft] = _.useState(null), [saving, setSaving] = _.useState(false);
  const [comparing, setComparing] = _.useState(false), [finding, find] = _.useState(false);
  const [naming, name] = _.useState(false), [versions, showVersions] = _.useState(false);
  const [recovered, recover] = _.useState(null);
  const [line, setLine] = _.useState(0), [discarding, confirmDiscard] = _.useState(false);
  const [notice, setNotice] = _.useState(""), [issue, setIssue] = _.useState("");
  const dialog = _.useRef(null), area = _.useRef(null), preview = _.useRef(null);
  const saved = record === undefined ? undefined : record?.text ?? null;
  const revision = record?.revision ?? 0, text = saved ?? data.text;
  const savedMarks = record?.bookmarks || [];
  const marksChanged = draft && String(draft.baseMarks || []) !== String(savedMarks);
  const conflict = draft && !saving && (draft.base !== saved || draft.revision !== revision || marksChanged)
    && (draft.text !== text || String(draft.bookmarks || []) !== String(savedMarks));
  const dirty = draft && (draft.text !== (draft.base ?? data.text)
    || String(draft.bookmarks || []) !== String(draft.baseMarks || []));

  // Recovery belongs to this document in this browser run. Saving or cancelling
  // removes it. A recovered draft retains its old baseline for conflict review.
  const recoveryKey = "ki_writing_draft:" + id;
  const pending = _.useRef(null);
  const recoveryError = () => setIssue(zh ? "无法保存恢复草稿。" : "Temporary draft recovery unavailable.");
  _.useEffect(() => {
    let live = true;
    chrome.storage.session.get(recoveryKey).then(result => {
      if (live && result[recoveryKey]) recover(result[recoveryKey]);
    }).catch(recoveryError);
    function flush() {
      if (!pending.current) return;
      chrome.storage.session.set({ [recoveryKey]: pending.current }).catch(recoveryError);
    }
    window.addEventListener("pagehide", flush);
    return () => { live = false; window.removeEventListener("pagehide", flush); flush(); };
  }, [recoveryKey]);
  _.useEffect(() => {
    if (!dirty) {
      if (pending.current) forgetDraft();
      return;
    }
    pending.current = draft;
    const warn = event => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    // Coalesce typing bursts rather than copying a whole document on every key.
    const wait = setTimeout(() => {
      if (pending.current === draft) chrome.storage.session.set({ [recoveryKey]: draft }).catch(recoveryError);
    }, 250);
    return () => { window.removeEventListener("beforeunload", warn); clearTimeout(wait); };
  }, [draft, dirty]);
  function forgetDraft() {
    pending.current = null;
    recover(null);
    chrome.storage.session.remove(recoveryKey).catch(recoveryError);
  }
  _.useLayoutEffect(() => {
    if (draft && !dialog.current.open) {
      dialog.current.showModal();
      area.current.focus();
    }
  }, [!!draft]);
  function begin(value) {
    setIssue(""); setNotice(""); find(false); name(false);
    setLine(0); confirmDiscard(false);
    setDraft({ base: saved, revision, text: value, baseMarks:savedMarks, bookmarks: kiWritingMoveMarks(text, value, savedMarks) });
  }
  function change(value) {
    if (saving) return;
    setIssue(""); confirmDiscard(false);
    setDraft({ ...draft, text: value, bookmarks: kiWritingMoveMarks(draft.text, value, draft.bookmarks) });
  }
  function updateLine() {
    const field = area.current;
    if (field) setLine(field.value.slice(0, field.selectionStart).split("\n").length - 1);
  }
  function keepEditing() {
    confirmDiscard(false);
    area.current.focus();
  }
  function cancel() {
    if (dirty) confirmDiscard(true);
    else dialog.current.close();
  }
  async function save(versionName) {
    if (saving) return;
    setIssue(""); setSaving(true);
    try {
      const result = await kiWritingCommit(id, {
        title: data.title, original: data.text, text: versionName ? text : draft.text,
        expectedText: versionName || conflict ? saved : draft.base,
        expectedRevision: versionName || conflict ? revision : draft.revision,
        expectedBookmarks: versionName ? undefined : conflict ? savedMarks : draft.baseMarks || [],
        versionOnly: !!versionName, versionName, bookmarks: versionName ? undefined : draft.bookmarks,
      });
      if ("conflict" in result) {
        refresh(result.conflict);
        if (versionName) setIssue(zh ? "文档已更新。请核对后重试。" : "Document changed. Review it before retrying.");
        return;
      }
      refresh(result.saved);
      if (versionName) { name(false); setNotice(zh ? "版本已保存" : "Version saved"); }
      else { pending.current = null; dialog.current.close(); }
    } catch (error) {
      setIssue(kiWritingFailure(error, zh));
      area.current?.focus();
    } finally { setSaving(false); }
  }
  async function share(version, feedback = setNotice) {
    setIssue("");
    try {
      await kiWritingShare(id, { title: data.title, text: version.text, revision: version.revision, versionName: version.name });
      feedback((zh ? "已加入消息 · 版本 " : "Added to message · revision ") + version.revision);
    } catch (error) { feedback(error.message || (zh ? "无法添加版本。" : "Couldn’t attach revision.")); }
  }
  function closeFind() { find(false); area.current.focus(); }
  async function copy() {
    setIssue(""); setNotice("");
    try {
      await navigator.clipboard.writeText(text);
      setNotice(zh ? "已复制" : "Copied");
    } catch {
      preview.current.focus();
      window.getSelection()?.selectAllChildren(preview.current);
      setIssue(zh ? "已选中文本，请手动复制。" : "Couldn’t copy. Text selected for manual copying.");
    }
  }
  function download() {
    setIssue(""); setNotice("");
    try {
      kiWritingDownload(data.title, text);
      setNotice(zh ? "已请求下载" : "Download requested");
    } catch { setIssue(zh ? "下载失败，请重试。" : "Couldn’t request download. Try again."); }
  }
  const button = (label, onClick, disabled = false, primary = false) => A.jsx("button", {
    type: "button", onClick, disabled, className: primary ? "ki-writing-primary" : undefined, children: label,
  });
  const warning = issue && A.jsx("div", { role: "alert", children: issue });
  return A.jsxs("div", { className: "ki-writing-document", children: [
    A.jsx("div", { ref: preview, className: "ki-writing-preview", tabIndex: 0, dir: "auto", children: text }),
    failed ? A.jsxs("div", { className: "ki-writing-actions", role: "alert", children: [
      zh ? "无法加载本机编辑，正在显示原文。" : "Couldn’t load local edits. Showing original.",
      button(zh ? "重试" : "Retry", retry),
    ] }) : A.jsxs("div", { className: "ki-writing-actions", children: [
      button(zh ? "编辑" : "Edit", () => begin(text), saved === undefined || saving || !!recovered, true),
      shareable && button(zh ? "使用此版本" : "Use this revision", () => share({ text, revision }), saved === undefined || saving),
      button(zh ? "复制" : "Copy", copy, saved === undefined),
      button(zh ? "下载 .txt" : "Download .txt", download, saved === undefined),
      !naming && button(zh ? "保存版本" : "Save version", () => { setIssue(""); name(true); }, saved === undefined || saving),
      !!record?.versions.length && button(zh ? "版本" : "Versions", () => showVersions(true), saving || !!recovered),
    ] }),
    !draft && recovered && A.jsxs("div", { className: "ki-writing-actions", children: [
      A.jsx("span", { children: zh ? "有未保存的草稿" : "Unsaved draft available" }),
      button(zh ? "恢复草稿" : "Recover draft", () => { setDraft(recovered); recover(null); }, saved === undefined),
      button(zh ? "放弃草稿" : "Discard draft", forgetDraft),
    ] }),
    naming && A.jsx(KiVersionForm, { lang, busy: saving, onSave: save, onCancel: () => { name(false); setIssue(""); } }),
    versions && record && A.jsx(KiWritingVersions, { data, record, lang, onRestore: begin,
      onClose: () => showVersions(false), onShare: shareable ? share : null }),
    !draft && warning,
    A.jsx("div", { className: "ki-writing-status", role: "status",
      children: notice || (saved != null && A.jsxs(_.Fragment, { children: [
        A.jsx("span", { children: zh ? "已保存在本机" : "Saved on this device" }), (zh ? " · 版本 " : " · Revision ") + revision,
      ] })) }),
    saved != null && saved !== data.text && A.jsxs("details", { className: "ki-writing-original",
      onToggle: event => setComparing(event.currentTarget.open), children: [
        A.jsx("summary", { children: zh ? "与原文对比" : "Compare with original" }),
        comparing && A.jsx(KiWritingCompare, { lang, data: { title: data.title, before: data.text, after: saved,
          beforeLabel: zh ? "原文" : "Original", afterLabel: zh ? "本机版本" : "Local edit" } }),
      ] }),
    draft && A.jsxs("dialog", { ref: dialog, className: "ki-writing-editor", "aria-label": data.title, "aria-busy": saving,
      onClose: () => { forgetDraft(); setDraft(null); setIssue(""); find(false); setLine(0); confirmDiscard(false); },
      onCancel: event => {
        if (dirty || saving) event.preventDefault();
        if (dirty && !saving) discarding ? keepEditing() : confirmDiscard(true);
      },
      onKeyDown: event => {
        event.stopPropagation();
        if (event.key === "Escape" && finding) { event.preventDefault(); closeFind(); return; }
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "f") {
          event.preventDefault(); find(true); dialog.current.querySelector(".ki-writing-find input")?.focus();
        }
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
          event.preventDefault();
          if (!conflict) void save();
        }
      }, children: [
        A.jsxs("div", { className: "ki-writing-actions ki-writing-editor-title", children: [
          A.jsx("h2", { children: data.title }),
          !finding && A.jsx(KiWritingBookmarks, { area, lang, line, saving, marks: draft.bookmarks || [],
            setMarks: bookmarks => { confirmDiscard(false); setDraft({ ...draft, bookmarks }); } }),
          !finding && button(zh ? "查找和替换" : "Find and replace", () => find(true), saving),
        ] }),
        finding && A.jsx(KiWritingFind, { lang, area, text: draft.text, change, close: closeFind }),
        A.jsx("textarea", { ref: area, "aria-label": zh ? "文档内容" : "Document text", value: draft.text,
          readOnly: saving, dir: "auto", onSelect: updateLine, onChange: event => { change(event.target.value); updateLine(); } }),
        conflict && A.jsxs("div", { children: [
          A.jsx("p", { role: "alert", children: marksChanged
            ? (zh ? "书签已在别处更新。保存你的版本将替换这些书签。" : "Bookmarks changed elsewhere. Saving your version replaces those bookmarks.")
            : zh ? "文档已在别处更新。请核对后再保存。" : "This document changed elsewhere. Review both versions before saving." }),
          A.jsx(KiWritingCompare, { lang, data: { title: data.title, before: text, after: draft.text,
            beforeLabel: zh ? "已保存" : "Saved", afterLabel: zh ? "你的草稿" : "Your draft" } }),
        ] }),
        warning,
        discarding ? A.jsxs("div", { className: "ki-writing-actions", children: [
          A.jsx("span", { role: "alert", children: zh ? "放弃未保存的更改？" : "Discard unsaved changes?" }),
          A.jsx("button", { type: "button", autoFocus: true, onClick: keepEditing, children: zh ? "继续编辑" : "Keep editing" }),
          button(zh ? "放弃更改" : "Discard edits", () => dialog.current.close()),
        ] }) : A.jsxs("div", { className: "ki-writing-actions", children: [
          conflict && button(zh ? "加载已保存版本" : "Load saved", () => { forgetDraft(); begin(text); }),
          button(zh ? "取消" : "Cancel", cancel, saving),
          button(saving ? (zh ? "保存中…" : "Saving…") : conflict ? (zh ? "保存我的版本" : "Save my version")
            : (zh ? "保存" : "Save"), () => save(), saving, true),
        ] }),
      ] }),
  ] });
}
