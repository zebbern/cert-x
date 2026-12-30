async function wbExpandClosed() {
  let cap = 30,
    detailsOpened = 0,
    buttonsClicked = 0,
    errors = [],
    isDisclosure = (el) =>
      !el.closest(`nav, header, [role="navigation"], [role="banner"], [role="menu"], [role="menubar"]`) &&
      ![`menu`, `listbox`, `true`].includes(el.getAttribute(`aria-haspopup`) || ``) &&
      (el.tagName === `BUTTON` || el.getAttribute(`role`) === `button` || el.tagName === `SUMMARY`) &&
      el.getAttribute(`type`) !== `submit`;
  for (let d of document.querySelectorAll(`details:not([open])`)) {
    try {
      d.open = !0;
      detailsOpened += 1;
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
    }
  }
  let matched = [...document.querySelectorAll(`[aria-expanded="false"]`)].filter(isDisclosure);
  for (let el of matched.slice(0, cap)) {
    try {
      el.click();
      buttonsClicked += 1;
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
    }
  }
  await new Promise((r) => setTimeout(r, 50));
  let remaining = [...document.querySelectorAll(`[aria-expanded="false"]`)].filter(isDisclosure).length;
  return {
    detailsOpened,
    buttonsClicked,
    opened: detailsOpened + buttonsClicked,
    matched: matched.length,
    remaining,
    truncatedAtCap: matched.length > cap,
    ...(errors.length
      ? {
          error: errors.slice(0, 3).join(`; `),
        }
      : {}),
  };
}
function wbAssertContained(fn) {
  let src = fn.toString(),
    code = src
      .replace(/`(?:\\.|[^`])*`/g, ` `)
      .replace(/'(?:\\.|[^'])*'/g, ` `)
      .replace(/"(?:\\.|[^"])*"/g, ` `)
      .replace(/\.[A-Za-z_$][\w$]*/g, ``)
      .replace(/[A-Za-z_$][\w$]*\s*(?=:)/g, ``),
    ids = code.match(/[A-Za-z_$][\w$]*/g) || [],
    ok = new Set([
      `async`,
      `function`,
      `let`,
      `return`,
      `for`,
      `of`,
      `try`,
      `catch`,
      `await`,
      `new`,
      `instanceof`,
      `wbExpandClosed`,
      `cap`,
      `detailsOpened`,
      `buttonsClicked`,
      `errors`,
      `isDisclosure`,
      `el`,
      `d`,
      `e`,
      `matched`,
      `remaining`,
      `r`,
      `document`,
      `Promise`,
      `Error`,
      `String`,
      `setTimeout`,
    ]),
    free = [...new Set(ids.filter((id) => !ok.has(id)))];
  if (!src.includes(`truncatedAtCap`) || src.includes(`extends`) || free.length)
    throw Error(`wbExpandClosed is not self-contained` + (free.length ? `: ` + free.join(`,`) : ``));
}
wbAssertContained(wbExpandClosed);
var kiExpandClosedJs = `(${wbExpandClosed.toString()})()`;
var kiDownloadTool = class {
  name = `download`;
  async execute(e) {
    let t = e.url;
    if (typeof t != `string` || !/^https?:\/\//i.test(t))
      throw Error(`download: url must be an absolute http(s) URL`);
    let n = Math.min(Math.max(e.max_bytes ?? 2e6, 1), 8e6),
      r;
    try {
      r = await fetch(t);
    } catch (x) {
      throw Error(`download: network error fetching ${t}: ${(x && x.message) || x}`);
    }
    let i = new Uint8Array(await r.arrayBuffer()),
      a = i.byteLength,
      o = a > n,
      s = o ? i.subarray(0, n) : i,
      c = r.headers.get(`content-type`) || `application/octet-stream`,
      l = /json|text|xml|javascript|svg|html/.test(c),
      u;
    if (l) u = new TextDecoder().decode(s);
    else {
      let e = ``;
      const d = 0x8000;
      for (let t = 0; t < s.length; t += d) e += String.fromCharCode(...s.subarray(t, t + d));
      u = btoa(e);
    }
    return {
      url: r.url || t,
      status: r.status,
      mimeType: c,
      byteLength: a,
      truncated: o,
      encoding: l ? `text` : `base64`,
      body: u,
    };
  }
};
var kiReadFileTool = class {
  name = `read_file`;
  async execute(e) {
    let raw = e.path;
    if (typeof raw != `string` || !raw.trim()) throw Error(`read_file: path is required`);
    let path = raw.trim();
    if (path.startsWith(`file:`)) {
      try {
        let u = new URL(path);
        path = decodeURIComponent(u.pathname);
        if (/^\/[A-Za-z]:/.test(path)) path = path.slice(1);
      } catch {}
    }
    if (/^https?:\/\//i.test(path))
      throw Error(
        `read_file: local files only — for http(s) URLs use download (returns the body inline, any status)`
      );
    let max = Math.min(Math.max(e.max_chars ?? 2e5, 1), 1e6),
      b64 = e.encoding === `base64`,
      tab = await chrome.tabs.create({
        url: `about:blank`,
        active: !1,
      });
    try {
      await new Promise((r) => {
        if (tab.status === `complete`) return r();
        let done = !1,
          finish = () => {
            if (done) return;
            done = !0;
            chrome.tabs.onUpdated.removeListener(onUp);
            r();
          };
        let onUp = (id, info) => {
          id === tab.id && info.status === `complete` && finish();
        };
        chrome.tabs.onUpdated.addListener(onUp);
        setTimeout(finish, 1e3);
      });
      await T(tab.id);
      let made = await E(tab.id, `Runtime.evaluate`, {
        expression: `(()=>{let el=document.getElementById('__wb_read_file');if(!el){el=document.createElement('input');el.type='file';el.id='__wb_read_file';el.style.display='none';document.documentElement.appendChild(el)}return true})()`,
        returnByValue: !0,
      });
      if (made.exceptionDetails)
        throw Error(
          made.exceptionDetails.exception?.description ??
            made.exceptionDetails.text ??
            `could not create a file input`
        );
      let doc = await E(tab.id, `DOM.getDocument`),
        q = await E(tab.id, `DOM.querySelector`, {
          nodeId: doc.root.nodeId,
          selector: `#__wb_read_file`,
        });
      if (!q.nodeId) throw Error(`could not find the file input`);
      await E(tab.id, `DOM.setFileInputFiles`, {
        files: [path],
        nodeId: q.nodeId,
      });
      let read = await E(tab.id, `Runtime.evaluate`, {
        expression: `(async()=>{let el=document.getElementById('__wb_read_file');let f=el&&el.files&&el.files[0];if(!f)return{error:'Chrome did not attach the file'};let max=${max};if(${b64}){let all=new Uint8Array(await f.arrayBuffer());let cap=6000000;let bytes=all.subarray(0,Math.min(all.length,cap));let bin='';for(let i=0;i<bytes.length;i++)bin+=String.fromCharCode(bytes[i]);el.remove();return{name:f.name,size:f.size,encoding:'base64',totalBytes:all.length,truncated:all.length>cap,base64:btoa(bin)}}let text=await f.text();el.remove();return{name:f.name,size:f.size,totalChars:text.length,truncated:text.length>max,text:text.length>max?text.slice(0,max):text}})()`,
        awaitPromise: !0,
        returnByValue: !0,
      });
      if (read.exceptionDetails)
        throw Error(
          read.exceptionDetails.exception?.description ??
            read.exceptionDetails.text ??
            `could not read the attached file`
        );
      let v = read.result.value;
      if (!v || typeof v != `object`) throw Error(`attached file returned nothing`);
      if (v.error) throw Error(v.error);
      return v.encoding === `base64`
        ? {
            path: raw,
            name: v.name,
            size: v.size,
            encoding: `base64`,
            totalBytes: v.totalBytes,
            truncated: v.truncated,
            base64: v.base64,
          }
        : {
            path: raw,
            name: v.name,
            size: v.size,
            totalChars: v.totalChars,
            truncated: v.truncated,
            text: v.text,
          };
    } catch (err) {
      throw Error(
        `read_file: could not read ${raw}. (${err instanceof Error ? err.message : String(err)}) If a tool call produced this file, use the exact saved path from that call result; there is no directory listing, so do not guess paths.`
      );
    } finally {
      chrome.tabs.remove(tab.id).catch(() => {});
    }
  }
};
var kiExpandDisclosuresTool = class {
  name = `expand_disclosures`;
  async execute(e) {
    let t = await D(e._tabId),
      n = t.id;
    await T(n);
    let frame = typeof e.frame == `string` ? e.frame.trim() : ``,
      v;
    if (frame) {
      let c = await $n(n, frame, `expand_disclosures`),
        [i] = await chrome.scripting.executeScript({
          target: {
            tabId: n,
            frameIds: [c.frameId],
          },
          world: `MAIN`,
          func: wbExpandClosed,
        });
      v = i?.result;
    } else {
      let r = await E(n, `Runtime.evaluate`, {
        expression: kiExpandClosedJs,
        awaitPromise: !0,
        returnByValue: !0,
      });
      if (r.exceptionDetails)
        throw Error(
          `expand_disclosures: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text ?? `expansion failed`}`
        );
      v = r.result?.value;
    }
    if (!v || typeof v != `object`) throw Error(`expand_disclosures: no result`);
    let remaining = v.remaining ?? 0,
      note = v.error
        ? `Expansion hit an error: ${v.error}. ${remaining} button(s) still closed.`
        : remaining > 0
          ? `Opened ${v.buttonsClicked} disclosure button(s) and ${v.detailsOpened} details element(s). ${remaining} button(s) still closed (cap is 30) — call expand_disclosures again.`
          : `Opened all closed disclosures (${v.buttonsClicked} button(s), ${v.detailsOpened} details element(s)). Read the page again.`;
    return {
      success: !v.error,
      opened: v.opened ?? 0,
      detailsOpened: v.detailsOpened ?? 0,
      buttonsClicked: v.buttonsClicked ?? 0,
      remaining,
      truncatedAtCap: v.truncatedAtCap === !0,
      ...(frame
        ? {
            frame,
          }
        : {}),
      ...(v.error
        ? {
            error: v.error,
          }
        : {}),
      note,
    };
  }
};
