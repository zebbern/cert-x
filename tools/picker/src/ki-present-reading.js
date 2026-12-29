// These are model-supplied references. Rendering a citation never visits it.
function kiReadingUrl(raw) {
  try {
    const url = new URL(raw);
    if (url.username || url.password || !["https:", "http:"].includes(url.protocol)) return null;
    return url;
  } catch { return null; }
}

function KiReadingSources({ data, lang, selections = [] }) {
  const zh = lang === "zh-CN";
  return A.jsxs("div", { className: "ki-reading-sources", children: [
    A.jsx("p", { className: "ki-reading-note", children: zh
      ? "引用由模型提供，尚未核实。" : "These sources were supplied by the model and haven’t been verified." }),
    A.jsx("ol", { children: data.sources.map((source, index) => {
      const match = kiPassageMatch(source, selections);
      return A.jsxs("li", { children: [
        A.jsx("p", { dir: "auto", children: source.claim }),
        KiPassageLink({ source, lang }),
        source.quote && A.jsx("blockquote", { className: "ki-passage-quote", dir: "auto", children: source.quote }),
        A.jsx(KiPassageActions, { source, lang, match, selections }),
      ] }, index);
    }) }),
  ] });
}

function kiReadingVoices(engine) {
  // Never let the browser substitute its default, possibly online, service.
  try { return engine.getVoices().filter(voice => voice.localService === true); }
  catch { return []; }
}

// One player per panel. A card that leaves the transcript can only stop its
// own utterance, and a late callback must not change a newer player's state.
let kiReadingActive = null;
function kiReadingStop(owner, next = "idle") {
  const job = kiReadingActive;
  if (!job || job.owner !== owner) return;
  kiReadingActive = null;
  try {
    job.engine.cancel();
    if (job.engine.paused) job.engine.resume();
  } catch { if (next) next = "failed"; }
  if (next) job.update(next);
}

function kiReadingPlay(engine, owner, text, selected, rate, update) {
  // Browsers can replace voice objects when the installed list changes.
  const voice = selected?.localService && kiReadingVoices(engine).find(item => item.voiceURI === selected.voiceURI);
  if (!voice) return update("unavailable");
  if (kiReadingActive) kiReadingStop(kiReadingActive.owner);
  const job = { engine, owner, update };
  kiReadingActive = job;
  update("starting");
  // Send one sentence at a time so long replies don't have to fit inside
  // one voice's utterance length limit. Keep the current sentence alive.
  const sentences = new Intl.Segmenter(undefined, { granularity: "sentence" }).segment(text)[Symbol.iterator]();
  function next() {
    if (kiReadingActive !== job) return;
    const { done, value } = sentences.next();
    if (done) { kiReadingActive = null; update("finished"); return; }
    try {
      const speech = job.current = new SpeechSynthesisUtterance(value.segment);
      speech.voice = voice;
      speech.lang = voice.lang;
      speech.rate = rate;
      const active = () => kiReadingActive === job && job.current === speech;
      speech.onstart = () => { if (active()) update("speaking"); };
      speech.onend = () => { if (active()) next(); };
      speech.onerror = () => { if (active()) { kiReadingActive = null; update("failed"); } };
      engine.speak(speech);
    } catch { kiReadingActive = null; update("failed"); }
  }
  next();
}

function KiReadingAloud({ data, lang, id }) {
  const zh = lang === "zh-CN";
  const engine = typeof SpeechSynthesisUtterance === "function" && globalThis.speechSynthesis;
  const owner = _.useRef(null);
  const [voices, setVoices] = _.useState(() => kiReadingVoices(engine));
  const [chosen, setChosen] = _.useState("");
  const [rate, setRate] = _.useState(1);
  const [phase, setPhase] = _.useState("idle");
  const refresh = () => setVoices(kiReadingVoices(engine));
  _.useEffect(() => {
    if (!engine) return;
    engine.addEventListener?.("voiceschanged", refresh);
    refresh();
    return () => engine.removeEventListener?.("voiceschanged", refresh);
  }, [engine]);
  _.useEffect(() => {
    setPhase("idle");
    const stop = () => kiReadingStop(owner);
    window.addEventListener("pagehide", stop);
    return () => { window.removeEventListener("pagehide", stop); kiReadingStop(owner, null); };
  }, [id, data.text]);
  const voice = voices.find(item => item.voiceURI === chosen)
    || voices.find(item => item.lang?.startsWith(zh ? "zh" : "en"))
    || voices.find(item => item.default) || voices[0];
  const playing = phase === "speaking" || phase === "starting", active = playing || phase === "paused";
  function toggle() {
    if (!active) return kiReadingPlay(engine, owner, data.text, voice, rate, setPhase);
    if (kiReadingActive?.owner !== owner) return;
    try {
      playing ? engine.pause() : engine.resume();
      setPhase(playing ? "paused" : "speaking");
    } catch { kiReadingStop(owner, "failed"); }
  }
  const unavailable = !engine || !voice || phase === "unavailable";
  const status = !engine ? (zh ? "当前浏览器不支持朗读。" : "Read aloud is unavailable in this browser.")
    : unavailable ? (zh ? "没有可用的本机语音。安装系统语音后重试。" : "No on-device voice is available. Install a system voice and try again.")
    : phase === "failed" ? (zh ? "朗读失败。请重试或换个语音。" : "Playback failed. Try again or choose another voice.")
    : phase === "finished" ? (zh ? "朗读完毕" : "Finished reading")
    : phase === "paused" ? (zh ? "已暂停" : "Paused")
    : phase === "starting" ? (zh ? "正在准备…" : "Starting…")
    : phase === "speaking" ? (zh ? "正在朗读" : "Reading aloud")
    : zh ? "仅使用本机语音" : "Uses an on-device voice";
  const playLabel = playing ? (zh ? "暂停" : "Pause") : active ? (zh ? "继续" : "Resume") : (zh ? "播放" : "Play");
  return A.jsxs("div", { className: "ki-reading-aloud", children: [
    A.jsx("p", { className: "ki-reading-text", dir: "auto", children: data.text }),
    (active || !unavailable) && A.jsxs("div", { className: "ki-reading-controls", children: [
      A.jsx("button", { type: "button", onClick: toggle, disabled: phase === "starting", children: playLabel }),
      active && A.jsx("button", { type: "button", onClick: () => kiReadingStop(owner), children: zh ? "停止" : "Stop" }),
      A.jsx("select", { value: rate, disabled: active, "aria-label": zh ? "语速" : "Playback speed",
        onChange: event => setRate(Number(event.target.value)),
        children: [0.75, 1, 1.25, 1.5, 2].map(value => A.jsx("option", { value, children: value + "×" }, value)) }),
      voices.length > 1 && A.jsx("select", { className: "ki-reading-voice", "aria-label": zh ? "本机语音" : "On-device voice",
        value: voice.voiceURI, disabled: active, onChange: event => setChosen(event.target.value),
        children: voices.map(item => A.jsx("option", { value: item.voiceURI, children: item.name + " · " + item.lang }, item.voiceURI)) }),
    ] }),
    A.jsx("p", { className: "ki-reading-note", role: phase === "failed" ? "alert" : "status", children: status }),
    engine && unavailable && !active && A.jsx("button", { type: "button", onClick: () => { refresh(); setPhase("idle"); },
      children: zh ? "重试" : "Try again" }),
  ] });
}
