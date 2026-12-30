// Chrome storage and some setup APIs cannot cancel underlying work. Stop
// waiting immediately, and let their eventual settlement clean up normally.
export function untilAborted(promise, signal) {
  if (!signal) return promise;
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason);
    if (signal.aborted) abort();
    else signal.addEventListener("abort", abort, {once:true});
    Promise.resolve(promise).then(resolve,reject).finally(() => signal.removeEventListener("abort",abort));
  });
}

// A model or MCP catalog request belongs to all the chats waiting for it.
// Disconnect the transport only after the last subscriber cancels.
export function sharedRequest(load) {
  const controller = new AbortController();
  const promise = load(controller.signal);
  let subscribers = 0;
  return {
    signal:controller.signal,
    async wait(signal) {
      subscribers++;
      try {
        return await untilAborted(promise, signal);
      } finally {
        if (--subscribers === 0 && signal?.aborted) controller.abort(signal.reason);
      }
    },
  };
}
