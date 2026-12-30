var CP = new Set([`snapshot`, `screenshot`, `read_page`, `find`, `network`]);
function wP(e) {
  if (typeof e != `string` || !e) return `unknown`;
  try {
    return new URL(e).hostname || `unknown`;
  } catch {
    return `unknown`;
  }
}
async function TP(e, t) {
  if (e.policyLease) {
    await kiPolicyRecheck(e.policyLease);
    if (e.policyLease.authorized || (await FN(e.domain, e.action))) return null;
  } else if (QN(e) || (await FN(e.domain, e.action))) return null;
  let { policyLease: kiLease, ...kiRequest } = e;
  let n = await KN.request(kiRequest, t);
  if (n === `deny`)
    return {
      output: `Permission denied by user.`,
      isError: !0,
    };
  if (e.policyLease) {
    e.policyLease.approved = !0;
    e.policyLease.authorized = !0;
  }
  if (n === `allow_for_domain`) await IN(e.domain, e.action);
  return null;
}
function EP(e, t) {
  switch (e) {
    case `navigate`:
    case `find_tab`:
      return typeof t.url == `string`
        ? {
            url: t.url,
          }
        : void 0;
    case `click`:
    case `fill`:
    case `mouse_click`:
    case `screenshot`:
    case `upload`:
      let n = typeof t.target == `string` ? t.target : t.selector;
      return typeof n == `string`
        ? {
            selector: n,
          }
        : void 0;
    case `browse`:
      return typeof t.url == `string` && t.url
        ? {
            url: t.url,
          }
        : typeof t.goal == `string`
          ? {
              text: t.goal.slice(0, 120),
            }
          : void 0;
    case `key_type`:
      return typeof t.text == `string`
        ? {
            text: t.text.slice(0, 80),
          }
        : void 0;
    case `send_keys`:
      return typeof t.keys == `string`
        ? {
            text: t.keys,
          }
        : void 0;
    default:
      return;
  }
}
async function DP(e, t = {}) {
  let n = t.selfBounded ? (e) => e : aP;
  if (typeof e != `object` || !e)
    return {
      output: n(JSON.stringify(e ?? null)),
    };
  let { images: r, rest: i } = EN(e);
  if (r.length === 0)
    return {
      output: n(JSON.stringify(e)),
    };
  let a = await Promise.all(r.map((e) => fE(e.data, e.mimeType))),
    o = [],
    s =
      a.length === 1
        ? {
            ...i,
            width: a[0].width,
            height: a[0].height,
          }
        : i,
    c = n(JSON.stringify(s));
  c !== `{}` &&
    o.push({
      type: `text`,
      text: c,
    });
  for (let e of a)
    o.push({
      type: `image_url`,
      imageUrl: {
        url: `data:${e.mimeType};base64,${e.data}`,
      },
    });
  return {
    output: o,
  };
}
async function OP(e, t) {
  if (t.length === 0)
    return {
      error: "upload: `attachments` is empty — give attachment_ids from the <context> block.",
    };
  let n = [];
  for (let r of t) {
    let t = typeof r == `string` ? await AN(e, r) : null;
    if (t === null)
      return {
        error: `upload: no original for attachment_id "${String(r)}" — ids are listed in the <context> block of the user's message; only files attached in this conversation can be uploaded. If the file should be there, ask the user to attach it again.`,
      };
    n.push(t);
  }
  return {
    originals: n,
  };
}
