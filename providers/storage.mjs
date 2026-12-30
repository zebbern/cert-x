// Model preferences, drafts and per-window chat bindings are written from
// both the panel and worker. Serialize a read/merge/write for each key.
export function sameValue(a,b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length &&
    keys.every(key => Object.hasOwn(b,key) && sameValue(a[key],b[key]));
}

const queued = new Map();
export async function updateStorage(area,key,{merge,confirm=sameValue,retries=3},storage=chrome.storage) {
  const lock = area+":"+key;
  const target = storage[area];
  async function write() {
    // Other extensions contexts and older settings editors can also write
    // the key. Allow three contested writes, with jitter to break lockstep.
    for (let attempt=0;attempt<=Math.max(0,retries);attempt++) {
      if (attempt) await new Promise(resolve=>setTimeout(resolve,50+Math.random()*100));
      const next = await merge((await target.get(key))[key]);
      if (next === undefined) return;
      await target.set({[key]:next});
      if (confirm((await target.get(key))[key],next)) return next;
    }
    throw Object.assign(Error("Concurrent updates to "+lock),{
      name:"KeyLockContentionError", area,key,attempts:retries+1
    });
  }
  if (globalThis.navigator?.locks) return navigator.locks.request("cert-x:"+lock,write);

  const current = (queued.get(lock) ?? Promise.resolve()).then(write);
  const settled = current.catch(()=>{});
  queued.set(lock,settled);
  try { return await current; }
  finally { if (queued.get(lock) === settled) queued.delete(lock); }
}
