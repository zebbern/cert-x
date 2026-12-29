// Independent of the modules it monitors. The plain reload link also works
// if this file is missing. A local load has no artificial timeout.
(() => {
  const status = document.getElementById("startup");
  const message = status.querySelector("span"), retry = status.querySelector("a");
  const settings = !!document.querySelector("main[inert]");
  const params = new URLSearchParams(location.search);
  const section = params.get("section") || "models";
  const zh = () => (params.get("lang") || document.documentElement.lang) === "zh-CN";
  const notify = (name, failed) => {
    if (settings && parent !== window) parent.postMessage({ type: "settings-ready", section: name, failed }, location.origin);
  };
  function ready(name = section) {
    if (!status.isConnected) return;
    const recovering = status.getAttribute("role") === "alert" ||
      performance.getEntriesByType("navigation")[0]?.type === "reload";
    window.removeEventListener("error", onError, true);
    status.remove();
    if (recovering && document.activeElement === document.body) {
      const target = settings ? document.querySelector("main > section:not([hidden]) :is(h1,h2)") || document.querySelector("main")
        : document.querySelector("#root .wb-editor") || document.getElementById("root");
      if (target.tabIndex < 0) target.tabIndex = -1;
      target.focus({ preventScroll: true });
    }
    notify(name, false);
  }
  function fail() {
    if (!status.isConnected) return;
    status.setAttribute("role", "alert");
    message.textContent = zh()
      ? (settings ? "无法加载设置。" : "无法打开 cert-x。") + "如果重试后仍然失败，请重新加载扩展程序。"
      : (settings ? "Could not load settings. " : "Could not open cert-x. ") + "If retrying fails, reload the extension.";
    retry.textContent = zh() ? "重试" : "Retry";
    if (document.activeElement === document.body) retry.focus();
    notify(section, true);
  }
  function onError(event) {
    if (event.target instanceof HTMLScriptElement || event.error) fail();
  }
  if (zh()) {
    message.textContent = settings ? "正在加载设置…" : "正在打开 cert-x…";
    retry.textContent = "重新加载";
  }
  // Reload the same document so an embedded settings retry keeps the route
  // and does not create a second browser history entry.
  retry.addEventListener("click", event => {
    event.preventDefault();
    location.reload();
  });
  window.addEventListener("error", onError, true);
  globalThis.certXStartup = { ready, fail };
})();
