# Building and maintaining the cert-x extension

There is one Chrome extension. The side panel, full-tab view, worker, options, provider settings and page selection toolbar use the same installed package. After npm installs the locked packages the build runs offline. It has no dependency on a Kimi checkout, application bundle, patch script, account or network service. A user can still select Moonshot as a model provider.

## Build and verify

Run these commands from the repository root with Node.js 24.

```sh
npm ci --ignore-scripts
npm run package
npm run test:build
npm run test:zip
```

The package command refreshes the loadable checkout, creates `dist/` and writes `cert-x.zip`. It uses Windows tar or Unix zip. Only developers building from source need npm. A fresh install can load the extracted archive or `dist/`. **For an existing unpacked install, rebuild and reload the original directory** so Chrome keeps the same extension ID and profile data.

The build tests initialize the installed modules separately, exercise provider events and storage contracts, and rebuild in a temporary directory from Git-listed files. The clean copy starts without outputs or installed packages. It reinstalls dependencies offline from the npm cache and checks every installed file. A second build must replace stale outputs byte for byte.

The locked dependencies include Playwright Core. Chrome checks also need a browser that loads unpacked extensions. `PLAYWRIGHT_MODULE` and `CHROMIUM_PATH` override discovery. `npm run test:dist` tests `dist/`. `npm run test:zip` extracts the release archive using Windows tar or Unix unzip, compares it against `dist/`, then runs the same checks on the extracted files. Each fixture uses an isolated profile and local data. These checks cover startup, language switching, restoring earlier chats, compaction, model selection, pause and resume, steering, MCP sign-in, recording, reply rendering, dialogs, document loaders, PDF/OCR and backup.

The Windows native-host integration check is separate. `node tools/picker/tests/native-test.js --dist` needs Chromium and a free Chromium host registration. It uses a temporary local host and fixture MCP servers. Live-provider checks are opt-in and can incur charges. See the Playwright instructions in [AGENTS.md](../AGENTS.md).

## Where changes belong

| Area | Source and responsibility |
|---|---|
| Build | `tools/picker/build-application.cjs` lists entry declarations in execution order. `outputs.cjs` names the generated files. `apply-picker.js` writes the loadable checkout. `extension-files.cjs` maps static inputs to installed paths. `library-files.cjs` lists the package assets and bundle entry points. `distribution.cjs` packages those files and checks the build ID. |
| Panel | `src/panel/` contains the React interface and hooks. `src/styles/` holds its CSS and font list. `src/pages/panel/` owns appearance preferences, tab mentions and syntax highlighting. `src/pages/i18n/` holds the editable English and Chinese catalogs. |
| Worker | `src/worker/launch.js` starts the services. `panel-requests.js` handles the extension's own messages. Chat coordination, tab state, recording and the existing tool dispatch live in the other worker sources and the shared `ki-*` modules in `src/adapters/`. |
| Page scripts | `src/content/` owns the selection toolbar, answer card and the recorder entry point. The panel and selection card share local font sources. |
| Model connections | `src/providers/model-directory.mjs`, `model-settings.mjs` and `storage.mjs` share discovery, defaults and per-chat preferences. Each edit changes the provider revision. Pending requests must still match it before sending. `src/background/models/` owns Chat Completions, Messages, usage, cancellation, retry and stream assembly. |
| Conversations | `src/background/chat/` owns IndexedDB, chat titles, tab bindings, retention, ordered writes, transcript projection and context summaries. `src/worker/transcript-store.js` connects the journal to live replies and replay. |
| Documents | `src/pages/documents/` handles attachments, PDFs and references. `src/background/documents/` owns card contracts, saved writing, revisions, archives and restoration. |
| Browser and local tools | `src/background/browser/`, `src/background/mcp/` and `src/background/local/` own the browser result, dialog, MCP protocol and native job interfaces. The separately installed host stays in `tools/host/`. |

Add runtime files to Git before packaging. The build copies the manifest and installed modules from `src/` and uses [the library entry points](../src/libraries/) to build the package dependencies. Only the resulting extension files go into `dist/` and the ZIP. The private sources listed by the builder share their respective entry point's scope. Imports in those sources resolve from the generated entry point. Use the existing module interfaces for code that can be tested on its own.

## Compatibility and provenance

Parts of the panel, worker, styles and page scripts were recovered from the previous customized extension because the original development checkout was unavailable. Some private identifiers and earlier wire names remain. Application source is now editable directly. The build reads that source and never reconstructs it from the old bundles.

The [dependency guide](../vendor/README.md) lists upstream sources and licenses. esbuild builds named modules for React, Markdown, highlighting, DOCX, diagram rendering and provider SDKs. The panel and Markdown share one React instance. The recorder and selection toolbar each get a self-contained script. The PDF parser and worker come from the same pinned release.

Existing `ki_*` and `sidepanel_*` keys, the version 1 `webbridge-conversations` database and the `cert-x.chats` backup format are preserved. An older account's locally stored owner ID is read for matching its chats. It is never used to authenticate model requests. History belonging to a separate Chrome profile or extension ID remains separate.

This migration covers ordinary browser use, chat, documents, settings, MCP and native commands. The separate security testing engines and workflows retain their existing implementations. The release checks above do not validate them.
