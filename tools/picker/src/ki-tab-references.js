// Resolve the host UI on first use and keep component identities stable.
let kiSourceViews;
function kiReferenceViews() {
  return kiSourceViews ??= kiCreateReferenceViews({
    React:_, jsx:A, translate:f, PageIcon:CI, CheckIcon:Nt,
    PassageLink:KiPassageLink, PassageActions:KiPassageActions,
  });
}
