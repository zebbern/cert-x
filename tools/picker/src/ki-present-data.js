// Decide once using the complete source column. Pair-dependent numeric
// coercion can make -10 < -2 < "-5" < -10. Preserve original cell strings.
function kiPresentNumber(value, explicit = false) {
  if (typeof value === "number") return value;
  if (typeof value !== "string" || !value.trim()) return null;
  if (!explicit && !/^[+-]?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/.test(value)) return null;
  const number = Number(value);
  if (!Number.isFinite(number) || (!explicit && Number.isInteger(number) && !Number.isSafeInteger(number))) return null;
  return number;
}

function kiPresentMode(rows, column, declared) {
  if (declared === "number" || declared === "text") return declared;
  return rows.every(row => row[column] == null || kiPresentNumber(row[column]) !== null) ? "number" : "text";
}

function kiPresentRows(rows, query, sort, lang, types = [], scope = null, cell = null) {
  const term = query.trim().toLocaleLowerCase(lang);
  const matches = value => value != null && String(value).toLocaleLowerCase(lang).includes(term);
  const visible = term || cell ? rows.filter(row =>
    (!cell || row[cell.column] === cell.value) && (!term || (scope == null ? row.some(matches) : matches(row[scope])))) : rows;
  if (!sort) return visible;
  const numeric = kiPresentMode(rows, sort.column, sort.mode || types[sort.column]) === "number";
  const compare = new Intl.Collator(lang, { numeric: true, sensitivity: "base" }).compare;
  return visible.slice().sort((left, right) => {
    const a = left[sort.column], b = right[sort.column];
    if (a == null || b == null) return Number(a == null) - Number(b == null);
    const x = numeric ? kiPresentNumber(a, true) : null, y = numeric ? kiPresentNumber(b, true) : null;
    // A forced numeric interpretation still keeps nonnumeric cells after numbers.
    if ((x == null) !== (y == null)) return x == null ? 1 : -1;
    const order = x == null ? compare(String(a), String(b)) : x - y;
    return sort.desc ? -order : order;
  });
}

function kiPresentHighlight(value, term, lang) {
  if (value == null) return "—";
  const text = String(value);
  if (!term) return text;
  const lower = text.toLocaleLowerCase(lang);
  if (!lower.includes(term)) return text;
  // Case folding can expand a character. Never use shifted offsets to slice the original.
  if (lower.length !== text.length) return A.jsx("mark", { children: text });
  const parts = [];
  let start = 0;
  for (let i = lower.indexOf(term); i !== -1; i = lower.indexOf(term, start)) {
    parts.push(text.slice(start, i), A.jsx("mark", {children: text.slice(i, i + term.length)}, i));
    start = i + term.length;
  }
  return [...parts, text.slice(start)];
}

function kiPresentPageSize(columns) {
  // The 1,200 × 4 trial mounted 6,000 body elements and peaked at 441 ms.
  // Estimate one 50 ms task's worth of rows. All rows stay searchable/exportable.
  // Each row has a checkbox, plus a cell and filter button per column.
  return Math.max(1, Math.floor((6000 * 50 / 441) / (2 * columns.length + 2)));
}

// Use source positions, never filtered positions or a cell's possibly repeated
// label. Sorting and filtering retain the original row objects.
function kiPresentSelection(index, visible, selected) {
  const checked = new Set(selected);
  return { checked, selectedRows: visible.filter(row => checked.has(index.get(row))) };
}

// Preserve small UI choices, not a second copy of the dataset. Browser-session
// storage also allows a normal panel reload to retain the current view.
function kiPresentState(key, initial) {
  const [state, setState] = _.useState(initial);
  const [ready, setReady] = _.useState(!key || !globalThis.chrome?.storage?.session);
  const [writer] = _.useState(() => key && crypto.randomUUID());
  const changed = _.useRef(false);
  _.useEffect(() => {
    if (!key || !globalThis.chrome?.storage?.session) return;
    let live = true;
    // The panel and full-tab reader display the same card. Ignore this
    // instance's storage echoes so a slow write cannot roll back typing.
    function sync(changes) {
      const next = changes[key]?.newValue;
      if (!live || !next || next.writer === writer) return;
      changed.current = true;
      setState(next);
    }
    chrome.storage.session.onChanged.addListener(sync);
    chrome.storage.session.get(key).then(data => {
      if (live && !changed.current && data[key] != null) setState(data[key]);
    }).catch(() => {}).finally(() => { if (live) setReady(true); });
    return () => { live = false; chrome.storage.session.onChanged.removeListener(sync); };
  }, [key, writer]);
  function update(next) {
    changed.current = true;
    setState(next);
    if (key && globalThis.chrome?.storage?.session) chrome.storage.session.set({ [key]: {...next,writer} }).catch(() => {});
  }
  return [state, update, ready];
}

function kiPresentCsv(columns, rows) {
  function cell(value) {
    // Spreadsheet applications can evaluate quoted strings as formulas. Keep
    // those strings literal while preserving negative numbers as numbers.
    if (typeof value !== "string") return String(value ?? "");
    const literal = /^[\s\x00-\x1f]*[=+@\-＝＋－＠]|^[\r\n\t]/u.test(value) ? "'" + value : value;
    return '"' + literal.replaceAll('"', '""') + '"';
  }
  return [columns, ...rows].map(row => row.map(cell).join(",")).join("\r\n") + "\r\n";
}

function KiPresentTable({ data, lang, id, closed }) {
  const { columns, rows, title, columnTypes = [] } = data, zh = lang === "zh-CN";
  const [view, update, ready] = kiPresentState(id && "ki_table:" + id, { query: "", sort: null, page: 0 });
  const { query, sort, scope = null, cell } = view;
  const term = query.trim().toLocaleLowerCase(lang);
  const [status, setStatus] = _.useState("");
  const grid = _.useRef(null), countId = _.useId();
  const visible = _.useMemo(() => kiPresentRows(rows, query, sort, lang, columnTypes, scope, cell),
    [rows, query, sort, lang, data.columnTypes, scope, cell]);
  const rowIndex = _.useMemo(() => new Map(rows.map((row, i) => [row, i])), [rows]);
  const {checked, selectedRows} = _.useMemo(() => kiPresentSelection(rowIndex, visible, view.selected), [rowIndex, visible, view.selected]);
  const pageSize = kiPresentPageSize(columns), pages = Math.max(1, Math.ceil(visible.length / pageSize));
  const page = Math.min(view.page, pages - 1), start = page * pageSize;
  const searchLabel = zh ? "搜索表格" : "Search table";
  const count = zh ? "显示 " + visible.length + " 行，共 " + rows.length + " 行" : visible.length + " of " + rows.length + " rows";
  _.useEffect(() => {
    if (!id) return;
    function provide({ detail }) {
      if (detail?.id === id) detail.receive({ query, sort, scope, cell, rows: visible, selectedRows, selectedCount: checked.size, columns, ready });
    }
    document.addEventListener("ki-table-query", provide);
    return () => document.removeEventListener("ki-table-query", provide);
  }, [id, query, sort, scope, cell, visible, selectedRows, checked, columns, ready]);
  _.useLayoutEffect(() => {
    if (grid.current) grid.current.scrollTop = 0;
  }, [page, query, sort, scope, cell]);
  if (closed) return null;
  function change(patch) {
    update({ ...view, page: 0, ...patch });
    setStatus("");
  }
  const mixed = sort && rows.some(row => typeof row[sort.column] === "string" && kiPresentNumber(row[sort.column], true) !== null);
  const mode = sort && kiPresentMode(rows, sort.column, sort.mode || columnTypes[sort.column]);
  function toggle(row) {
    const key = rowIndex.get(row);
    change({ page, selected: checked.has(key) ? [...checked].filter(i => i !== key) : [...checked, key] });
  }
  function filterButton(value, column) {
    const pressed = cell?.column === column && cell.value === value;
    return A.jsx("button", { type: "button", className: "ki-cell-filter", "aria-pressed": pressed,
      title: pressed ? (zh ? "清除筛选" : "Clear filter") : (zh ? "按此值筛选" : "Filter by this value"),
      onClick: event => {
        const selection = window.getSelection();
        if (event.detail && selection && !selection.isCollapsed && event.currentTarget.contains(selection.anchorNode)) return;
        change({ cell: pressed ? null : {column, value} });
      },
      children: value === "" ? (zh ? "（空白）" : "(blank)") : kiPresentHighlight(value, scope == null || scope === column ? term : "", lang),
    });
  }
  function jump(event) {
    if (!visible.length || !["Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const last = event.key === "End";
    change({ page: last ? pages - 1 : 0 });
    requestAnimationFrame(() => grid.current?.querySelector(last ? "tbody tr:last-child input" : "tbody tr:first-child input")?.focus());
  }
  function download(records) {
    let url;
    try {
      const link = document.createElement("a");
      const csv = new Blob(["\uFEFF", kiPresentCsv(columns, records)], { type: "text/csv;charset=utf-8" });
      url = URL.createObjectURL(csv);
      link.href = url;
      link.download = "cert-x-table.csv";
      link.click();
      setStatus(zh ? "已请求下载 CSV 文件" : "CSV download requested");
    } catch {
      setStatus(zh ? "无法请求下载，请重试。" : "Couldn’t request the download. Try again.");
    } finally {
      // Match the existing Markdown download's browser handoff interval.
      if (url) setTimeout(() => URL.revokeObjectURL(url), 40000);
    }
  }
  return A.jsxs("div", { className: "ki-data-table", children: [
    A.jsxs("div", { className: "ki-data-controls", children: [
      A.jsx("input", { type: "search", value: query, placeholder: searchLabel, "aria-label": searchLabel,
        "aria-describedby": countId,
        onChange: event => change({ query: event.target.value }) }),
      columns.length > 1 && A.jsxs("select", { value: scope ?? "", "aria-label": zh ? "搜索列" : "Search column",
        onChange: event => change({ scope: event.target.value === "" ? null : Number(event.target.value) }),
        children: [A.jsx("option", { value: "", children: zh ? "所有列" : "All columns" }),
          columns.map((name, i) => A.jsx("option", { value: i, children: name }, i))] }),
      A.jsx("button", { type: "button", disabled: !visible.length, onClick: () => download(visible),
        "aria-label": zh ? "下载 CSV" : "Download CSV", "aria-describedby": countId, title: zh ? "下载当前显示的行" : "Download the visible rows in this order", children: (zh ? "下载 CSV · " : "Download CSV · ") + visible.length + (zh ? " 行" : visible.length === 1 ? " row" : " rows") }),
    ] }),
    A.jsxs("div", { className: "ki-data-count", id: countId, role: "status", "aria-atomic": true,
      children: [count, status && " · " + status] }),
    cell && A.jsx("button", { className: "ki-clear-cell", type: "button", onClick: () => change({ cell: null }),
      children: (zh ? "清除筛选" : "Clear filter") + " · " + columns[cell.column] + " = " +
        (cell.value === "" ? (zh ? "（空白）" : "(blank)") : String(cell.value ?? "—")) + " ×" }),
    checked.size > 0 && A.jsxs("div", { className: "ki-data-controls ki-data-selection", children: [
      A.jsx("button", { type: "button", disabled: !selectedRows.length, onClick: () => download(selectedRows),
        children: (zh ? "下载所选 CSV · " : "Download selected CSV · ") + selectedRows.length }),
      A.jsx("button", { type: "button", onClick: () => change({ page, selected: [] }), children: zh ? "清除选择" : "Clear selection" }),
      checked.size > selectedRows.length && A.jsx("span", { role: "status", children:
        (checked.size - selectedRows.length) + (zh ? " 项已被筛选隐藏，不会导出" : " hidden by filter and excluded") }),
    ] }),
    mixed && A.jsxs("label", { className: "ki-data-mode", children: [
      zh ? "排序方式" : "Sort as",
      A.jsxs("select", { value: mode, onChange: event => change({ sort: { ...sort, mode: event.target.value } }), children: [
        A.jsx("option", { value: "number", children: zh ? "数值" : "Numbers" }),
        A.jsx("option", { value: "text", children: zh ? "文本" : "Text" }),
      ] }),
    ] }),
    pages > 1 && A.jsxs("div", { className: "ki-data-nav ki-data-pages", onKeyDown: jump, children: [
      A.jsx("button", { type: "button", "aria-label": zh ? "上一页" : "Previous page", disabled: !page, onClick: () => change({ page: page - 1 }), children: "←" }),
      A.jsx("span", { role: "status", children: zh ? "第 " + (page + 1) + " 页，共 " + pages + " 页" : "Page " + (page + 1) + " of " + pages }),
      A.jsx("button", { type: "button", "aria-label": zh ? "下一页" : "Next page", disabled: page >= pages - 1, onClick: () => change({ page: page + 1 }), children: "→" }),
    ] }),
    A.jsx("div", { ref: grid, className: "ki-data-grid", tabIndex: 0, role: "region", "aria-label": title,
      onKeyDown: jump, "aria-keyshortcuts": "Home End", title: zh ? "Home 跳到首行，End 跳到末行" : "Home for first row, End for last row",
      children: A.jsxs("table", { "aria-label": title, children: [
        A.jsx("thead", { children: A.jsx("tr", { children: columns.map((name, column) => {
          const current = sort?.column === column;
          return A.jsx("th", { scope: "col", "aria-sort": current ? (sort.desc ? "descending" : "ascending") : undefined,
            children: A.jsxs("button", { type: "button", onClick: () => {
              change({ sort: current && sort.desc ? null : current ? { ...sort, desc: true } : { column, desc: false } });
            }, children: [
              A.jsx("span", { dir: "auto", children: name }),
              A.jsx("span", { "aria-hidden": true, children: current ? (sort.desc ? "↓" : "↑") : "↕" }),
            ] }) }, column);
        }) }) }),
        A.jsx("tbody", { children: visible.slice(start, start + pageSize).map((row, index) => A.jsx("tr", {
          children: row.map((value, column) => A.jsxs("td", { dir: "auto", className: typeof value === "number" ? "number" : undefined,
            children: [
              column === 0 && A.jsx("input", { type: "checkbox", checked: checked.has(rowIndex.get(row)), onChange: () => toggle(row),
                "aria-label": zh ? "选择第 " + (start + index + 1) + " 行" : "Select row " + (start + index + 1) }),
              filterButton(value, column),
            ] }, column)),
        }, rowIndex.get(row))) }),
      ] }) }),
    !visible.length && A.jsx("p", { children: rows.length ? (zh ? "未找到匹配行" : "No matching rows") : zh ? "暂无数据" : "No data" }),
  ] });
}

function kiPresentScale(series) {
  let low = 0, high = 0;
  for (const row of series) for (const value of row.values) {
    low = Math.min(low, value);
    high = Math.max(high, value);
  }
  // Include zero, and normalize before subtracting so opposite extremes
  // cannot overflow the range. An all-zero series lies on the bottom axis.
  const scale = Math.max(Math.abs(low), high) || 1;
  const top = high / scale, bottom = low / scale;
  return { low, high, y: value => top === bottom ? 1 : (top - value / scale) / (top - bottom) };
}

function kiChartColumns({ series, unit }, lang) {
  return [lang === "zh-CN" ? "类别" : "Category", ...series.map(s => s.name + (unit ? " (" + unit + ")" : ""))];
}

function KiPresentChart({ data, lang, id, closed }) {
  const { title, labels, series, unit } = data, zh = lang === "zh-CN";
  const [view, update] = kiPresentState(id && "ki_chart:" + id, { point: 0, expanded: false });
  const { point, expanded } = view;
  const choose = point => { if (view.point !== point) update({ ...view, point }); };
  const [width, resize] = _.useState(0), ref = _.useRef(null);
  _.useLayoutEffect(() => {
    const plot = ref.current;
    if (!plot) return;
    const observer = new ResizeObserver(() => resize(plot.clientWidth));
    observer.observe(plot);
    resize(plot.clientWidth);
    return () => observer.disconnect();
  }, [closed]);
  const index = Math.min(point, labels.length - 1);
  const scale = _.useMemo(() => kiPresentScale(series), [series]);
  const axis = new Intl.NumberFormat(lang, { maximumSignificantDigits: 3, notation: "compact" });
  const tick = number => {
    const text = axis.format(number);
    return text.length > 8 ? number.toExponential(1) : text;
  };
  const left = Math.max(tick(scale.low).length, tick(scale.high).length) * 7 + 10;
  const plotWidth = Math.max(1, width - left - 4), step = plotWidth / labels.length;
  const x = i => left + (i + .5) * step, y = value => 10 + 130 * scale.y(value);
  const barWidth = .76 * step / series.length;
  const color = i => "var(--ki-series-" + i % 6 + ")";
  const selected = row => row.values[index].toLocaleString(lang, { maximumSignificantDigits: 16 }) + (unit ? " " + unit : "");
  function pick(event) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - bounds.left) * width / bounds.width;
    choose(Math.max(0, Math.min(labels.length - 1, Math.floor((px - left) / step))));
  }
  function arrow(delta, label) {
    return A.jsx("button", { type: "button", "aria-label": label, disabled: index + delta < 0 || index + delta >= labels.length,
      onClick: () => choose(index + delta), children: delta === -1 ? "←" : "→" });
  }
  const table = _.useMemo(() => ({
    title, columns: kiChartColumns(data, lang),
    rows: labels.map((name, i) => [name, ...series.map(s => s.values[i])]),
  }), [data, lang]);
  return A.jsxs("div", { className: "ki-data-chart", hidden: closed, children: [
    !closed && A.jsxs("svg", { ref, width: "100%", height: 170, role: "img", "aria-label": title,
      onPointerMove: event => { if (event.pointerType === "mouse") pick(event); }, onClick: pick, children: [
        A.jsx("rect", { x: x(index) - step / 2, y: 4, width: step, height: 142, fill: "var(--wb-fill-1)" }),
        [...new Set([scale.high, 0, scale.low])].filter(value => value === 0 || Math.abs(y(value) - y(0)) > 14).map(value => A.jsxs("g", { children: [
          A.jsx("line", { x1: left, x2: width, y1: y(value), y2: y(value), stroke: value === 0 ? "var(--wb-dim)" : "var(--wb-line)" }),
          A.jsx("text", { x: left - 6, y: y(value) + 4, textAnchor: "end", children: tick(value) }),
        ] }, value)),
        series.map((row, s) => data.type === "line" ? A.jsxs("g", { children: [
          A.jsx("polyline", { points: row.values.map((v, i) => x(i) + "," + y(v)).join(" "), strokeWidth: 2,
            stroke: color(s), strokeLinejoin: "round", fill: "none" }),
          A.jsx("circle", { cx: x(index), cy: y(row.values[index]), r: 4, fill: color(s) }),
        ] }, s) : A.jsx("g", { fill: color(s), children: row.values.map((value, i) =>
          A.jsx("rect", { x: x(i) + (s - series.length / 2) * barWidth, y: Math.min(y(value), y(0)),
            width: barWidth, height: Math.abs(y(value) - y(0)), opacity: index === i ? 1 : .72 }, i)) }, s)),
        labels.map((label, i) => {
          // Use equally spaced ticks that fit. The selected label below always stays whole.
          const stride = Math.ceil(52 / step);
          if (i % stride) return null;
          const pos = Math.min(width - 27, Math.max(left + 23, x(i)));
          const chars = Array.from(label);
          return A.jsx("text", { x: pos, y: 161, textAnchor: "middle",
            children: chars.length > 6 ? chars.slice(0, 5).join("") + "…" : label }, i);
        }),
      ] }),
    A.jsxs("div", { className: "ki-data-nav", children: [
      arrow(-1, zh ? "上一个数据点" : "Previous data point"),
      A.jsx("strong", { dir: "auto", children: labels[index] }),
      arrow(1, zh ? "下一个数据点" : "Next data point"),
    ] }),
    A.jsxs("div", { className: "ki-data-legend", role: "status", "aria-atomic": true, children: [
      A.jsx("span", { className: "ki-sr-only", children: labels[index] }),
      series.map((row, i) => A.jsxs("div", { children: [
        A.jsx("i", { style: { backgroundColor: color(i) }, "aria-hidden": true }),
        A.jsx("span", { dir: "auto", children: row.name }),
        A.jsx("b", { children: selected(row) }),
      ] }, i)),
    ] }),
    A.jsxs("details", { open: expanded, onToggle: event => {
      if (event.currentTarget.open !== expanded) update({ ...view, expanded: event.currentTarget.open });
    }, children: [
      A.jsx("summary", { children: zh ? "查看数据" : "View data" }),
      A.jsx(KiPresentTable, { data: table, lang, id, closed: closed || !expanded }),
    ] }),
  ] });
}
