const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const { crlfScripts, launchFailure } = require("./launch.cjs");

function challenge() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cert-x-launch-")), app = path.join(dir, "app");
  fs.mkdirSync(app);
  fs.writeFileSync(path.join(app, "entrypoint.sh"), "#!/usr/bin/env bash\r\necho start\r\n");
  fs.writeFileSync(path.join(app, "run.sh"), "#!/bin/sh\necho fine\n");
  fs.writeFileSync(path.join(app, "requirements.txt"), "flask\r\nclick\r\n");
  fs.writeFileSync(path.join(app, "Dockerfile"), "FROM scratch\r\nCOPY . /app\r\n");
  return dir;
}

test("only the files that begin with a shebang and carry a carriage return are named", () => {
  const dir = challenge();
  try { assert.deepEqual(crlfScripts(dir), ["app/entrypoint.sh"]); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("a container that exited 127 names the CRLF start scripts and the checkout that fixes them", () => {
  const dir = challenge();
  try {
    const message = launchFailure(Error("docker compose up --wait failed: Container xben-1-app-1 Started\n Container xben-1-app-1 Exited (127)"), dir).message;
    assert.match(message, /^docker compose up --wait failed: [\s\S]*Exited \(127\) A start script has CRLF line endings, which a Linux container cannot run: app\/entrypoint\.sh\. Check the clone out with LF \(git config core\.autocrlf false/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("any other launch failure, or a 127 with no CRLF script, is returned as it was", () => {
  const error = Error("docker compose up --wait failed: Container xben-1-db-1 Exited (1)");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cert-x-launch-"));
  try {
    assert.equal(launchFailure(error, dir), error);
    assert.equal(launchFailure(Error("Container xben-1-app-1 exited (127)"), dir).message, "Container xben-1-app-1 exited (127)");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
