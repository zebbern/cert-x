function deferredResult() {
  let resolve, reject;
  const promise = new Promise((done, fail) => {resolve = done; reject = fail;});
  return Object.assign(promise, {resolve, reject});
}

class UserCancellation extends Error {
  constructor() {
    super("Aborted by the user");
    this.name = "AbortError";
    this.userCancelled = true;
  }
}

function isUserCancellation(error) {
  return error instanceof UserCancellation;
}
