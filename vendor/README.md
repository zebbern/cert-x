# Extension dependencies

The [entry points](../src/libraries/) show which parts of the libraries cert-x uses. The [package manifest](../package.json) pins the direct dependencies and the [lockfile](../package-lock.json) records the resolved versions and integrity hashes for the whole tree. Each package link below points to the exact npm release.

Run `npm ci --ignore-scripts` from the repository root after a fresh checkout or lockfile change. Once installed, `npm run package` runs locally. Chrome uses the bundled files without contacting a CDN or requiring Node.js.

## Browser libraries and assets

| Package and source | Version | License | Purpose |
|---|---|---|---|
| [react](https://www.npmjs.com/package/react/v/19.2.4) | 19.2.4 | MIT | UI components and hooks |
| [react-dom](https://www.npmjs.com/package/react-dom/v/19.2.4) | 19.2.4 | MIT | Panel rendering and portals |
| [clsx](https://www.npmjs.com/package/clsx/v/2.1.1) | 2.1.1 | MIT | Conditional class names |
| [tailwindcss](https://www.npmjs.com/package/tailwindcss/v/4.3.5) | 4.3.5 | MIT | Base browser styles and the utility classes used by the panel |
| [react-markdown](https://www.npmjs.com/package/react-markdown/v/10.1.0) | 10.1.0 | MIT | Markdown replies and exports |
| [remark-gfm](https://www.npmjs.com/package/remark-gfm/v/4.0.1) | 4.0.1 | MIT | Tables, task lists and strikethrough |
| [remark-breaks](https://www.npmjs.com/package/remark-breaks/v/4.0.0) | 4.0.0 | MIT | Single line breaks in replies |
| [remark-math](https://www.npmjs.com/package/remark-math/v/6.0.0) | 6.0.0 | MIT | Recognize math in Markdown |
| [rehype-katex](https://www.npmjs.com/package/rehype-katex/v/7.0.1) | 7.0.1 | MIT | Render Markdown math as HTML and MathML |
| [unist-util-visit](https://www.npmjs.com/package/unist-util-visit/v/5.2.0) | 5.2.0 | MIT | Adjust links in the Markdown tree |
| [katex](https://www.npmjs.com/package/katex/v/0.19.5) | 0.19.5 | MIT | Math rendering and matching fonts in the panel and selection toolbar |
| [@shikijs/core](https://www.npmjs.com/package/@shikijs/core/v/4.8.3) | 4.8.3 | MIT | Syntax highlighting |
| [@shikijs/engine-javascript](https://www.npmjs.com/package/@shikijs/engine-javascript/v/4.8.3) | 4.8.3 | MIT | Browser regex engine for highlighting |
| [@shikijs/langs](https://www.npmjs.com/package/@shikijs/langs/v/4.8.3) | 4.8.3 | MIT | The 19 grammars loaded by the code viewer |
| [@shikijs/themes](https://www.npmjs.com/package/@shikijs/themes/v/4.8.3) | 4.8.3 | MIT | Light and dark code themes |
| [openai](https://www.npmjs.com/package/openai/v/6.41.0) | 6.41.0 | Apache-2.0 | Chat Completions client |
| [@anthropic-ai/sdk](https://www.npmjs.com/package/@anthropic-ai/sdk/v/0.95.2) | 0.95.2 | MIT | Messages client |
| [@rrweb/record](https://www.npmjs.com/package/@rrweb/record/v/2.4.2) | 2.4.2 | MIT | Workflow recording |
| [pdfjs-dist](https://www.npmjs.com/package/pdfjs-dist/v/6.5.438) | 6.5.438 | Apache-2.0 | PDF parser and its matching worker |
| [tesseract.js-core](https://www.npmjs.com/package/tesseract.js-core/v/6.0.0) | 6.0.0 | Apache-2.0 | Local OCR engine and WebAssembly |
| [@tesseract.js-data/eng](https://www.npmjs.com/package/@tesseract.js-data/eng/v/1.0.0) | 1.0.0 | MIT | English OCR data |
| [mammoth](https://www.npmjs.com/package/mammoth/v/1.13.1) | 1.13.1 | BSD-2-Clause | Extract plain text from Word documents |
| [beautiful-mermaid](https://www.npmjs.com/package/beautiful-mermaid/v/0.1.3) | 0.1.3 | MIT | Render flowcharts and diagrams using Dagre |
| [xychart (beautiful-mermaid)](https://www.npmjs.com/package/beautiful-mermaid/v/1.1.3) | 1.1.3 | MIT | XY chart parser, layout and renderer only |
| [@dagrejs/dagre](https://www.npmjs.com/package/@dagrejs/dagre/v/1.1.8) | 1.1.8 | MIT | Directed graph layout |
| [@dagrejs/graphlib](https://www.npmjs.com/package/@dagrejs/graphlib/v/2.2.4) | 2.2.4 | MIT | Graph representation for Dagre |
| [@lobehub/icons-static-svg](https://www.npmjs.com/package/@lobehub/icons-static-svg/v/1.107.0) | 1.107.0 | MIT | Provider logos |

The Markdown plugins and the selection toolbar use the same KaTeX release through the override in `package.json`. The diagram renderer uses a separate `xychart` alias so it can use the newer chart code without loading a second layout engine. English OCR uses the compressed `4.0.0_best_int` data and the LSTM build of Tesseract.

## Build and test tools

| Package and source | Version | License | Purpose |
|---|---|---|---|
| [acorn](https://www.npmjs.com/package/acorn/v/8.19.2) | 8.19.2 | MIT | Validate generated module syntax and scopes |
| [esbuild](https://www.npmjs.com/package/esbuild/v/0.28.2) | 0.28.2 | MIT | Bundle browser modules and content scripts |
| [postcss](https://www.npmjs.com/package/postcss/v/8.5.35) | 8.5.35 | MIT | Prepare the KaTeX font rules and isolated card styles |
| [playwright-core](https://www.npmjs.com/package/playwright-core/v/1.59.1) | 1.59.1 | Apache-2.0 | Chrome integration tests |

## Files kept here

The [avatars](avatars/) are the original project's 64-pixel provider images. Their sources are the Hugging Face profiles for [Anthracite](https://huggingface.co/anthracite-org), [Elorian](https://huggingface.co/elorian), [Gryphe](https://huggingface.co/Gryphe), [InclusionAI](https://huggingface.co/inclusionAI), [Inference.net](https://huggingface.co/inference-net), [Moondream](https://huggingface.co/vikhyatk), [Nexa](https://huggingface.co/nex-agi), [Sao10K](https://huggingface.co/Sao10K), [ScaleDown](https://huggingface.co/scaledown), [TheDrummer](https://huggingface.co/TheDrummer), [Thinking Machines](https://huggingface.co/thinking-machines-lab), [TypeSafe](https://huggingface.co/typesafe), [Writer](https://huggingface.co/Writer) and [Xingchen](https://huggingface.co/xingchen-agi), plus [Reflection](https://reflection.ai/). The original downloads did not record separate image licenses. Provider names and artwork belong to their respective owners.

The [license copies](licenses/) cover packages whose npm archives omit license text. The sources are [rrweb](https://github.com/rrweb-io/rrweb/blob/26efead9d248a8a4cf77ef67a5a463677c74140f/LICENSE), [remark-math](https://github.com/remarkjs/remark-math/blob/d5d0660b150810a535bbb07eac6cc96a4510aa24/license), [rehype-katex](https://github.com/remarkjs/remark-math/blob/88a9497e1ede93b958237c85edbf5651faeca7af/license) and [Lobe Icons](https://github.com/lobehub/lobe-icons/blob/979a584b5e04a0354532c3ec296092ce57d9a9c9/LICENSE). The two math plugins share a license. The English language data keeps its existing [Tesseract notices](licenses/tessdata.txt). A build assembles the installed notices in `assets/THIRD_PARTY_NOTICES.txt`.

The separately maintained PTK fork and its provenance remain in [src/security/](../src/security/). The optional host runtime has its own [lockfile](../tools/security/runtime/package-lock.json).

## Updating a dependency

1. Run `npm install --save-exact <package>@<version> --ignore-scripts`. Add `--save-dev` for a build tool.
2. Check the lockfile diff, update the corresponding row above and review any upstream license changes.
3. Run `npm ci --ignore-scripts`, `npm audit`, `npm run package`, `npm run test:build` and `npm run test:zip`. The build tests check the table against the lockfile. The ZIP suite exercises the installed extension in Chrome using local fixtures.
