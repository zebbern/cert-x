var cF = 2e5;
var lF = 2 * 1024 * 1024;
var uF = 20 * 1024 * 1024;
var dF = 20 * 1024 * 1024;
var fF = 4096;
var pF = [
  {
    ext: ".xlsx",
    target: "csv",
  },
  {
    ext: ".xlsm",
    target: "csv",
  },
  {
    ext: ".xls",
    target: "csv",
  },
  {
    ext: ".doc",
    target: "docx",
  },
];
var mF = class extends Error {
  constructor(e) {
    super(`Unsupported file type: ${e}`);
    this.fileName = e;
    this.name = "UnsupportedAttachmentError";
  }
};
var hF = class extends Error {
  constructor(e, t) {
    super(`Convert to ${t} first: ${e}`);
    this.fileName = e;
    this.target = t;
    this.name = "ConvertFirstError";
  }
};
var gF = class extends Error {
  constructor(e) {
    super(`No extractable text: ${e}`);
    this.fileName = e;
    this.name = "ScannedOrEmptyError";
  }
};
var _F = class extends Error {
  constructor(e) {
    super(`Password-protected file: ${e}`);
    this.fileName = e;
    this.name = "EncryptedFileError";
  }
};
var vF = class extends Error {
  constructor(e) {
    super(`Failed to extract text: ${e}`);
    this.fileName = e;
    this.name = "ExtractionFailedError";
  }
};
var yF = class extends Error {
  constructor(e, t, n, r = "chars", i = false) {
    const describe = (a) =>
      r === "bytes"
        ? translateMessage(a, "attach.tooLargeBytes", {
            actual: (t / 1024 / 1024).toFixed(1),
            limit: Math.round(n / 1024 / 1024),
          })
        : i
          ? translateMessage(a, "attach.tooLargeAtLeast", {
              limit: Math.round(n / 1e3),
            })
          : translateMessage(a, "attach.tooLarge", {
              actual: Math.ceil(t / 1e3),
              limit: Math.round(n / 1e3),
            });
    super(describe(currentLanguage()));
    this.describe = describe;
    this.fileName = e;
    this.name = "FileTooLargeError";
  }
};
var bF = {
  ".pdf": kiExtractPdf,
  ".docx": async file => {
    const {extractDocx} = await import("./docx.mjs");
    const text = await extractDocx(file);
    if (!text) throw new gF(file.name);
    return text;
  },
};
var xF = {
  ".pdf": uF,
};
function SF(e, t) {
  const n = e.toLowerCase();
  const r = Object.keys(t).find((e) => n.endsWith(e));
  return r ? t[r] : null;
}
function CF(e) {
  const t = e.toLowerCase();
  const n = Object.keys(xF).find((e) => t.endsWith(e));
  return n === undefined ? lF : xF[n];
}
function wF(e) {
  return e.type.startsWith("image/") && e.type !== "image/svg+xml";
}
function TF(e) {
  return !e.includes(0);
}
async function EF(e) {
  return e.type.startsWith("text/") ? true : TF(new Uint8Array(await e.slice(0, fF).arrayBuffer()));
}
function DF(e) {
  const t = e.toLowerCase();
  return pF.find((e) => t.endsWith(e.ext))?.target ?? null;
}
function OF() {
  return crypto.randomUUID();
}
async function kF(e) {
  const t = new Uint8Array(await e.arrayBuffer());
  let n = "";
  const r = 32768;
  for (let e = 0; e < t.length; e += r) n += String.fromCharCode(...t.subarray(e, e + r));
  return btoa(n);
}
async function AF(e) {
  return {
    name: e.name,
    type: e.type,
    data: await kF(e),
  };
}
function jF(e, t) {
  if (t.length > 2e5) throw new yF(e.name, t.length, cF);
  return {
    id: OF(),
    kind: "file",
    text: t,
    fileName: e.name,
    mimeType: e.type,
    fileSize: e.size,
  };
}
// Read just the local container metadata. Unsupported codecs can still be
// sent to a compatible provider, without requiring local playback.
function measureClip(file, type) {
  const clip = document.createElement(type.startsWith("video/") ? "video" : "audio");
  const url = URL.createObjectURL(file);
  clip.preload = "metadata";
  return new Promise(resolve => {
    function finish() {
      const seconds = clip.duration;
      resolve(Number.isFinite(seconds) && seconds > 0 ? {seconds} : undefined);
    }
    clip.onerror = clip.onabort = finish;
    clip.onloadedmetadata = () => {
      // Some WebM recordings have no duration header. A seek to the end
      // lets Chrome derive it from the last sample without playing sound.
      if (clip.duration !== Infinity) return finish();
      clip.ondurationchange = clip.onseeked = finish;
      clip.currentTime = Number.MAX_SAFE_INTEGER;
    };
    clip.src = url;
  }).finally(() => {
    clip.onerror = clip.onabort = clip.onloadedmetadata = clip.ondurationchange = clip.onseeked = null;
    clip.removeAttribute("src");
    clip.load();
    URL.revokeObjectURL(url);
  });
}
async function MF(e, t = bF, kiRead) {
  if (e.type === "image/svg+xml") throw new mF(e.name);
  const media = mediaType(e.name, e.type);
  if (media) {
    // Each original crosses the extension port once, as a separate base64
    // message. Chrome limits a message to 64 MiB including the JSON envelope.
    const item = jF(e, "");
    const envelope = {kind:"stageOriginal",id:item.id,original:{name:e.name,type:e.type,data:""}};
    const overhead = new TextEncoder().encode(JSON.stringify(envelope)).length;
    const limit = 3 * Math.floor((64 * 1024 * 1024 - overhead) / 4);
    if (e.size > limit) throw new yF(e.name, e.size, limit, "bytes");
    if (!e.size) throw new vF(e.name);
    return {...item, mimeType:media, media:await measureClip(e, media)};
  }
  if (wF(e)) {
    if (e.size > 20971520) throw new yF(e.name, e.size, dF, "bytes");
    const { data: t, mimeType: n, width, height } = await iF(await kF(e), e.type);
    return {
      id: OF(),
      kind: "image",
      imageUrl: `data:${n};base64,${t}`,
      media:{width,height},
      fileName: e.name,
      mimeType: n,
      fileSize: e.size,
    };
  }
  const n = DF(e.name);
  if (n) throw new hF(e.name, n);
  const r = SF(e.name, t);
  if (r) {
    const t = CF(e.name);
    if (e.size > t) throw new yF(e.name, e.size, t, "bytes");
    let n;
    try {
      n = await kiDocuments.readDocument(e, r, kiRead);
    } catch (t) {
      throw kiDocuments.transientFileError(t) || t instanceof gF || t instanceof _F || t instanceof yF
        ? t
        : new vF(e.name);
    }
    return n?.kiPdf
      ? {
          ...jF(e, n.text),
          kiPdf: n.kiPdf,
          media:{pages:n.kiPdf.pages.length},
        }
      : jF(e, n);
  }
  if (e.size > 2097152) throw new yF(e.name, e.size, lF, "bytes");
  if (await EF(e)) return jF(e, await e.text());
  throw new mF(e.name);
}
var NF = "image";
async function fetchImageAttachment(e, t = fetch) {
  const n = aF(e);
  if (n)
    return new File([oF(n.data)], NF, {
      type: n.mimeType,
    });
  const r = new URL(e);
  if (r.protocol !== "https:" && r.protocol !== "http:")
    throw Error(`unreadable image URL scheme: ${r.protocol}`);
  const i = await t(e, {
    credentials: "include",
  });
  if (!i.ok) throw Error(`HTTP ${i.status}`);
  const a = await i.blob();
  return new File([a], r.pathname.split("/").pop() || NF, {
    type: a.type,
  });
}
var FF = 250;
function useChatPort(e, t, n) {
  const r = React.useRef(null);
  const i = React.useRef(n);
  i.current = n;
  const a = React.useRef(e);
  a.current = e;
  const o = React.useRef(t);
  o.current = t;
  const c = React.useRef(false);
  const l = React.useRef(null);
  const u = () => {
    if (l.current !== null) {
      clearTimeout(l.current);
      l.current = null;
    }
  };
  const d = React.useRef(null);
  if (!d.current) {
    const e = (e) => {
      const t = e;
      switch (((t.kind === "snapshot" || t.kind === "running") && (c.current = t.running), t.kind)) {
        case "snapshot":
          i.current.onSnapshot(
            t.session,
            t.timeline,
            t.running,
            t.queued ?? [],
            t.context ?? {
              tokens: 0,
              maxTokens: 0,
            },
            t.quotaExceeded ?? false,
            t.activity ?? null
          );
          return;
        case "action":
          i.current.onAction(t.action);
          return;
        case "editTurn":
          i.current.onEditTurn(t);
          return;
        case "running":
          i.current.onRunning(t.running, t.activity ?? null);
          return;
        case "queue":
          i.current.onQueue(t.queued);
          return;
        case "context":
          i.current.onContext(t.context);
          return;
        case "quota":
          i.current.onQuota(t.exceeded);
          return;
      }
    };
    const t = () => {
      if (r.current) return r.current;
      const n = a.current;
      if (n == null) return null;
      u();
      const i = chrome.runtime.connect({
        name: NM,
      });
      const session = o.current;
      i.onMessage.addListener(message => {
        if (r.current === i && a.current === n && o.current === session) e(message);
      });
      i.onDisconnect.addListener(() => {
        if (r.current === i) {
          r.current = null;
          if (c.current) {
            l.current = setTimeout(() => {
              l.current = null;
              if (r.current === null) {
                t();
              }
            }, FF);
          }
        }
      });
      r.current = i;
      try {
        i.postMessage({
          kind: "subscribe",
          tabId: n,
          session,
        });
      } catch {
        r.current = null;
        return null;
      }
      return i;
    };
    d.current = {
      ensureConnected: t,
      post: (e) => {
        const n = t();
        if (n)
          try {
            n.postMessage(e);
          } catch {
            r.current = null;
            const n = t();
            try {
              n?.postMessage(e);
            } catch {}
          }
      },
      teardown: () => {
        u();
        const e = r.current;
        r.current = null;
        if (e)
          try {
            e.disconnect();
          } catch {}
      },
    };
  }
  React.useEffect(() => {
    if (e != null) {
      c.current = false;
      d.current.teardown();
      d.current.ensureConnected();
      return () => d.current.teardown();
    }
  }, [e, t]);
  const f = d.current;
  return React.useRef({
    send: (e, t, n, r, i) =>
      f.post({
        kind: "send",
        text: e,
        attachments: t,
        modelText: n,
        reuse: r,
        mentionedTabs: i,
      }),
    dispatch: (e) =>
      f.post({
        kind: "dispatch",
        action: e,
      }),
    runWorkflow: (e, t, n) =>
      f.post({
        kind: "runWorkflow",
        recId: e,
        text: t,
        prompt: n?.prompt,
        inputValues: n?.inputValues,
        adjustment: n?.adjustment,
      }),
    stop: () =>
      f.post({
        kind: "stop",
      }),
    recover: (action, noticeId, session) => f.post({kind:"recover",action,noticeId,session}),
    editReady: (noticeId, session) => f.post({kind:"recover",action:"editTurn",noticeId,session,editReady:true}),
    resumeQueue: id => f.post({kind:"queueResume",id,session:o.current}),
    queueRemove: (e) =>
      f.post({
        kind: "queueRemove",
        id: e,
      }),
    stageOriginal: (e, t) =>
      f.post({
        kind: "stageOriginal",
        id: e,
        original: t,
      }),
    discardOriginal: (e) =>
      f.post({
        kind: "discardOriginal",
        id: e,
      }),
    compact: (e) =>
      f.post({
        kind: "compact",
        instruction: e,
      }),
    generateAgentSkill: () =>
      f.post({
        kind: "generateAgentSkill",
      }),
    resolvePermission: (e, t) =>
      f.post({
        kind: "permission",
        toolCallId: e,
        decision: t,
      }),
    resolveHandoff: (e, t) =>
      f.post({
        kind: "handoff",
        id: e,
        outcome: t,
      }),
  }).current;
}
