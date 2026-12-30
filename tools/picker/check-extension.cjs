// Check entry points on disk, both in the developer checkout and in dist.
const fs = require("node:fs");
const path = require("node:path");

module.exports = function checkExtension(root) {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
  const refs = new Set([
    manifest.background.service_worker, manifest.side_panel.default_path,
    manifest.options_ui.page, manifest.options_page, manifest.action?.default_popup,
    "pages/install-welcome.html", "providers/providers.html",
    "_locales/" + manifest.default_locale + "/messages.json",
    ...Object.values(manifest.icons), ...Object.values(manifest.action?.default_icon || {}),
  ].filter(Boolean));
  for (const script of manifest.content_scripts) {
    for (const file of [...script.js, ...(script.css || [])]) refs.add(file);
  }
  for (const rule of manifest.web_accessible_resources) {
    for (const file of rule.resources) {
      if (!file.includes("*")) refs.add(file);
      else if (!fs.globSync(file, { cwd:root }).length) throw Error("No files match " + file);
    }
  }
  // Follow local references through the installed entry points, including
  // literal dynamic imports in lazy document readers. A Set handles cycles.
  const htmlLinks = /<(?:script|link)\b[^>]*?\s(?:src|href)=["']([^"']+)["']/gi;
  const moduleLinks = /\b(?:from|import\s*\(?)\s*["'`]((?:\.{1,2}\/|\/)[\w./-]+\.m?js)["'`]/g;
  for (const name of refs) {
    const file = path.resolve(root, name);
    if (!file.startsWith(root + path.sep) || !fs.statSync(file, {throwIfNoEntry:false})?.isFile())
      throw Error("Missing extension resource: " + name);
    const links = name.endsWith(".html") ? htmlLinks : /\.m?js$/.test(name) ? moduleLinks : null;
    if (!links) continue;
    const contents = fs.readFileSync(file, "utf8");
    for (const [,url] of contents.matchAll(links)) {
      refs.add(path.posix.resolve("/", path.posix.dirname(name), url).slice(1));
    }
  }
  if (!manifest.permissions.includes("downloads")) throw Error("save_file requires the downloads permission");
  console.log("Verified", refs.size, "extension entry points and resources");
};
