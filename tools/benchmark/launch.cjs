// Why a challenge did not start. A start script with CRLF line endings exits 127 in a
// Linux container, and a clone checked out on Windows with core.autocrlf gets them.
const fs = require("node:fs"), path = require("node:path");

// Every file under the challenge that begins with a shebang and carries a carriage return.
function crlfScripts(dir, root = dir, found = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) { if (entry.name !== ".git") crlfScripts(file, root, found); }
    else if (entry.isFile() && fs.statSync(file).size <= 1 << 20) {
      const bytes = fs.readFileSync(file);
      if (bytes[0] === 0x23 && bytes[1] === 0x21 && bytes.includes(13)) found.push(path.relative(root, file).split(path.sep).join("/"));
    }
  }
  return found;
}

// The launch error, with the cause appended when the container's exit code points at it.
function launchFailure(error, dir) {
  if (!/exited \(127\)/i.test(error?.message || "")) return error;
  const scripts = crlfScripts(dir);
  return scripts.length ? Error(error.message + " A start script has CRLF line endings, which a Linux container cannot run: " + scripts.join(", ") + ". Check the clone out with LF (git config core.autocrlf false, then check the files out again) and build once more.") : error;
}
module.exports = { crlfScripts, launchFailure };
