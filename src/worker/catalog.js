var cP = `<!--
Vendored from zebbern-code, commit 1084f1d2171199e7d77adbb0a00025350746cb86,
packages/agent-core/src/tools/builtin/collaboration/agent.md.

Adaptation notes (for the browser PoC):
- Removed CLI-specific "wire file" reference.
- Removed "resume id" guidance (v1 of the browser agent has no resume).
- Removed \`subagent_type\` references (this extension has one subagent type).
- The when-NOT-to-use paragraph and the "leave that scope to it" paragraph
  are preserved verbatim — both are the load-bearing pieces of the prompt.
-->

Launch a subagent to handle a task. The subagent runs as a same-process loop instance with its own context.

Writing the prompt:
- The subagent starts with zero context — it has not seen this conversation. Brief it like a colleague who just walked into the room: state the goal, list what you already know, hand over the specifics.
- Lookups (read this URL, run that query): put the exact URL or query in the prompt. The subagent should not have to search for things you already know.
- Investigations (figure out X, find why Y): give the question, not prescribed steps — fixed steps become dead weight when the premise is wrong.
- Do not delegate understanding. If the task hinges on a specific URL or selector, find it yourself first and write it into the prompt.

Usage notes:
- A subagent's result is only visible to you, not to the user. When the user needs to see what a subagent produced, summarize the relevant parts yourself in your own reply.

When NOT to use Agent: skip delegation for trivial work you can do directly — reading a file whose path you already know, searching a small known set of files, or any task that takes only a step or two. Delegation has a context-handoff cost; it pays off only when the task is substantial enough to outweigh it.

Once a subagent is running, leave that scope to it: do not redo its searches or reads in parallel, and do not abandon it midway and finish the job manually. Both undo the context savings the delegation was meant to buy.
`
    .replace(/^<!--[\s\S]*?-->/, ``)
    .trim(),
  lP = [
    `Load a registered skill from the current skill listing. BLOCKING REQUIREMENT: when a skill from the listing matches the user's request, you MUST call this tool first and follow the loaded instructions (not improvise from the listing line).`,
    ``,
    "Do not re-invoke a skill to repeat work already done: if a `<zebbern-skill-loaded>` block for it with the same `args` is already present in the conversation, follow those instructions directly instead of calling the tool again. Do call the tool again when you need the skill with different arguments — the loaded block was expanded with the earlier `args` and will not reflect new inputs.",
  ].join(`
`),
  uP = [
    `Persist a reusable skill you have analysed and VERIFIED for a website, so future conversations can load it without re-analysing. Only call this after a real call/recipe has succeeded AND the user has agreed to save it — do not save silently or save an unverified guess.`,
    ``,
    "The `body` must be self-contained: the goal, the exact verified recipe (a fetch/DOM snippet runnable via the evaluate tool), and the parts that change written as $ARGUMENTS or $1/$2 placeholders. Re-using an existing `name` overwrites that skill (use this to refine a recipe or to write back newly discovered facts).",
    ``,
    "Whenever the recipe can be expressed as one parameterized script (an API fetch, or a form fill driven by a field map), ALSO pass `recipe`: it lets future conversations execute the skill deterministically via run_saved_skill — the model then only maps the request into `args` instead of re-planning page steps. `recipe.script` is an async function body receiving `args` (an object keyed by your declared params) and returning a compact JSON-serializable result; it must be self-contained (embed its own selectors / field map / endpoints). Keep the returned result small.",
  ].join(`
`),
  dP = [
    `Execute a saved skill that has a structured recipe, with the given arguments. This is the FAST path for repeating a task on a site the skill already covers: no re-analysis, no step-by-step page driving — the verified script runs once in the page and returns its result.`,
    ``,
    "Only works for skills whose listing line is marked `[executable]`. Your job is to map the user's request (text, an attached résumé PDF, etc.) into the declared `args`; the page interaction is the script's job. Check the skill's parameter docs first (load it with the skill tool if you have not seen them this conversation), fill every required param, and pass values as strings.",
    ``,
    `If the run fails because the page or site changed (selectors gone, unexpected response), do NOT improvise repairs call by call. First load the skill with the skill tool and follow its body to finish THIS run manually (the body carries the task notes — for skills mirrored from a recording it holds the recorded step transcript). Then tell the user the recipe looks stale and offer to regenerate it with /web-skill-creator under the same name (overwriting the old one). If a run surfaces a NEW verified fact (a mapping decision, a limit), offer to write it back into the skill with save_skill under the same name.`,
  ].join(`
`),
  fP = [
    `Hand control back to the user for a step only a real person can complete, then wait for them to finish before you continue. Reach for this the moment you recognize the page is blocked by something you cannot — and must not — do yourself:`,
    `- a login / sign-in wall, or a session that has expired mid-task`,
    `- a CAPTCHA, slider, or other human-verification challenge`,
    `- a 2FA / SMS / authenticator-app confirmation`,
    `- any one-off gate that needs a human (age confirmation, a manual consent dialog)`,
    ``,
    "Never attempt these yourself: do not type credentials, do not try to solve a CAPTCHA, and do not keep retrying the blocked action in a loop — call this tool instead. Write `reason` as a short instruction the user will read on the card: what to do and on which site.",
    ``,
    `What happens: a card appears asking the user to complete the step on the page they are already looking at, then confirm. If the page navigates past the block on its own first (e.g. they finish quickly), control returns to you without a card. This tool does NOT verify the result — when it returns with status "continue", re-read the page (snapshot) to confirm the block is actually gone before proceeding. If it returns status "cancelled", stop and explain that you cannot continue without that step; do not call this tool again for the same block.`,
  ].join(`
`),
  pP = {
    ...kiExtraSchemas,
    navigate: {
      description: `Open a URL in the current working tab, or in a brand-new tab when newTab is true. Waits for the page to finish loading before returning. Use this to move the agent to a new page; for finding an already-open tab, use find_tab.`,
      parameters: {
        type: `object`,
        properties: {
          url: {
            type: `string`,
            description: `Absolute URL to load, e.g. "https://zebbern.com".`,
          },
          newTab: {
            type: `boolean`,
            description: `When true, open the URL in a fresh tab instead of reusing the working tab. Defaults to false.`,
          },
        },
        required: [`url`],
      },
      permissionAction: `navigate`,
      attachesBeforeRun: !1,
    },
    find_tab: {
      description: `Locate an already-open browser tab whose URL matches the given URL or bare domain, and make it the working tab. Use when the user references a page they already have open; if no match exists, fall back to navigate.`,
      parameters: {
        type: `object`,
        properties: {
          url: {
            type: `string`,
            description: `URL or bare domain to match against open tabs (e.g. "https://x.com" or "x.com").`,
          },
          active: {
            type: `boolean`,
            description: `When true, prefer the tab the user is currently looking at over any other matching tab. Defaults to false.`,
          },
        },
        required: [`url`],
      },
      permissionAction: `navigate`,
      attachesBeforeRun: !1,
    },
    evaluate: {
      description: `Run an arbitrary JavaScript expression in the working tab and return its value. For page interaction use it sparingly — prefer find to locate elements/text, and snapshot+click/fill for normal interaction; it remains useful for reading computed values, clearing inputs on macOS where Cmd+A is blocked, or one-off DOM probes. When the site exposes an HTTP API (admin consoles, dashboards), a fetch against it — using the page's own session — is often more precise and verifiable than driving a complex editor UI; consider it early for structured reads and bulk configuration writes.`,
      parameters: {
        type: `object`,
        properties: {
          code: {
            type: `string`,
            description: `JavaScript source to execute. May be an expression or an IIFE; the resolved value (including awaited promises) is returned.`,
          },
        },
        required: [`code`],
      },
      permissionAction: `execute_js`,
    },
    network: {
      description: `Capture and inspect network requests in the working tab. Call with cmd="start" to begin recording, "list" to see captured requests (optionally filtered by URL substring), "detail" with a requestId to see one request in full (request headers, request body, status, response body), or "stop" to end capture. Use to scrape XHR/fetch responses that aren't in the DOM, or to learn what a request needs before replaying it. Call "detail" before "stop": stopping releases the response bodies.`,
      parameters: {
        type: `object`,
        properties: {
          cmd: {
            type: `string`,
            enum: [`start`, `stop`, `list`, `detail`],
            description: `Operation to perform on the network capture session.`,
          },
          filter: {
            type: `string`,
            description: `For cmd="list": substring to filter request URLs by.`,
          },
          requestId: {
            type: `string`,
            description: `For cmd="detail": the requestId to inspect. Get this from a prior list call.`,
          },
        },
        required: [`cmd`],
      },
      permissionAction: `read_page`,
    },
    snapshot: {
      description:
        'Return a compact accessibility-tree snapshot of the working tab, with stable @ref IDs on interactive elements (buttons, links, inputs, etc.). This is the tool for finding things to ACT on: the @ref IDs pass directly to click, fill, mouse_click, and screenshot. It sees only what the page has currently rendered, which is most of a viewport and little else on a lazily-mounted page — so it is the wrong tool for READING a document, article or feed. Use read_page for that. Prefer this over screenshot when you need structure rather than appearance. On a large page the output is bounded to fit context: some branches appear as "collapsed" with a @ref. To open one, call snapshot again with that ref. Upload controls are usually hidden behind a styled button and have no accessibility node; a whole-page snapshot appends them as role "file-input" entries (hidden: true, with accept/label) whose @ref passes straight to upload. When the page embeds other documents that are on screen (a document/PDF preview, a sandbox preview, an embedded app), a `frames` list follows the tree, biggest first, with a handle for each: their content is NOT in the tree, read one with read_page(frame:"#f1").',
      parameters: {
        type: `object`,
        properties: {
          ref: {
            type: `string`,
            description: `Optional @ref from a prior snapshot. Returns only that element's subtree — use it to expand a "collapsed" branch or focus on one region.`,
          },
          interactive: {
            type: `boolean`,
            description: `When true, return only interactive elements and the ancestors leading to them — a compact "what can I act on" view. Use it on heavy pages when you want the controls, not the prose.`,
          },
        },
      },
      permissionAction: `read_page`,
      selfBoundedOutput: !0,
    },
    read_page: {
      description:
        'The default way to READ a page: its full text top-to-bottom, in one call. Scrolls through the page internally, waits for lazily-rendered content to mount, deduplicates, restores the original scroll position, and returns the linear text plus completeness metadata. Use this to READ long BOUNDED content (documents, articles, chat logs) — many pages only mount what is near the viewport, so a single snapshot silently misses everything below the fold. Endless feeds (social/news streams that load more on every scroll) have no end to read to: there it collects the initially loaded content and stops — that is the whole answerable page, so do not call it repeatedly to "finish" a feed. Use snapshot when you need structure and @refs to act on. ALWAYS check `complete` in the result: when false, the accompanying note explains what was missed and what to do about it — never present a partial read as the whole page. The text ends with a `Source:` line giving the URL it was read from (the frame\'s own URL for a frame read).',
      parameters: {
        type: `object`,
        properties: {
          start: {
            type: `number`,
            description:
              "Character offset to continue a previous truncated read from — pass the `nextStart` value the previous call returned. Defaults to 0 (read from the top). Offsets are relative to a fresh scan of the page.",
          },
          frame: {
            type: `string`,
            description:
              'Read an embedded document instead of the page itself — pass a frame handle from the snapshot\'s `frames` list (e.g. "#f1"), or any part of its URL. Use it when the content lives in a frame: a document/PDF preview, a sandbox preview pane, an embedded app. A PDF viewer is read through its own document, so every page comes back without scrolling or bringing the tab forward.',
          },
        },
      },
      permissionAction: `read_page`,
      selfBoundedOutput: !0,
    },
    find: {
      description: `Search the current page for elements or text by case-insensitive substring over the accessibility tree. Returns up to 20 matches, each with role/name, an @ref (passes directly to click, fill, mouse_click, screenshot, snapshot), the nearest interactive ancestor's @ref, and an ancestor path for context. The cheapest way to locate one element or verify a text is present — prefer it over a full snapshot or an evaluate DOM probe for those. 0 matches means the text is not currently rendered. It may be behind a collapsed control or an unmounted section — expand that control and search again, or fall back to snapshot.`,
      parameters: {
        type: `object`,
        properties: {
          query: {
            type: `string`,
            description: `Text to search for, e.g. a button label, heading, or error message.`,
          },
        },
        required: [`query`],
      },
      permissionAction: `read_page`,
    },
    click: {
      description: `Click an element by CSS selector or @ref ID (from a prior snapshot). Uses the DOM-level .click() method, which is fast and reliable for most buttons and links. If the page ignores it (e.g. listens only for real mouse events), fall back to mouse_click.`,
      parameters: {
        type: `object`,
        properties: {
          selector: {
            type: `string`,
            description: `CSS selector (e.g. "button.submit") or @ref ID from snapshot (e.g. "@e3").`,
          },
        },
        required: [`selector`],
      },
      permissionAction: `interact`,
    },
    fill: {
      description: `Set the value of a text input, textarea, or contentEditable element. Handles native value setters and dispatches input/change events so framework state stays in sync. Use after snapshot to target by @ref, or pass a CSS selector.`,
      parameters: {
        type: `object`,
        properties: {
          selector: {
            type: `string`,
            description: `CSS selector or @ref ID identifying the input element.`,
          },
          value: {
            type: `string`,
            description: `Text to insert. Replaces any existing value.`,
          },
        },
        required: [`selector`, `value`],
      },
      permissionAction: `interact`,
    },
    mouse_click: {
      description: `Click an element by dispatching real CDP mouse events at its center, including a mouseMoved hover beforehand. Use when click failed (e.g. the page only listens for trusted pointer events, or the element relies on :hover state). Requires the element to have a visible layout box. If the tab is backgrounded and occluded so the click never reaches the page, it fails honestly (no phantom success). Do not try to bring the tab to the front — activating a tab steals the user's focus; fall back to click if you have not tried it, otherwise use await_user_action to have the user do the step.`,
      parameters: {
        type: `object`,
        properties: {
          selector: {
            type: `string`,
            description: `CSS selector or @ref ID identifying the element to click.`,
          },
        },
        required: [`selector`],
      },
      permissionAction: `interact`,
    },
    key_type: {
      description: `Type a literal string into whatever element currently has keyboard focus, using CDP Input.insertText. Use after focusing an input via click. For special keys (Enter, Tab, shortcuts), use send_keys instead.`,
      parameters: {
        type: `object`,
        properties: {
          text: {
            type: `string`,
            description: `The literal text to insert at the current focus point.`,
          },
        },
        required: [`text`],
      },
      permissionAction: `interact`,
    },
    send_keys: {
      description: `Dispatch keyboard events for named keys and shortcuts, e.g. "Enter", "Tab", "Mod+A", "Shift+Tab", or space-separated sequences like "Enter Escape". Use Mod for the cross-platform primary modifier (Cmd on macOS, Ctrl elsewhere). Note: on macOS, Cmd+A/C/V do not work in NATIVE inputs/textareas (OS-level interception) — use evaluate to clear those; code editors that handle shortcuts in JS (Monaco/CodeMirror) do respond to Mod+A.`,
      parameters: {
        type: `object`,
        properties: {
          keys: {
            type: `string`,
            description: `Key or modifier+key combination(s). Space-separate to send multiple sequentially.`,
          },
          repeat: {
            type: `integer`,
            minimum: 1,
            maximum: 100,
            description: `How many times to repeat the entire sequence. Defaults to 1.`,
          },
        },
        required: [`keys`],
      },
      permissionAction: `interact`,
    },
    screenshot: {
      description: `Capture a screenshot of the VISIBLE AREA of the working tab — what the user currently sees on screen — and return it as an image you can SEE. Captures only the current viewport; to inspect a long page visually, alternate screenshot with scroll. Use only when you need the VISUAL appearance: colors, layout, charts, rendered media, or confirming something looks right. To READ a page's text, use read_page; to locate an element to act on, use find or snapshot. All three are cheaper than an image and return text you can work with — reach for a screenshot only when the ANSWER is visual.`,
      parameters: {
        type: `object`,
        properties: {},
      },
      permissionAction: `read_page`,
    },
    scroll: {
      description: `Scroll the working tab to bring a different part of a long page into view. By default scrolls down about one screen; pass direction:"up" to go back, or to:"top"/"bottom" to jump to the start or end (jumping to the bottom triggers lazy-loaded content — but on an endless feed each jump just loads more, so do not loop it hoping to reach the end). Pass selector to center a specific element, or text to scroll until that text is visible — on virtualized pages the text search steps through the page waiting for content to mount, so it finds text a plain DOM search would miss. Returns the scroll position plus atTop/atBottom flags so you know when there is nothing more to reveal. This only changes the view — call screenshot afterwards to actually see the newly revealed area.`,
      parameters: {
        type: `object`,
        properties: {
          direction: {
            type: `string`,
            enum: [`down`, `up`],
            description: `Scroll one screen down (default) or up.`,
          },
          to: {
            type: `string`,
            enum: [`top`, `bottom`],
            description: `Jump straight to the top or bottom of the page. Overrides direction.`,
          },
          selector: {
            type: `string`,
            description: `CSS selector or @ref ID: scroll that element to the center of the view. Overrides direction/to.`,
          },
          text: {
            type: `string`,
            description: `Scroll until this text (case-insensitive) is visible, centered. Searches mounted content first, then steps through the page so virtualized content gets a chance to mount. Overridden by selector.`,
          },
        },
      },
      permissionAction: `read_page`,
    },
    wait: {
      description: `Wait for the page to reach a state instead of polling with screenshots or evaluate: text appears (text), text disappears (text_gone — ideal for loading spinners), an element becomes visible (selector), or an embedded document shows up and can be read (frame). Resolves the moment the condition holds; on timeout it returns { timedOut: true } rather than failing, so check the result. Use after an action that triggers async work (search, submit, lazy load) before reading the page.`,
      parameters: {
        type: `object`,
        properties: {
          text: {
            type: `string`,
            description: `Resolve when this text appears anywhere on the page (case-insensitive).`,
          },
          text_gone: {
            type: `string`,
            description: `Resolve when this text is no longer on the page — e.g. a "loading" label disappearing.`,
          },
          selector: {
            type: `string`,
            description: `Resolve when this CSS selector matches a visibly rendered element.`,
          },
          frame: {
            type: `string`,
            description: `Resolve when an embedded document is on screen and ready to read: "any" for one that fills a large part of the screen (the page's content arriving in a frame, not a small widget), or part of its URL for a particular one. Use it after opening a page whose content is a preview/embed (a document or PDF preview, an embedded app) — the frame can appear many seconds after the page itself loads, and this waits instead of re-snapshotting. The result carries the frame handle for read_page.`,
          },
          timeout_ms: {
            type: `number`,
            description: `Give up after this many milliseconds (default 10000, max 60000).`,
          },
        },
      },
      permissionAction: `read_page`,
    },
    dialog: {
      description: `Handle a JavaScript dialog (alert / confirm / prompt / beforeunload) that is blocking the page. While one is open, every other page tool fails fast and points here. action:"accept" presses OK (pass text to fill a prompt), action:"dismiss" presses Cancel, action:"status" just reports whether one is open and its message.`,
      parameters: {
        type: `object`,
        properties: {
          action: {
            type: `string`,
            enum: [`status`, `accept`, `dismiss`],
            description: `What to do with the dialog.`,
          },
          text: {
            type: `string`,
            description: `For action:"accept" on a prompt dialog: the text to enter before accepting.`,
          },
        },
        required: [`action`],
      },
      permissionAction: `interact`,
    },
    select_option: {
      description: `Choose option(s) in a native <select> dropdown by option value or visible label — click cannot open a native dropdown (Chrome renders its popup outside the page). Fires input/change so framework state stays in sync. Call with no values to list the available options first. For custom (non-<select>) dropdown widgets, use click on the widget and then on the option instead.`,
      parameters: {
        type: `object`,
        properties: {
          selector: {
            type: `string`,
            description: `CSS selector or @ref ID identifying the <select> element.`,
          },
          values: {
            type: `array`,
            items: {
              type: `string`,
            },
            description: `Option(s) to select, matched against option value first, then visible label (case-insensitive). Multiple values only for multi-selects. Omit to list the available options.`,
          },
        },
        required: [`selector`],
      },
      permissionAction: `interact`,
    },
    hover: {
      description: `Move the mouse over an element (real CDP mouse move, no click) to reveal hover-only UI: dropdown menus, tooltips, row action buttons. The hover state holds until the next mouse action. Follow with snapshot (or pass snapshot:true) to see what appeared.`,
      parameters: {
        type: `object`,
        properties: {
          selector: {
            type: `string`,
            description: `CSS selector or @ref ID identifying the element to hover over.`,
          },
        },
        required: [`selector`],
      },
      permissionAction: `interact`,
    },
    drag: {
      description: `Drag one element onto another: reordering lists, moving cards between columns, sliders, HTML5 drop zones. Automatically picks the right mechanism — HTML5 drag events for draggable elements, a press-move-release pointer/mouse sequence for pointer-driven widgets. Both elements must be identifiable up front (snapshot/find first). Check the result: HTML5 drops report confirmed success (or fail if the target rejected them); pointer-driven targets return verified:false because there is no signal they reordered — confirm the outcome with snapshot, and if nothing changed the widget likely needs trusted input or a user hand-off.`,
      parameters: {
        type: `object`,
        properties: {
          from: {
            type: `string`,
            description: `CSS selector or @ref ID of the element to drag.`,
          },
          to: {
            type: `string`,
            description: `CSS selector or @ref ID of the drop target.`,
          },
        },
        required: [`from`, `to`],
      },
      permissionAction: `interact`,
    },
    save_as_pdf: {
      description: `Render the working tab to a PDF and save it to Downloads. Use when the user wants an archival copy of an article or report.`,
      parameters: {
        type: `object`,
        properties: {
          paper_format: {
            type: `string`,
            enum: [`letter`, `legal`, `a4`, `a3`, `tabloid`],
            description: `Paper size. Defaults to "letter".`,
          },
          landscape: {
            type: `boolean`,
            description: `When true, render in landscape orientation. Defaults to false.`,
          },
          scale: {
            type: `number`,
            minimum: 0.1,
            maximum: 2,
            description: `Render scale factor in [0.1, 2.0]. Defaults to 1.0.`,
          },
          print_background: {
            type: `boolean`,
            description: `When false, omit CSS backgrounds and images. Defaults to true.`,
          },
          file_name: {
            type: `string`,
            description: `Suggested file name (without extension) for the saved PDF.`,
          },
        },
      },
      permissionAction: `read_page`,
    },
    upload: {
      description:
        'Put files into a file input (<input type="file">) on the working tab. Source them from `attachments` — attachment_ids of files the user attached in this conversation, labelled in the <context> block of their message — or from `files`, absolute local paths the user typed. Give one or the other; ids and paths cannot be invented. Target the input by the @ref of a "file-input" (or button) entry from snapshot, or a CSS selector; a label or container holding the input also works. Omit `selector` when the page has a single file input; with several, the call does nothing and returns them with selectors to choose from.',
      parameters: {
        type: `object`,
        properties: {
          selector: {
            type: `string`,
            description: `Optional. @ref from snapshot or CSS selector of the <input type="file">, or of a label/container that holds one. Omit to target the page's only file input.`,
          },
          attachments: {
            type: `array`,
            items: {
              type: `string`,
            },
            minItems: 1,
            description: `attachment_ids from the <context> block, in the order to attach.`,
          },
          files: {
            type: `array`,
            items: {
              type: `string`,
            },
            minItems: 1,
            description: "Absolute local file paths the user provided. Requires `selector`.",
          },
        },
      },
      permissionAction: `interact`,
    },
    close_tab: {
      description: `Close the working tab. Idempotent — succeeds even if the tab is already gone. Use to tidy up tabs the agent opened once it's done with them.`,
      parameters: {
        type: `object`,
        properties: {},
      },
      permissionAction: `manage_tabs`,
      attachesBeforeRun: !1,
    },
    close_session: {
      description: `Close this task's entire tab group — every tab the agent opened in this conversation, in one call. Use when the user asks to close the task / session / tab group. Scoped to this conversation's own tabs only; it cannot touch the user's other tabs.`,
      parameters: {
        type: `object`,
        properties: {
          dry_run: {
            type: `boolean`,
            description: `If true, return the tab ids that would be closed and do not close them.`,
          },
        },
      },
      permissionAction: `manage_tabs`,
      attachesBeforeRun: !1,
    },
    list_tabs: {
      description: `List the tabs currently bound to this conversation's tab group, with their URLs, titles, and active state. Use to recall what pages the agent has open before deciding whether to navigate or find_tab.`,
      parameters: {
        type: `object`,
        properties: {},
      },
      permissionAction: `read_page`,
      attachesBeforeRun: !1,
    },
    agent: {
      description: cP,
      parameters: {
        type: `object`,
        properties: {
          prompt: {
            type: `string`,
            description: `Full task brief for the subagent. It starts with zero context — state the goal, list what you already know, and hand over any specific URLs or selectors. See the tool description for prompt-writing guidance.`,
          },
          description: {
            type: `string`,
            description: `Short label (3-7 words) for UI display, e.g. "Search Xiaohongshu for X".`,
          },
        },
        required: [`prompt`, `description`],
      },
      permissionAction: `navigate`,
      attachesBeforeRun: !1,
    },
    skill: {
      description: lP,
      parameters: {
        type: `object`,
        properties: {
          skill: {
            type: `string`,
            description: `The exact name of the skill to load, spelled as it appears in the current skill listing.`,
          },
          args: {
            type: `string`,
            description:
              'Optional argument string for the skill, written like a command line (e.g. `123`, `"new york"`). It is expanded into the skill\'s placeholders ($NAME, $1, $ARGUMENTS); if the skill body has no placeholders, the whole string is appended as a trailing ARGUMENTS: line. Omit it when there is nothing to pass.',
          },
        },
        required: [`skill`],
      },
      permissionAction: `read_page`,
      attachesBeforeRun: !1,
    },
    save_skill: {
      description: uP,
      parameters: {
        type: `object`,
        properties: {
          name: {
            type: `string`,
            description: `Short, unique display name for the skill, also its invocation key (e.g. "小红书搜索"). Re-using an existing name overwrites that skill.`,
          },
          description: {
            type: `string`,
            description: `One-line "what it does", shown in the skill listing.`,
          },
          when_to_use: {
            type: `string`,
            description: `Optional hint describing when a future agent should reach for this skill (trigger phrases, the kind of request it serves).`,
          },
          body: {
            type: `string`,
            description: `The self-contained skill body: instructions plus the verified fetch/DOM recipe to run, with changing values marked as $ARGUMENTS / $1 placeholders. No screenshots or base64.`,
          },
          recipe: {
            type: `object`,
            description: `Optional structured, directly executable form of the same recipe (see tool description). Pass it whenever the recipe fits one parameterized script.`,
            properties: {
              entry_url: {
                type: `string`,
                description: `Absolute http(s) URL of the page the tab must be on before the script runs (the script still needs a real page context, e.g. to reuse the site session).`,
              },
              script: {
                type: `string`,
                description:
                  "Async function body receiving `args` (object keyed by the declared params, all string values) and returning a compact JSON-serializable result. Self-contained: embeds selectors / field map / endpoints.",
              },
              params: {
                type: `array`,
                description: `Declared inputs of the script.`,
                items: {
                  type: `object`,
                  properties: {
                    name: {
                      type: `string`,
                      description: "Parameter key in `args`.",
                    },
                    description: {
                      type: `string`,
                      description: `What the value means and its expected shape, so future calls can map requests into it.`,
                    },
                    required: {
                      type: `boolean`,
                      description: `Defaults to false.`,
                    },
                  },
                  required: [`name`, `description`],
                },
              },
            },
            required: [`entry_url`, `script`, `params`],
          },
        },
        required: [`name`, `description`, `body`],
      },
      permissionAction: `read_page`,
      attachesBeforeRun: !1,
    },
    delete_skill: {
      description: `Delete a saved skill by name (e.g. to remove one that turned out unreliable). Only saved skills can be deleted — built-in skills cannot. Confirm with the user before deleting a skill they did not just ask you to remove.`,
      parameters: {
        type: `object`,
        properties: {
          name: {
            type: `string`,
            description: `The exact name of the saved skill to delete, as it appears in the listing.`,
          },
        },
        required: [`name`],
      },
      permissionAction: `read_page`,
      attachesBeforeRun: !1,
    },
    run_saved_skill: {
      description: dP,
      parameters: {
        type: `object`,
        properties: {
          name: {
            type: `string`,
            description: `The exact name of the saved skill to run, as it appears in the listing.`,
          },
          args: {
            type: `object`,
            description: `Argument values keyed by the skill's declared params. Values reach the script as strings — non-string values are JSON-encoded into a string first.`,
            additionalProperties: !0,
          },
        },
        required: [`name`, `args`],
      },
      permissionAction: `execute_js`,
      attachesBeforeRun: !1,
    },
    await_user_action: {
      description: fP,
      parameters: {
        type: `object`,
        properties: {
          reason: {
            type: `string`,
            description: `A short, user-facing sentence naming the manual step and why it is needed, e.g. "请登录小红书后点击继续" or "请完成页面上的人机验证". The user reads this on the handoff card.`,
          },
        },
        required: [`reason`],
      },
      permissionAction: `read_page`,
      attachesBeforeRun: !1,
    },
    download: {
      description: `Fetch a URL from the extension itself, including cross-origin and pre-signed URLs that a page fetch cannot read. Returns text for textual bodies and base64 otherwise. Large bodies are capped.`,
      parameters: {
        type: `object`,
        properties: {
          url: {
            type: `string`,
            description: `Absolute http(s) URL to fetch.`,
          },
          max_bytes: {
            type: `number`,
            description: `Maximum bytes to return. Defaults to 2000000 and cannot exceed 8000000.`,
          },
        },
        required: [`url`],
      },
      permissionAction: `read_page`,
      attachesBeforeRun: !1,
    },
    read_file: {
      description: `Read a local file path and return its text, capped by max_chars. Read a local file by attaching its absolute path in a temporary tab, the same way upload does, and return its text capped by max_chars.`,
      parameters: {
        type: `object`,
        properties: {
          path: {
            type: `string`,
            description: `Absolute path, or a file: URL.`,
          },
          max_chars: {
            type: `number`,
            description: `Maximum characters to return (text only). Defaults to 200000.`,
          },
          encoding: {
            type: `string`,
            enum: [`text`, `base64`],
            description: `Output format. "text" (default) returns decoded text; "base64" returns the raw bytes base64-encoded (like download) — use for binary files such as images or archives.`,
          },
        },
        required: [`path`],
      },
      permissionAction: `read_page`,
      attachesBeforeRun: !1,
    },
    expand_disclosures: {
      description: `Open closed details elements and click up to 30 collapsed disclosure buttons outside navigation. Returns how many were opened and how many buttons remain, so a capped run is not reported as complete. Pass frame (a handle from snapshot) to expand inside that frame; otherwise only the top document is expanded. read_page expands before scanning, including when its own frame is set.`,
      parameters: {
        type: `object`,
        properties: {
          frame: {
            type: `string`,
            description: `Optional frame handle from snapshot, such as "#f1". Omit to expand the top document only.`,
          },
        },
      },
      permissionAction: `interact`,
      attachesBeforeRun: !0,
    },
  };
for (let e of [
  `navigate`,
  `click`,
  `fill`,
  `mouse_click`,
  `key_type`,
  `send_keys`,
  `evaluate`,
  `snapshot`,
  `find`,
  `screenshot`,
  `scroll`,
  `save_as_pdf`,
  `upload`,
  `network`,
  `wait`,
  `dialog`,
  `select_option`,
  `hover`,
  `drag`,
  `read_page`,
  `close_tab`,
  `expand_disclosures`,
  ...kiAdditionalTabTools,
]) {
  let t = pP[e]?.parameters;
  t?.properties &&
    (t.properties.tab = {
      type: `number`,
      description: `Optional. A tabId from a prior navigate/find_tab/list_tabs result, to act on that specific open tab instead of the current working tab. Omit to use the working tab.`,
    });
}
for (let e of [
  `click`,
  `fill`,
  `mouse_click`,
  `key_type`,
  `send_keys`,
  `scroll`,
  `wait`,
  `select_option`,
  `hover`,
  `drag`,
]) {
  let t = pP[e]?.parameters;
  t?.properties &&
    (t.properties.snapshot = {
      type: `boolean`,
      description: `Optional. When true, wait briefly for the page to react, then append a fresh accessibility snapshot (page_snapshot) to the result — saves a separate snapshot call after the action. The new @refs replace all earlier ones. Defaults to false.`,
    });
}
(It(), h());
