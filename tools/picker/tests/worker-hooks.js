globalThis.kiTest = {
  kiMark,
  setTab: je,
  kiNotify,
  kiIcon,
  kiFocus,
  refs: le,
  get tools() {
    return mP;
  },
  setBrowseDecide(f) {
    kiBrowseDecide = f;
  },
  browseRun: kiBrowseRun,
  async browseReady() {
    await kiBrowseLoad();
    return kiBrowseReady();
  },
  setStreamIdle(ms) {
    streamIdleTimeoutMs = ms;
  },
};
