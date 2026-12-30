function initializeBrowserEvents() {
  (listenForPageDialogs(),
    O(new Kt()),
    O(new Xt()),
    O(new cn()),
    O(new pn()),
    O(new Sn()),
    O(new Dr()),
    O(new zr()),
    O(new Qr()),
    O(new ei()),
    O(new ti()),
    O(new ri()),
    O(new ci()),
    O(new vi()),
    O(new yi()),
    O(new bi()),
    O(new Si()),
    O(new Ei()),
    O(new Di()),
    O(new Oi()),
    O(new ji()),
    O(new Mi()),
    O(new Ni()),
    O(new Pi()),
    O(new Bi()),
    O(new Vi()),
    O(new Ui()),
    O(new Wi()),
    O(new Ki()),
    O(new Yi()),
    O(new ta()),
    O(new na()),
    O(new ra()),
    O(new _a()),
    O(new va()),
    O(new ya()));
}
async function Ba(e, t) {
  let n = Ra.get(e);
  if (!n) throw Error(`Unknown tool: ${e}. Available: ${[...Ra.keys()].join(`, `)}`);
  let r = t._tabId,
    i = t._session;
  (r != null &&
    e !== `close_tab` &&
    e !== `list_tabs` &&
    e !== `list_browser_tabs` &&
    e !== `attach_tab` &&
    e !== `activate_tab` &&
    e !== `close_session` &&
    e !== `save_file` &&
    (await T(r), Fa(i, r)),
    e === `close_session` && Ia(i));
  let a = await n.execute(t);
  return (
    (e === `navigate` || e === `find_tab` || e === `attach_tab` || e === `activate_tab`) &&
      typeof a.tabId == `number` &&
      Fa(i, a.tabId),
    a
  );
}
