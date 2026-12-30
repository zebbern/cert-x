function KiBuildVersion({ lang }) {
  const zh = lang === "zh-CN";
  const [id, setId] = (0, _.useState)("");
  const [message, setMessage] = (0, _.useState)("");
  (0, _.useEffect)(() => {
    let active = true;
    fetch(chrome.runtime.getURL("pages/build.json")).then(response => response.json())
      .then(build => { if (active && build.version === vk()) setId(build.id); })
      .catch(() => {}); // The manifest version is still useful on a partial install.
    return () => { active = false; };
  }, []);
  const version = "cert-x " + vk();
  // The first twelve hex digits fit in the header. Copy the full identifier.
  const label = version + (id ? " · " + id.slice(0, 12) : "");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(version + (id ? " · " + id : ""));
      setMessage(zh ? "已复制" : "Copied");
    } catch {
      setMessage(zh ? "复制失败" : "Copy failed");
    }
  };
  return (0, A.jsx)("button", { type: "button", className: "ki-settings-version",
    title: label, "aria-label": (zh ? "复制版本信息 " : "Copy version ") + label, onClick: copy,
    onBlur: () => setMessage(""), onMouseLeave: () => setMessage(""),
    children: (0, A.jsx)("span", { role: "status", children: message || (0, A.jsxs)(A.Fragment, {
      children: [version, id && (0, A.jsx)("span", { className: "ki-build-id", children: " · " + id.slice(0, 12) })],
    }) }) });
}

function KiSetup({ lang, connections, onOpen, missing }) {
  const zh = lang === "zh-CN", hasProvider = connections.length > 0;
  const message = missing ? (zh ? "首选模型不可用。" : "Preferred model unavailable.") : hasProvider
    ? (zh ? "暂时没有可用的模型。请检查提供方设置。" : "No models are available. Check your provider settings.")
    : (zh ? "连接模型即可开始对话。" : "Connect a model to start chatting.");
  const action = hasProvider
    ? (zh ? "检查提供方" : "Review provider")
    : (zh ? "添加提供方" : "Add a provider");
  return (0, A.jsxs)("div", { className: "ki-setup", children: [
    (0, A.jsx)("p", { children: message }),
    (0, A.jsx)("button", { type: "button", className: "ki-setup-action",
      onClick: () => onOpen("models", hasProvider ? (missing?.connectionId || (connections.length === 1 ? connections[0].id : null)) : "new"),
      children: action }),
  ] });
}

function KiDemo({ language, active }) {
  const [started, setStarted] = (0, _.useState)(false);
  const [error, setError] = (0, _.useState)(false);
  const video = (0, _.useRef)(null);
  (0, _.useEffect)(() => {
    const pause = () => { if (!active || document.hidden) video.current?.pause(); };
    pause();
    document.addEventListener("visibilitychange", pause);
    return () => document.removeEventListener("visibilitychange", pause);
  }, [active]);
  return (0, A.jsxs)("div", { className: "wb-home-welcome-video", children: [
    (0, A.jsx)("video", { ref: video, poster: chrome.runtime.getURL("media/welcome/browser-intro-poster.jpg"),
      "aria-label": f(language, "welcome.videoLabel"), muted: true, playsInline: true,
      controls: started, tabIndex: started ? 0 : -1, preload: "none", onError: () => setError(true) }),
    !started && (0, A.jsx)("button", { className: "ki-play-demo", type: "button", onClick: () => {
      const player = video.current;
      player.src = chrome.runtime.getURL("media/welcome/browser-intro.mp4");
      setStarted(true);
      player.play().catch(reason => { if (reason.name !== "AbortError") setError(true); });
      player.focus();
    }, children: language === "zh-CN" ? "播放演示" : "Play demo" }),
    error && (0, A.jsx)("p", { className: "wb-home-welcome-error", role: "status", children: f(language, "welcome.videoFailed") }),
  ] });
}
