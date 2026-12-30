function Wn(e) {
  return e.kind === "tool" && e.subagent !== undefined;
}
function Gn(e) {
  const t = [];
  for (let n of e) {
    if (!Wn(n)) {
      t.push({
        type: "item",
        item: n,
      });
      continue;
    }
    const e = t[t.length - 1];
    if (e?.type === "subtasks") {
      e.items.push(n);
    } else {
      t.push({
        type: "subtasks",
        id: `sub:${n.id}`,
        items: [n],
      });
    }
  }
  return t;
}
var Kn = new Set(["user", "assistant", "permission", "handoff", "replay"]);
var qn = new Set(["tool", "reasoning"]);
var Jn = 4;
var Yn = {
  navigate: "tool.navigate",
  snapshot: "tool.snapshot",
  read_page: "tool.read_page",
  find: "tool.find",
  find_tab: "tool.find_tab",
  list_tabs: "tool.list_tabs",
  close_session: "tool.close_session",
  mouse_click: "tool.click",
  key_type: "tool.key_type",
  send_keys: "tool.send_keys",
  dialog: "tool.dialog",
  drag: "tool.drag",
  network: "tool.network",
  save_as_pdf: "tool.save_as_pdf",
  upload: "tool.upload",
  delete_skill: "tool.delete_skill",
  await_user_action: "tool.await_user_action",
  screenshot: "tool.screenshot",
  click: "tool.click",
  fill: "tool.fill",
  input: "tool.input",
  key: "tool.key",
  press_key: "tool.press_key",
  scroll: "tool.scroll",
  hover: "tool.hover",
  select: "tool.select",
  select_option: "tool.select_option",
  evaluate: "tool.evaluate",
  wait: "tool.wait",
  tab: "tool.tab",
  create_tab: "tool.create_tab",
  close_tab: "tool.close_tab",
  agent: "tool.agent",
  skill: "tool.skill",
  save_skill: "tool.save_skill",
  run_saved_skill: "tool.run_saved_skill",
};
var Xn = {
  navigate: "url",
  find_tab: "url",
  evaluate: null,
  network: null,
  scroll: null,
  dialog: null,
  find: "query",
  click: "selector",
  mouse_click: "selector",
  fill: "selector",
  hover: "selector",
  select_option: "selector",
  key_type: "text",
  send_keys: "keys",
  drag: "from",
  agent: "description",
  skill: "skill",
  save_skill: "name",
  save_as_pdf: "file_name",
};
var Zn = 60;
function Qn(e) {
  return typeof e == "string"
    ? e.trim() || null
    : (Array.isArray(e) && e.every((e) => typeof e == "string") && e.join(" ")) || null;
}
function $n(e) {
  const t = (/^https?:\/\//i.test(e) ? e.replace(/^https?:\/\//i, "").replace(/\/$/, "") : e)
    .replace(/\s+/g, " ")
    .trim();
  return t.length > Zn ? `${t.slice(0, Zn)}…` : t;
}
function er(e, t) {
  if (typeof t == "string") return $n(t);
  if (typeof t != "object" || !t || Array.isArray(t)) return "";
  const n = t;
  const r = Xn[e.replace(/^browser_/, "")];
  if (r === null) return "";
  let i = null;
  if (r === undefined) {
    for (let e of Object.values(n)) {
      i = Qn(e);
      if (i !== null) break;
    }
  } else i = Qn(n[r]);
  return i === null ? "" : $n(i);
}
function tr(e, t = currentLanguage()) {
  const n = e.replace(/^browser_/, "");
  const r = Yn[n];
  return r ? translateMessage(t, r) : n.replace(/_/g, " ");
}
function nr(e) {
  const t = [];
  let n = [];
  const r = (e) => {
    if (n.length !== 0) {
      if (n.filter((e) => e.kind === "tool" || e.kind === "reasoning").length >= 2 || n.some(Wn))
        t.push({
          type: "group",
          id: `grp:${n[0].id}`,
          items: n,
          ...(e === undefined
            ? {}
            : {
                closedBy: e,
              }),
        });
      else
        for (let e of n)
          t.push({
            type: "item",
            item: e,
          });
      n = [];
    }
  };
  for (let i of e) {
    if (i.kind === "notice") {
      r(i.level);
      t.push({
        type: "item",
        item: i,
      });
      continue;
    }
    if (Kn.has(i.kind)) {
      r();
      t.push({
        type: "item",
        item: i,
      });
      continue;
    }
    if (qn.has(i.kind)) {
      n.push(i);
      continue;
    }
    r();
    t.push({
      type: "item",
      item: i,
    });
  }
  r();
  return t;
}
function rr(e, t = currentLanguage(), n) {
  const r = e.filter((e) => e.kind === "tool");
  const i = ir(
    e.flatMap((e) =>
      e.kind === "tool"
        ? [tr(e.name, t)]
        : e.kind === "reasoning" && e.text.trim().length > 0
          ? [translateMessage(t, "reasoning.label")]
          : []
    )
  );
  const a = r.filter((e) => e.isError || e.status === "error").length;
  const o = n === "warn" || n === "error";
  const s =
    r.some((e) => e.status === "running") || e.some((e) => e.kind === "reasoning" && e.streaming)
      ? "running"
      : a > 0 || o
        ? "error"
        : "success";
  return {
    trail: ar(i).join(" -> "),
    status: s,
    errorCount: a,
    alert: o,
  };
}
function ir(e) {
  const t = [];
  let n = "";
  let r = 0;
  const i = () => {
    if (n) {
      t.push(r > 1 ? `${n} ×${r}` : n);
    }
  };
  for (let t of e) {
    if (t === n) {
      r += 1;
      continue;
    }
    i();
    n = t;
    r = 1;
  }
  i();
  return t;
}
function ar(e) {
  return e.length <= Jn ? [...e] : [e[0], "...", e[e.length - 1]];
}
