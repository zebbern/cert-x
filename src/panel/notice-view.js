const noticeActions = {
  continueReply: "notice.action.continueReply",
  compact: "notice.action.compact",
  retry: "notice.action.retry",
  retryConfigured: "notice.action.resend",
  openSettings: "notice.action.settings",
  editTurn: "notice.action.editTurn",
};
const noticeIcons = {
  info: Ke,
  warn: ct,
  error: Fe,
};
function PanelNotice({ level, text, action, onAction, variant, language = currentLanguage() }) {
  // Saved timelines may still refer to the old account buttons.
  if (["signin", "relogin", "upgrade"].includes(action)) action = "openSettings";
  const status = variant === "status";
  const Icon = status ? Le : noticeIcons[level];
  const actions = action === "retryConfigured" ? ["openSettings", action] : [action];
  return jsxs("div", {
    className: mergeClasses("wb-notice", "wb-notice-" + level, status && "wb-notice-status"),
    children: [
      jsxs("div", {
        className: "wb-notice-body",
        children: [
          jsx(Icon, {
            className: "mt-0.5 h-3.5 w-3.5 shrink-0",
            "aria-hidden": true,
          }),
          jsx("span", {
            className: "wb-notice-text",
            children: text,
          }),
        ],
      }),
      onAction &&
        noticeActions[action] &&
        jsx("span", {
          className: "wb-notice-actions",
          children: actions.map((name, index) =>
            jsx(
              "button",
              {
                type: "button",
                className:
                  "wb-btn wb-btn--26 " +
                  (actions.length > 1 && index === 0 ? "wb-btn--primary" : "wb-btn--secondary"),
                onClick: () => onAction(name),
                children: translateMessage(language, noticeActions[name]),
              },
              name
            )
          ),
        }),
    ],
  });
}
