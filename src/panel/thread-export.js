var LF = [githubMarkdown, hardBreaks, cC];
function RF(e) {
  const t = document.createElement("div");
  const n = (0, ReactDOM.createRoot)(t);
  flushSync(() => {
    n.render(
      jsx(Markdown, {
        remarkPlugins: LF,
        children: e,
      })
    );
  });
  const r = t.innerHTML;
  n.unmount();
  return r;
}
function TurnSelection({
  turns: e,
  selected: t,
  onSelectedChange: n,
  onExit: r,
  onToast: i,
  chatId: a,
  language: o,
  minHeight: s,
}) {
  const c = (e, t) => translateMessage(o, e, t);
  const l = e.filter((e) => t.has(e.id));
  const u = e.length > 0 && l.length === e.length;
  const d = (e) => ({
    cutOff: c("run.truncatedLength"),
    source: c("export.source"),
    image: c("export.image"),
    file: c("export.file"),
    exportedAt: c("export.exportedAt", {
      time: BF(e),
    }),
    aiDisclaimer: c("export.aiDisclaimer"),
  });
  const m = async () => {
    if (l.length === 0) return i("error", c("turnSelect.empty"));
    const e = new Date();
    const n = (a ? await historyTitle(a).catch(() => undefined) : undefined) ?? Xw(l[0]);
    const r = qw(l, t, d(e));
    kiRequestMarkdown(Jw(n, r, d(e)), Yw(n, e), i, o);
  };
  return jsx("div", {
    className: "wb-composer wb-turn-bar",
    style: s
      ? {
          minHeight: s,
        }
      : undefined,
    children: jsxs("div", {
      className: "wb-turn-bar-row",
      children: [
        jsxs("button", {
          type: "button",
          role: "checkbox",
          "aria-checked": u,
          className: "wb-turn-bar-all",
          onClick: () => n(u ? new Set() : new Set(e.map((e) => e.id))),
          children: [
            jsx("span", {
              className: u ? "wb-turn-check is-on" : "wb-turn-check",
              "aria-hidden": true,
              children: u && jsx(Ae, {}),
            }),
            c("turnSelect.all"),
          ],
        }),
        jsx("span", {
          className: "wb-turn-bar-count",
          children: c("turnSelect.count", {
            count: l.length,
          }),
        }),
        jsx("span", {
          className: "wb-input-grow",
        }),
        jsx(
          KiReplyCopy,
          {
            kind: "turns",
            lang: o,
            count: l.length,
            onToast: i,
            getText: () => qw(l, t, d(new Date())),
          },
          JSON.stringify(l.map((row) => row.id))
        ),
        jsxs("button", {
          type: "button",
          className: "wb-turn-bar-action",
          onClick: () => void m(),
          children: [
            jsx(Ue, {
              "aria-hidden": true,
            }),
            c("turnSelect.export"),
          ],
        }),
        jsx("button", {
          type: "button",
          className: "wb-icon-button",
          onClick: r,
          "aria-label": c("turnSelect.exit"),
          children: jsx(dt, {
            className: "h-4 w-4",
            "aria-hidden": true,
          }),
        }),
      ],
    }),
  });
}
function BF(e) {
  const t = (e) => String(e).padStart(2, "0");
  return `${e.getFullYear()}-${t(e.getMonth() + 1)}-${t(e.getDate())} ${t(e.getHours())}:${t(e.getMinutes())}`;
}
