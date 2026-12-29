// The Playwright module every browser check loads. PLAYWRIGHT_MODULE names it
// outright; otherwise the repository's own node_modules, then the global npm
// install of a Windows account (%APPDATA%, the platform tools/chromium-path.cjs
// finds the browser on), are searched. A found module is pinned in
// PLAYWRIGHT_MODULE so path-based requires and child processes see the same one.
const path = require("node:path");
const root = path.resolve(__dirname, "..");
// A package directory resolves through its "main"; a file must exist as is.
const present = candidate => { try { return !!require.resolve(candidate); } catch { return false; } };
function locate() {
  if (process.env.PLAYWRIGHT_MODULE) return process.env.PLAYWRIGHT_MODULE;
  const globalNpm = process.env.APPDATA && path.join(process.env.APPDATA, "npm", "node_modules");
  // @playwright/cli ships a playwright-core of its own; it is the last resort.
  const globals = globalNpm ? ["playwright", "playwright-core", "@playwright/cli/node_modules/playwright-core"].map(name => path.join(globalNpm, name)) : [];
  return [path.join(root, "node_modules", "playwright"), path.join(root, "node_modules", "playwright-core"), ...globals].find(present);
}
const located = locate();
if (!located) throw Error("Playwright is not installed. Set PLAYWRIGHT_MODULE to a playwright or playwright-core module, or install one where this file looks (npm i -g playwright on Windows).");
process.env.PLAYWRIGHT_MODULE = located;
module.exports = require(located);
