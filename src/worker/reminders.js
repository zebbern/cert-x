var yN = class {
    injectedAt = null;
    constructor(e) {
      this.agent = e;
    }
    onContextClear() {
      this.injectedAt = null;
    }
    onContextCompacted() {
      this.injectedAt = null;
    }
    onContextMessageRemoved(e) {
      this.injectedAt !== null &&
        (e < this.injectedAt ? this.injectedAt-- : e === this.injectedAt && (this.injectedAt = null));
    }
    async inject() {
      let e = await this.getInjection();
      e &&
        ((this.injectedAt = this.agent.context.history.length),
        this.agent.context.appendSystemReminder(e, {
          kind: `injection`,
          variant: this.injectionVariant,
        }));
    }
  },
  bN = class {
    injectors;
    constructor(e) {
      this.injectors = [...e];
    }
    async inject() {
      for (let e of this.injectors) await e.inject();
    }
  },
  xN = 2e4,
  SN = `[earlier screenshot omitted to save context]`,
  CN = `[earlier snapshot omitted to save context]`;
function wN(e, t = 3) {
  let n = [];
  if (
    (e.forEach((e, t) => {
      e.role !== `user` &&
        e.content.forEach((e, r) => {
          e.type === `image_url` &&
            n.push({
              message: t,
              part: r,
            });
        });
    }),
    n.length <= t)
  )
    return e;
  let r = new Set(n.slice(0, n.length - t).map((e) => `${e.message}:${e.part}`));
  return e.map((e, t) => {
    if (!e.content.some((e, n) => e.type === `image_url` && r.has(`${t}:${n}`))) return e;
    let n = e.content.map((e, n) =>
      e.type === `image_url` && r.has(`${t}:${n}`)
        ? {
            type: `text`,
            text: SN,
          }
        : e
    );
    return {
      ...e,
      content: n,
    };
  });
}
function TN(e, t = 1, n = xN) {
  let r = (e) => e.role === `tool` && e.content.some((e) => e.type === `text` && e.text.length > n),
    i = [];
  if (
    (e.forEach((e, t) => {
      r(e) && i.push(t);
    }),
    i.length <= t)
  )
    return e;
  let a = new Set(i.slice(0, i.length - t));
  return e.map((e, t) => {
    if (!a.has(t)) return e;
    let r = e.content.map((e) =>
      e.type === `text` && e.text.length > n
        ? {
            type: `text`,
            text: CN,
          }
        : e
    );
    return {
      ...e,
      content: r,
    };
  });
}
function EN(e) {
  let { data: t, mimeType: n, dataLength: r, ...i } = e;
  return typeof t == `string` && t.length > 0 && typeof n == `string` && n.startsWith(`image/`)
    ? {
        images: [
          {
            mimeType: n,
            data: t,
          },
        ],
        rest: i,
      }
    : {
        images: [],
        rest: e,
      };
}
