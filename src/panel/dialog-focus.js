var dialogBackdropSelector = ".wb-dialog-backdrop";
function outsideMenu(e, t) {
  return !(
    (e instanceof Node && t?.contains(e)) ||
    (e instanceof Element && e.closest(dialogBackdropSelector))
  );
}
function hasUserTurns(e) {
  return e.some((e) => e.kind === "user");
}
function hasDraftContent({ draft: e, mentionedTabCount: t, attachmentCount: n, hasSlashChip: r }) {
  return e.trim() !== "" || t > 0 || n > 0 || r;
}
function newTaskAction(e) {
  return e.running
    ? "confirm-running"
    : hasDraftContent(e)
      ? "confirm-discard"
      : hasUserTurns(e.timeline)
        ? "go"
        : "noop";
}
function switchModelAction(e) {
  return e.running ? "confirm-running" : hasUserTurns(e.timeline) ? "confirm-discard" : "apply";
}
var eF = 0.75;
var tF = 0.4;
var nF = 0.1;
