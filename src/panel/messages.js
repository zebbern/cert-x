var Ww = React.memo(function ({
  text: e,
  streaming: t,
  showCopy: n = true,
  language: r,
  turnId: a,
  onStartTurnSelect: o,
  cutOff,
}) {
  const s = r ?? currentLanguage();
  const c = (e, t) => translateMessage(s, e, t);
  const g = xC(e, t);
  const v = t || g.length < e.length;
  return jsx("div", {
    className: "wb-msg",
    children: jsxs("div", {
      className: "wb-assistant",
      children: [
        jsx("div", {
          className: "wb-assistant-body",
          children:
            g.length > 0 &&
            jsx(gC, {
              text: g,
              growing: v,
            }),
        }),
        !t &&
          n &&
          e.length > 0 &&
          jsxs("div", {
            className: "wb-feedback",
            children: [
              jsx(KiReplyCopy, {
                kind: "message",
                lang: s,
                getText: () => (cutOff ? "> " + c("run.truncatedLength") + "\n\n" + e : e),
              }),
              a &&
                o &&
                jsxs("button", {
                  type: "button",
                  onClick: () => o(a),
                  "aria-label": c("turnSelect.enterAria"),
                  className: "wb-mini-action",
                  children: [
                    jsx(it, {
                      className: "h-3 w-3",
                      "aria-hidden": true,
                    }),
                    c("turnSelect.enter"),
                  ],
                }),
            ],
          }),
      ],
    }),
  });
});
var Gw = 40;
