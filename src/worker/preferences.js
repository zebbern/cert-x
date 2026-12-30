var ej = "approve_for_me";
var tj = "sidepanel_approval_mode";
function nj(e) {
  return e === "full_access" || e === "approve_for_me" ? e : ej;
}
async function rj() {
  return nj((await chrome.storage.local.get(tj))[tj]);
}
