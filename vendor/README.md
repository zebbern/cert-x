# Offline dependencies

Chrome loads these libraries and assets from the extension. Keep the distributed filenames intact because some libraries import one another by name.

| Source | Installed location | Used for |
|---|---|---|
| `assets/` | `assets/` | Math fonts, shared CSS, PDF and OCR dependencies, and the diagram renderer with its notices |
| `chunks/` | `chunks/` | React, syntax highlighting and document readers |
| `content/` | Compiled into `content-scripts/` | KaTeX in selection cards and rrweb in the recorder |
| `icons/` | `icon/vendors/` | Model provider logos |
| `models/` | `background/libraries/` | OpenAI and Anthropic clients |
| `pages/` | `pages/libraries/` | Markdown and math rendering |

[The resource map](../tools/picker/extension-files.cjs) assigns the installed paths. [The entry point builder](../tools/picker/build-application.cjs) uses the content libraries and embeds the same math fonts in the toolbar. The maintained PTK fork lives with its source and provenance under [src/security/](../src/security/).

After a dependency update, run `npm run package`, `npm run test:build` and `npm run test:zip`. This checks both the import paths and the features that load on demand.
