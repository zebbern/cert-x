# cert-x

cert-x is an AI assistant in Chrome’s side panel. Ask it to read open tabs, work with PDFs, draft documents, or fill forms. Choose a local model or connect a hosted provider. MCP servers and local computer tools are optional.

## Install in Chrome

1. Sign in to GitHub, open [builds from main](https://github.com/zebbern/cert-x/actions/workflows/extension.yml?query=branch%3Amain+event%3Apush), and select the latest successful run. Under **Artifacts**, download **cert-x**. You can also [build from source](#build-from-source).
2. Extract the ZIP to a folder you plan to keep. It should contain `manifest.json` at the top level.
3. Open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked**, and select that folder.
4. Open cert-x from the toolbar. Choose **Add a provider** and select a model. Provider keys and MCP tokens are stored in your Chrome profile.

**Updating an existing installation** — Use the same folder and click **Reload** on the extension card. Loading a new folder can change the extension ID, separating the new installation from your history and native host registration. If you already load the repository root, follow the source build steps below before reloading.

## Build from source

Use Node.js 24 and npm. From a Git checkout or source ZIP, install the locked dependencies once and repeat the install after lockfile changes.

```sh
npm ci --ignore-scripts
npm run build
```

The first install normally needs network access. After installation the build runs offline, with no API keys. If your npm cache already contains the packages, use `npm ci --offline --ignore-scripts`.

Run `npm run package` to build and create a ZIP. Load `dist/` in Chrome, or share `cert-x.zip`. The build also refreshes the developer checkout in place. Packaging uses Windows tar or Unix zip. GitHub Actions checks the ZIP on pull requests and pushes to main. Published [releases](https://github.com/zebbern/cert-x/releases) receive a `cert-x.zip` asset.

For development in a Git checkout, track new runtime files before packaging. Run `npm run test:build` to check the inventory, exercise the model and storage interfaces, and verify two clean rebuilds.

Edit the extension under [src/](src/). Rebuilding replaces the installed copies at the repository root. The build is independent of Kimi. Moonshot remains available as an optional model provider.

| Directory | Contents |
|---|---|
| [src/](src/) | Extension code, Chrome manifest, translations and first-party assets |
| [vendor/](vendor/) | [Dependency versions, sources and licenses](vendor/README.md), avatar images and license copies |
| [tools/](tools/) | Build scripts, tests and the optional native host |
| [docs/](docs/) | Developer guides and [reference documents](docs/references/) |

Click the version in Settings to copy the version and build ID. Each rebuild writes `pages/build.json`. Run `node tools/picker/build-inventory.cjs` to print the matching file list, sizes, hashes and duplicate groups. The inventory covers extension resources and leaves tests, local connection data, development tools and evidence in the checkout. The package includes third-party notices at `assets/THIRD_PARTY_NOTICES.txt`.

See the [source and migration notes](docs/extension-migration.md) for the module map, saved-profile compatibility and Chrome tests.

## Profiles and workspaces

Use **Add a provider** on first launch or **Manage models** in the model menu. Open profiles and workspaces from the panel or Settings. **Duplicate** creates a draft until you press **Save**. Back asks about unsaved edits. In narrow panels, **Open saved settings in a new tab** leaves the draft in the panel and opens the saved section separately.

For a standard hosted provider, choose the provider and enter your key. cert-x supplies its name and URL and discovers models automatically. Use **Set name**, **Change URL** or **Set model IDs** for exceptions. Local and custom endpoints stay editable. See [Choosing a model](docs/provider-notes.md) for provider priority, offline behavior and troubleshooting.

Choose a profile beside the model picker. **Default** offers every tool and MCP server except security testing; **Research** starts with browser and file tools, while **Coding** and **Bug bounty** also include commands. Job status and Stop remain available. Research, Coding and Bug bounty start with no MCP servers selected; choose existing connections under **Settings → Profiles**. Profiles do not enable local access or change your approval mode.

Profiles contain instructions, an optional model preference, tool selections, MCP connections and permission preferences. Edit or duplicate any profile, reset built-ins or delete custom profiles. **Preferred model** and **MCP connections** appear directly in the editor. Expand **Tools** or **Permission preferences** for individual rules. Global Disabled and Always ask rules still apply.

Use the folder icon beside Settings to create or choose a workspace. Leave the name blank to use the working folder’s name. Changing that folder later preserves the saved name. A workspace can hold a default profile, shared notes, pinned files and pages, and optional model, tool and connection overrides. New chats inherit their workspace. Once you create a workspace, history can filter by it. Removing a workspace marks its chats **Kept** so they remain available until you delete them. History retains the ten newest ordinary chats.

## Interactive replies

In an ordinary chat, select a model that supports function calling. Describe the result you want in your message. The model can choose these eleven tools without a separate command or toggle. They are available to the main chat outside security-testing profiles.

Ordinary chat accepts a batch of calls from any supported model. Separate tab reads and independent display cards can run together. A read following one navigation can omit the tab ID and use the result automatically. If several pages open together, the model can use `afterUrl` to identify an earlier navigation by its exact URL. An explicit tab ID always refers to that tab. Reads that scroll the same page stay in order. Failed or ambiguous navigation results require clarification before a dependent read can proceed.

Ready documents, charts and tables appear while you answer a question. The model receives the results in their original order. A packet listing specific items can open for review as soon as those items are ready. A table that exactly repeats a chart from the same reply starts folded when you asked for a chart alone. Expand it to filter and export its rows independently.

When Chrome reports a native alert, confirmation or prompt in an ordinary chat, the panel shows what the page is waiting for. Respond in the browser tab. If a dialog interrupts a page action, the model receives an incomplete result with the dialog type and message. A dialog that opens later appears in the next model request if it is still open. After closing it, check what changed before repeating the action.

| Ask for | Tool | What opens in the conversation |
|---|---|---|
| “Ask me which date and venue work before drafting the invitation.” | `ask_user` | One or more questions with optional choices. Review the answers together, send them or skip. When typing in the main composer, choose **Use as answer** or **Queue separately**. |
| “Make these expenses searchable and let me download the rows.” | `present_table` | Search all columns or one column. Click a value to filter and click it again to clear. Use Home and End to reach the first and last rows. Download all matches or just the checked matches in their current order. |
| “Draft an invitation I can edit.” | `create_document` | A local editor with named versions, find and replace, and text download. |
| “Compare these two versions and show only changes.” | `compare_drafts` | A line-by-line comparison with a Changes only control. |
| “Shorten the invitation I just shared. Show me the edits for review.” | `propose_revision` | Review individual changes, apply selected edits or keep a separate version. A stale proposal cannot replace newer writing. |
| “Compare these two quotations and show the differences.” | `compare_passages` | The passages stay attached to their sources, with changed words highlighted. |
| “Make a reading outline of this article.” | `reading_outline` | Ordered sections, summaries, and links back to quoted passages when available. |
| “Prepare a packet containing the invitation and the filtered guest list.” | `prepare_packet` | Review earlier cards, document editions and row counts, then download a printable HTML file. |
| “Plot attendance each month as a line chart.” | `present_chart` | An interactive line or bar chart and a data table. |
| “List which reference supports each statement.” | `show_sources` | Claims paired with links. Model-supplied references are labelled unverified. |
| “Read this invitation aloud.” | `read_aloud` | A player that uses available on-device voices. Press Play to start. |

**Save** keeps your local document and protects its chat from ordinary history cleanup. Find saved work under **History → Documents**. Use **Save version** for a named milestone. **Use this revision** attaches a snapshot for the next message. Inspect or remove it before sending. Later edits stay local unless you update the attachment. Permanently deleting the chat also deletes its saved revisions.

Use **Bookmark line** in a document to mark a place and move between marks. Save the document to keep its bookmarks. **+ → Open chat in a tab** opens a wider reader at the current message. Use **Refresh** for newer messages. The original composer stays in the panel.

Attach a PDF and choose **Review** to see the text found on each page. Pages without embedded text go through local English OCR. Check scanned text against the page. Text coverage does not include everything in a chart. For an image-capable model, **Attach page image** adds that page to the message using one attachment slot. After a reload, reattach the original PDF to add more images.

Identical PDF or DOCX files in one active draft can share the work of reading their contents. Each copy keeps its own filename, preview and attachment slot. Scanned pages share a queue sized to the device. Files with embedded text can finish while OCR is running.

Ask for a flowchart or sequence diagram to get a Mermaid preview. **Show source** and **Copy** keep the original text available. Unsupported diagrams display the source.

Type **@** to choose a page in the current tab group. If the page changes, review the reference and choose whether to keep its original link or use the current page. Passage actions include comparing two quotes, copying with attribution, and saving links in a named reading set. **Find passage** uses the browser’s text highlighting where supported. If the text changed or occurs more than once, use the saved words with the browser’s Find command. **Back to passage** returns to the originating card while it remains open.

## Keeping drafts and backing up chats

Choose **+ → Keep draft** to store the current text and filenames on this device. Choose **Update** to replace the saved snapshot after editing. After a restart, open the chat marked **Draft** in History. A draft with no sent messages can be restored into an empty chat. Attach its files again before sending. Sending the draft clears the saved copy. **Remove saved copy** leaves the text in the current editor.

In **History → Back up or restore chats**, select chats to download a plain-text JSON backup. It includes chat text, titles, dates and kept status. Check **Include saved documents and versions** to add originals, edits and named milestones. Attachments and connection settings are excluded. Anything typed into a message or included document can appear in the file. Appearance, language and zoom are optional.

**Open backup** previews new, unchanged and conflicting records before restore. Restored copies are read-only in History. Conflicts are skipped unless you choose separate copies. **History** searches message text and opens matching replies. Removing a chat offers **Undo** for ten seconds, then **Recently deleted** keeps it recoverable for seven days. Restore one or several chats, or choose **Delete now** for permanent removal.

### Reusing prompts

Choose **Save as prompt** on a message or **+ → Saved prompts** in the composer. Inserting a prompt preserves your current draft. A prompt stays local until you send it or explicitly schedule it. Daily and weekly schedules use local time and the model selected in the prompt editor. Scheduled writing sends only the saved text, without chat history, tools or attachments. Each run may incur provider charges. Chrome needs to be running for alarms to fire on time. Find the latest result under **Saved prompts**. Set the schedule to **Off** to stop future runs.

**+ → Dictate** appears when Chrome supports speech recognition. Start listening, review the words and insert them into your draft. Chrome may process speech online. Assign keyboard shortcuts for focusing the composer and stopping a reply in Chrome’s extension shortcut settings. **Ask cert-x** in a link or editable field’s context menu stages the link or selected text.

Chats share only saved workspace context and a workspace output view, not each other's transcripts. Pinned references are not automatically opened or read. File references require absolute paths; page references are selected from open HTTP(S) tabs. Notes can include project decisions, targets, exclusions or account/role details. There are no automatically generated cross-chat summaries or background model calls.

Model selection follows **explicit chat choice → workspace preference → profile preference → app default**. Existing chat model choices are preserved. **Use default model** in the model menu clears a chat override. Missing preferred models block sending and ask you to choose an available model. Profile/workspace changes take effect on the next message; newly restricted tools are blocked immediately, including calls awaiting approval. Subagents inherit their parent's task configuration.

The selection toolbar's **Explain** and **Translate** actions use your app default model. If the saved default is unavailable, cert-x won't send your selection to another provider.

Model search matches words in any order across the model name, ID and provider. The picker lists results as providers respond. You can use a ready model while other providers load. The saved preference or configured order determines the initial choice regardless of response time. If a reply fails, **Retry with** names the alternative provider and model before resending the turn. This changes the current chat only. When the provider reports remaining request or token limits, the model picker shows the latest counts and reset times. A reminder appears as the reported window runs low.

With a working folder, `local_run_command` may omit `cwd`; the extension resolves the absolute directory before approval. Other file paths remain absolute. A working folder and target notes are context, not access sandboxes. MCP discovery during a chat only starts selected connections; settings connection checks can still test configured servers explicitly. Removing a connection from one workspace does not stop another chat's jobs.

Expand **Outputs → Workspace** to see outputs from member chats, with their source chat identified, or use the workspace editor's output view. Files remain in place. Deleting a workspace removes its grouping/context only: chats, files, tabs, outputs and jobs remain. Removing a custom profile makes affected workspaces use Default; chats inherit their workspace profile or Default.

## Optional CSP control

Open **Settings → Tools & permissions → Browser → Page controls**, select a tab, then use **Unblock CSP**. The neutral switch changes response-header rules for that tab's exact origin. Click **Reload to apply** when ready; cert-x never reloads automatically. The side panel shows active controls and offers Turn off and Reload.

This is a manual browser control, independent of profiles and Full access. Rules survive service-worker suspension but clear on browser restart, tab closure/replacement or navigation to another origin. Turning the switch off requires a reload to restore the policy on the loaded page. Like the supplied CSP Unblock implementation, this removes CSP response headers; it does not remove HTML meta policies or policies from service-worker-generated responses. It does not require another debugger attachment.

## Security testing

The Bug bounty profile includes native security testing derived from PTK v10 — one extension, nothing else to install (setup, companion upgrade notes and limits: [security documentation](src/security/README.md)). Open **Settings → Security testing** or use the compact chat panel to select a target, engines, accounts, and scan preset. The agent can run the same capabilities through its security tools and use results for follow-up testing.

DAST, IAST, SAST and SCA share cert-x's permissions, browser controls, workspaces, findings and Outputs. Supporting agent tools provide request capture/replay, workflow recording/macros, JWT operations, reconnaissance, codecs and browser port observations. A successful start does not establish coverage; inspect readiness, progress, skips and evidence before drawing conclusions.

**Thorough** and **PTK defaults** — strategies, link discovery, scheduler behavior, per-run overrides, user limits and concise status output — are described in [security documentation](src/security/README.md).

For an agent-created text payload up to 256 KiB, the browser `upload` tool accepts `generated: { filename, content, mimeType? }` and a CSS file-input selector. It selects an in-memory file without a local download or native-host setup. Existing user attachment IDs and absolute local paths remain supported. Path-based selections return a zero-byte warning when Chrome cannot distinguish a missing source from an intentionally empty file, and a stalled debugger command returns a bounded error rather than holding the agent indefinitely.

Use a browser tab logged into the intended account for IAST/SAST/SCA. Verified saved header/cookie snapshots support DAST, replay and account comparisons; they do not create a separate browser identity. Configure workspace targets and exclusions, inspect protected evidence, and verify identities when comparing accounts. Request status alone does not prove an access-control issue.

Findings and evidence remain owned by their chat and aggregate through workspace outputs. Completed evidence survives worker restart; interrupted scans are not silently replayed. Old companion records and coexistence with existing PTK installations are covered in [security runtime, configuration and validation](src/security/README.md), along with supported transports, recovery, test evidence and limitations.

## Knowledge graph

Recon and findings build a persistent map of the target, stored per workspace and shared across its chats (a chat outside a workspace keeps its own). `graph_write` adds typed nodes (origins, routes, params, tech, roles, accounts, findings, observations, evidence) and edges; `graph_find` filters or traverses; `graph_digest` returns the decision summary — coverage counts, unvisited routes, untested inputs, chainable findings and playbook suggestions. Playbook seeds distilled from common methodology (sources: the [reference documents](docs/references/); file-upload chains, SQLi through WAF bypass, LFI wrappers, XXE, OAuth/2FA takeover, IDOR, business logic, SSRF, deserialization, agentic-AI/LLM attacks) are matched against the frontier on demand, never stored in the prompt. The map survives restarts and holds up to 500 nodes; past 2 MiB the oldest observations are dropped first. `graph_write` with `reset:true` clears it.

cert-x stores tool call counts, error counts, and which tools succeeded after an error in local Chrome storage. The agent can read a summary through `get_capabilities` under `telemetry` to identify repeated failures.

## Fast browse

Fast browse is a switch at the bottom of the model menu (also under **Settings → Models**). It is on by default once there is something to run it with: a saved OpenRouter provider needs nothing more; otherwise the switch asks for one key, TypeSafe or OpenRouter (recognized by its `sk-or-` prefix), and checks it with one real decision before saving it. While it is on, the agent gets a `browse` tool, one system-prompt line telling it to hand multi-step page tasks to it, and a hint on its first snapshot of each page with form fields. It finishes a multi-step page task — signing in, getting past a consent wall, reaching a form, walking an app so capture records its API — in one tool call instead of one model turn per click. A fast decision model picks each click, value, option and Enter until the goal is visibly done, then the tool returns the steps and the final page with live refs. A TypeSafe key runs Jev; OpenRouter runs Gemini 3.1 Flash Lite. Text to type goes in named `values`: the decision model gets the names, and their text is replaced by the name wherever it shows up in what is sent or returned (URL, page text, element names; a value under four characters only in the field it was typed into). The page's own text is sent to the decision model as data. Actions run through the normal click/fill/select tools, so the changed-element guard and the highlight apply, and Stop ends the loop. While the switch is off, or has nothing to run on, the tool is not offered.

## Live sessions

The extension can be exercised end-to-end against a practice target with a real model, unattended; the M4 evidence baseline was produced this way. See [docs/live-sessions.md](docs/live-sessions.md) for the runner, targets and how to read results; [docs/backlog.md](docs/backlog.md) tracks open items.

## MCP connections

In the side panel, open **Settings → MCP servers**. Choose **Add a server**, paste its URL, then **Connect**. cert-x tests the server, opens sign-in if requested, and uses the hostname as the name unless you choose **Set name**. Postman (US) uses sign-in. Postman (EU) uses a key from the EU account. Local stdio MCP servers run through the optional native host below.

## Local computer access (Windows)

The native host adds `local_run_command`, `local_read_file`, `local_write_file`, `local_list_directory`, `local_read_job`, `local_cancel_job`, and tools discovered from local stdio MCP servers. Install Node.js 22 or newer, reload the extension, then open **Settings → Local computer**. Under **Set up connection**, check the detected browser or select one if prompted. Use **Change** to override detection. Copy the command and run it from this repository folder.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\host\install.ps1 -ExtensionId YOUR_32_CHARACTER_EXTENSION_ID
```

The installer copies the host into `%LOCALAPPDATA%\cert-x\native-host\Chrome\<extension-id>` and registers `com.cert_x.host` for the current user and that exact extension ID. No administrator rights are required. Add `-Browser Edge` or `-Browser Chromium` for those browsers. Rerun the installer after editing the host; rebuilding the extension does not update the installed copy. `-GenerateOnly` prepares files without registration; `-Uninstall` unregisters the selected browser while preserving installed files.

The host connection is checked automatically. When connected, select **Allow local access**. The toggle saves immediately and shows the saved state next to it. Tools appear on the next agent message in the same conversation; a new conversation is not required. Manage remote and local servers separately under **Settings → MCP servers**. Unless a tool rule overrides it, **Full access** runs local commands, file operations, and local MCP tools without prompts. In the other approval mode, local calls require **Allow once**; denying it does not execute it. The approval displays the full arguments. Browser domain grants do not authorize local operations. The local-access toggle remains required in either mode. Disabling local access immediately disconnects the host and stops its active command/MCP processes.

Commands run as your current OS user in noninteractive Windows PowerShell, with an explicit absolute working directory. There is no filesystem sandbox: an approved command or configured MCP server has your account's access. File tools also require absolute paths. Writes create new files by default; replacing a file requires `overwrite: true`. Overwrites use a temporary sibling and rename, replacing the file identity/metadata. Symlink overwrite targets are rejected. Directory creation and other filesystem operations are available through approved commands.

Foreground command duration is limited to 120 seconds (30 seconds by default), with up to 128 KiB combined stdout/stderr (64 KiB by default). Use background mode for longer jobs. File reads return up to 512 KiB per call and support byte-offset pagination; use base64 for binary data or lossless chunks. Writes accept up to 512 KiB, subject to the 900 KiB encoded message limit. Result fields distinguish nonzero exits, timeout, cancellation, and truncated output. A timeout or cancellation, foreground or background, kills the command's whole process tree, including children started during the kill; if Windows cannot list processes (WMI), command results and job summaries carry a `warning` that child processes may still be running. Cancellation cannot undo changes already made. Operations are never automatically replayed after a disconnect.

### Local MCP servers

Open **Settings → MCP servers → Add local server**. Enter the executable in **Command** and one argument per line in **Arguments**. The command doubles as the server name unless you choose **Set name**. Expand **Working directory & environment** only if needed. Use **Save server** to keep the configuration. **Test** is optional. Existing stored configurations are retained.

```json
[
  {
    "label": "My server",
    "command": "node",
    "args": ["C:\\projects\\my-mcp\\server.js"],
    "cwd": "C:\\projects\\my-mcp",
    "env": { "EXAMPLE_SETTING": "value" }
  }
]
```

`command` is an executable and `args` is an argument array, not a shell command. `cwd` defaults to your home directory. Environment entries override the inherited host environment and are saved in local Chrome storage. `npx` and `npm` are supported on Windows through their Node entrypoints, without shell argument interpolation; include `-y` when using `npx` to avoid an interactive install prompt. Other `.cmd`/`.bat` launchers are rejected; use the underlying executable or Node entrypoint.

Saving and enabling a configuration authorizes starting those programs for tool discovery. **Test** also launches the entered program. Agent calls to discovered tools follow the selected approval mode and tool rules. Up to eight server processes persist for the native connection; changing the local server list resets MCP processes while preserving command jobs; disabling local access or disconnecting the host stops both. Discovery supports pagination (up to 256 tools/server), JSON-RPC errors and tool-level `isError`; cancellation/timeouts terminate the affected server, including other in-flight calls to it. It restarts on the next explicit request. The client exposes MCP tools; sampling, roots, elicitation, resources and prompts are not implemented. Non-text tool content is returned as structured JSON, not rendered as inline media.

The implementation follows [Chrome native messaging](https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging) and [MCP stdio transport](https://modelcontextprotocol.io/specification/2025-03-26/basic/transports). Windows installation and Chromium are tested; macOS/Linux installation is not provided.

## Capability health, background jobs and task outputs

**Settings → Capability health** checks the native host and shows configured model providers, current MCP discovery, Browser control and permission overrides. Configured providers are not presented as credential-tested connections. The agent can use `get_capabilities` with an optional tool-name filter to inspect the same state. A missing job-capable host produces an update notice; rerun the installer, then reload the extension.

For long commands, use `local_run_command` with `background: true`. It shares the existing Run commands permission. `local_read_job` returns state and incremental stdout/stderr chunks; pass the returned `nextCursor` on the next read. `local_cancel_job` stops the process tree and returns terminal status. These operations are scoped to the task, including its subagents. Job reads/cancellation do not normally prompt, but explicit tool rules still apply.

Up to eight jobs run concurrently, for up to one hour each (30 minutes by default). The host retains up to 32 jobs and the latest 1 MiB of output per job; evicted output is explicitly marked truncated. **Local computer → Background jobs** shows status, incremental output and a Stop action. Jobs run between chat messages while the host stays connected. Stopping a chat does not stop an already-started job; use Stop. Closing the browser, reloading the extension or disabling local access terminates the host and its jobs. Interrupted status remains visible, but output held in the old host is unavailable after a restart.

Each chat has a collapsed **Outputs** tray. Native file writes, browser file saves/downloads and screenshots are captured automatically within retention limits. `save_as_pdf` saves its generated PDF to Downloads. For shell commands, list up to 16 absolute output paths in `outputs`; existing regular files are collected when the command ends. Commands without declared output paths are not scanned for file changes.

Use **Preview**, **Open** (a background browser tab), **Show** (reveal a browser download), or **Use in chat**. Preview renders text/images safely; binary files such as PDFs can be attached using the existing file parser. File previews/attachments are limited to 8 MiB, text previews to 64 KiB, and inline downloads/screenshots to 2 MiB. The tray retains up to 100 references and 12 MiB of inline data across tasks. Native file contents are read on demand; dropping an old reference never deletes its file.

**MCP servers → Import configuration** accepts a common `mcpServers` JSON object or a server array. Preview first, then select entries to add. Existing servers and credentials are preserved; duplicate remote URLs or identical local launch configurations are skipped. Unsupported transports, custom headers and disabled flags are reported, not silently discarded. Environment placeholders remain literal text. Import does not turn local access on, but an enabled local server may start during later discovery.

## Tools & permissions

Open **Settings → Tools & permissions** to set defaults for Browser, Local computer, all MCP servers, or an individual MCP server. Expand a group or search to set a per-tool override.

| Rule | Behavior |
| --- | --- |
| Use current mode / group default | Inherit the next default |
| Always ask | Ask for each call, including in Full access |
| Allow | Run without an approval prompt |
| Disabled | Hide from future model tool lists and block execution |

Individual rules override server/group defaults. Server defaults override the overall MCP default. Parent capabilities still win: disabling Local computer or removing a server blocks it regardless of an Allow rule. A group default of Disabled can have individual Allow exceptions; it is not a master capability switch.

Inherited Browser tools retain their existing safe-action and remembered-domain approval behavior. Inherited Local computer and MCP tools ask in Requires approval and run directly in Full access, except job status and cancellation, which are safe by default. Explicit Always ask ignores remembered domain approvals. A label beside the chat mode indicates custom overrides. **Reset defaults** removes all saved rules, including rules for unavailable servers.

Policy is checked at execution and again after approval, so changes apply to already-loaded tools and subagents. Disabled tools disappear from model schemas on the next turn; an old schema cannot bypass the execution check. Already-running operations are not undone. MCP rules identify the server configuration and original tool name, not the generated alias or discovery order. A local server's command, arguments, working directory or environment changes its identity. Remote credential refreshes at the same URL keep that endpoint's rules.

Browser control obeys the same rules. Calls needing approval appear in both its page and Tools & permissions; they expire after two minutes and are denied when the controller disconnects. Rules are tool controls, not a sandbox: an allowed command or script can still perform operations offered by another disabled tool.

Every tool call is checked against its schema before it runs. A numeric string is read as a number, a left-out free-form object argument as empty, a `tab` or `tabId` argument may name a tab by one unique piece of its URL or its exact title, and a call that cannot be fixed comes back with the expected arguments and a corrected example of the same call instead of running. Security tools also take `runId: "latest"` for the chat's newest run.

## Browser control

**Settings → Browser control** lets an external WebBridge controller drive browser tools. This is separate from **Local computer**, which lets cert-x access local files and commands.

The side panel, model providers, MCP, and Local computer work without WebBridge. To use an external controller, start a compatible companion and choose **Connect → Allow & connect**. The default is `ws://127.0.0.1:10086/ws`. **Custom address** accepts local WebSocket endpoints or TLS (`wss://`) endpoints on other computers. Credentials, query strings, fragments, and paths other than `/ws` are rejected.

Authorization is explicit and scoped to the normalized endpoint. Existing `ws_should_connect` settings alone do not grant access: after updating, authorize the controller once. A connection becomes **Connected** only after `hello_ack` and a successful `/status` response with `running: true` and a semantic `version`. If the acknowledgement provides `daemonVersion` or `version`, it must match `/status`. The page shows the controller's reported name (or WebBridge), version and address, and reports unavailable services, handshake failures and the companion's already-in-use response (4409).

**Disconnect & revoke** closes the connection, clears endpoint authorization and stops reconnection. New tool calls are blocked before verification and after revocation. Already-running actions may finish. Explicit connection changes are accepted only from extension pages; the authorization endpoint is restricted to the settings page.

The legacy companion does **not** authenticate individual agents. Endpoint authorization and TLS do not turn its reported name/version into a cryptographically verified identity. Only authorize a trusted companion; authenticated per-agent pairing requires changes to that companion. The companion executable and its live connection are not modified by this repository's build or tests.

## Validation

Install dependencies and build before running the tests. The build checks each panel and worker module for duplicate top-level names with `tools/picker/scope-check.mjs`.

```text
node tools/picker/apply-picker.js
node --test tools/host/tests/*.test.js tools/host/tests/*.test.cjs tools/picker/tests/*.test.js src/providers/*.test.js tools/ptk/*.test.cjs tools/ptk/*.test.mjs tools/security/tests/*.test.mjs
```

After `npm run build`, use `npm run test:dist` to load only the packaged files in disposable Chrome profiles. After `npm run package`, use `npm run test:zip` to check the archive byte for byte and run the same tests on the extracted extension. Run `node tools/picker/tests/options.browser.cjs` for the options page's theme, language, saved grants and side-panel checks.

The host's raw HTTP/2 and TLS tests load the runtime's pinned packages; install them once with `npm ci --ignore-scripts --prefix tools/security/runtime`. The managed-browser host tests (`security-browser*.test.cjs`) skip unless `CERT_X_TEST_RUNTIME` points at a prepared runtime; `tools/run-browser-tests.cjs` runs them when one is installed.

Real Chromium checks use temporary profiles and local fixtures. Run every check in the list below with real exit codes (nothing silently skips; the DVWA rehearsal is reported as skipped unless DVWA answers at `DVWA_ORIGIN`, default `http://127.0.0.1:4280/`, and the two managed-browser checks unless a local runtime is installed) via:

```text
node tools/run-browser-tests.cjs
```

Individual checks:

```text
node tools/picker/tests/native-test.js
node tools/picker/tests/dvwa-rehearsal.cjs
node tools/picker/tests/browser-control-ui-test.js
node tools/picker/tests/contexts-ui-test.js
node tools/picker/tests/selection-model.browser.cjs
node tools/picker/tests/csp-ui-test.js
node tools/picker/tests/record-arm.browser.cjs
node tools/picker/tests/parallel-subagents.browser.cjs
node tools/picker/tests/model-404.browser.cjs
node tools/security/tests/browser-smoke.cjs
node tools/security/tests/ui.browser.cjs
node tools/security/tests/utilities.browser.cjs
node tools/security/tests/lifecycle.browser.cjs
node tools/picker/tests/iast-real-test.js
node tools/picker/tests/dast-real-test.js
node tools/picker/tests/dast-coverage-real-test.js
node tools/picker/tests/authz-real-test.js
node tools/picker/tests/authz-transport-real-test.js
node tools/picker/tests/dast-start-real-test.js
node tools/picker/tests/cdp-screenshot.browser.cjs
node tools/picker/tests/upload-lifecycle.browser.cjs
node tools/security/tests/browser-parity.cjs
node tools/security/tests/runtime-browser-dast.cjs
node tools/security/tests/cve-wire-parity.browser.cjs
node tools/security/tests/html-discovery.browser.cjs
node tools/security/tests/investigation.browser.cjs
node tools/host/tests/security-browser.test.cjs
node tools/host/tests/security-browser-workers.test.cjs
```

`tools/picker/tests/ref-guard.browser.cjs` (non-blocking interact highlight, changed-element ref refusal), `tools/picker/tests/browse.browser.cjs` (the browse loop with a scripted decision model), `tools/picker/tests/fast-browse-ui.browser.cjs` (the Fast browse switch and key check in the model menu and Settings) and `tools/picker/tests/stream-liveness.browser.cjs` (a subagent that streams reasoning or only keep-alive comments past the stall budget finishes; a silent or cut stream reaches the orchestrator as its own error after the retries; a refusal or a missing model is not retried and comes back marked not retryable) use test hooks, so they need a test build first: `KI_TEST_HOOKS=1 node tools/picker/apply-picker.js`. Rebuild without the variable afterwards. Two scripts make real, paid model calls and belong to neither suite. `node tools/picker/tests/browse-ab.cjs --model=<openrouter model>` compares whole chats with Fast browse on and off on the same fixtures (a real chat model and real Fast browse, keys `OPENROUTER_API_KEY` and `TYPESAFE_API_KEY` from `.env.local`, never printed; production build): tasks done, time, chat-model calls and how often the model chose `browse`. On the test build, `node tools/picker/tests/browse-live.cjs typesafe:jev-latest openrouter:<model>` runs real decision models (keys from `.env.local`) on seven local fixtures and reports pass rate and latency per backend; a scenario passes on what the fixture server received, not on the model's own "done".

The native-host test checks same-conversation tool enablement, Full access, approval overrides, files, commands, local/remote MCP, jobs and outputs. It uses temporary Chromium host registration and refuses to replace an existing registration. Chrome/Edge registrations are unaffected. Browser control tests use a local WebSocket fixture, never the user's running controller.

Browser checks load Playwright through `tools/playwright-module.cjs` (`PLAYWRIGHT_MODULE` names a module outright; otherwise the repository's `node_modules`, then the Windows global npm install, `npm i -g playwright`) and find Chromium with `tools/chromium-path.cjs` (the newest build Playwright has installed; `CHROMIUM_PATH` overrides); three unit files (`src/providers/authz.test.js`, `src/providers/security.test.js`, `tools/security/tests/detectors-analysis.test.mjs`) launch Chromium too; provision a build with `npx playwright install chromium`. `dast-differential.test.mjs` and `investigation-api.test.mjs` also need the pinned upstream reference beside the repository; see [verification references](tools/security/reference/README.md) for the exact commit. The expanded targeted fixtures also require Node's SQLite support and Python with Jinja2. Security detector tests include isolated browser execution; see [security verification](src/security/README.md) for the independent PTK reference and per-engine parity commands.
