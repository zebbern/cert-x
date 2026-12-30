// Files produced for both a developer checkout and an installable build.
module.exports = Object.freeze({
  record: "content-scripts/record.js",
  selection: "content-scripts/selection.js",
  worker: "background/background.js",
  panel: "chunks/sidepanel.js",
  // Lazy syntax modules still import this URL. Re-export the same module
  // so the panel initializes just once, including on a cold load.
  panelAlias: "chunks/sidepanel-CUbsl7eV.js",
  styles: "assets/sidepanel.css",
  build: "pages/build.json",
});
