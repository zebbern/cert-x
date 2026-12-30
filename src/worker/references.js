var b = `webbridge.refSequence.reservedThrough`,
  x = `webbridge.refSequence`,
  S = 1e6,
  C = 0,
  ee = -1,
  w;
async function te() {
  if (!(C > 0 && C <= ee)) {
    if (w) return w;
    w = ne();
    try {
      await w;
    } finally {
      w = void 0;
    }
  }
}
async function ne() {
  if (typeof chrome > `u` || !chrome.storage?.local)
    throw Error(`Element references require persistent extension storage.`);
  if (typeof navigator > `u` || !navigator.locks?.request)
    throw Error(`Element references require Web Locks to reserve unique numbers.`);
  await navigator.locks.request(x, async () => {
    let e = (await chrome.storage.local.get(b))[b],
      t = e === void 0 ? 0 : e;
    if (typeof t != `number` || !Number.isSafeInteger(t) || t < 0)
      throw Error(`Invalid persistent element reference counter; refusing to reuse numbers.`);
    let n = t + S;
    if (!Number.isSafeInteger(n)) throw Error(`Element reference number space is exhausted.`);
    (await chrome.storage.local.set({
      [b]: n,
    }),
      (C = t + 1),
      (ee = n));
  });
}
function re() {
  if (C <= 0 || C > ee)
    throw Error(
      `Element reference number range is unavailable or exhausted; prepare a new observation first.`
    );
  return C++;
}
var ie = new Map(),
  ae = new Set([
    `button`,
    `link`,
    `textbox`,
    `checkbox`,
    `radio`,
    `combobox`,
    `listbox`,
    `menuitem`,
    `menuitemcheckbox`,
    `menuitemradio`,
    `option`,
    `searchbox`,
    `slider`,
    `spinbutton`,
    `switch`,
    `tab`,
    `treeitem`,
  ]);
