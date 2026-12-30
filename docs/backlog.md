# Backlog — honest open items

Ordered by expected value, not by age.

1. **Fast mode, steps 3-4** (plan agreed 2026-10-26; step 1, the highlight and
   ref guard, and step 2, `browse(goal)`, are done): step 3 ranks and flags
   tool results with TypeSafe (`graph_digest` frontier, batch probe triage,
   scanner candidates) and never drops them; step 4 is an optional fast model
   for subagents through the existing OpenRouter connection, shipped only
   after an A/B.
2. **browse(goal) limits**: `<select multiple>` options are offered as click
   targets, so they do not get selected; iframe and shadow-DOM content is not
   read. Adoption, measured 2026-10-26 with the [Fast browse] prompt line and
   the snapshot hint: mimo-v2.6-pro chose `browse` in 9 of 14 tasks (median
   10.1 s vs 24.9 s with it off); Sonnet 5.5 in only 2 of 14 (it batches
   fills itself; about 9 s either way). Before the prompt line and hint
   existed, the measured models kept driving pages click by click and never
   called `browse`. Decision latency: a TypeSafe key runs Jev, about 200 ms
   per decision; OpenRouter runs Gemini 3.1 Flash Lite, about 0.7 s.
   Re-measured 2026-12-29 on `fcc3e12`, after the browse description lost one
   sentence that the `values` parameter repeats
   (`node tools/picker/tests/browse-ab.cjs --model=xiaomi/mimo-v2.6-pro`, one
   run, both modes, seven fixtures): 7/7 done either way, browse used in 3 of
   the 7 tasks that offered it, median 9.6 s on against 10.8 s off, 74
   chat-model requests. Three more runs the same day, 28 offered tasks in all:
   browse used in 10 of 28 (3, 3, 1 and 3 of 7), every task done either way,
   and ON no longer faster than OFF (medians 8.6 to 13.3 s against 10.4 to
   12.2 s; OFF was 24.9 s in October). The sentence was then restored and
   three more runs on `3b0e4be` showed the same picture with the original
   text: browse used in 7 of 21, 20 of 21 done either way (one `catalog`
   task ran out in each mode), medians 11.2 s on against 11.8 s off. The
   description is not the lever: 17 of 49 offered tasks over the day against
   9 of 14 in October, and OFF now as fast as ON in every run. On these seven
   fixtures Fast browse shows no speed benefit any more; the description is
   back to two sentences.
3. **Failed subagents keep no partial work**: the failure envelope carries
   none of it; only what the subagent wrote with `graph_write` survives.
4. **Untested features** (found 2026-10-29 while sorting unused test scripts):
   MCP OAuth sign-in (`KI_MCP` auth-start/auth-finish) and agent
   pause/resume/steer (`KI_CTL`) have no test. `tools/picker/tests/mcp-oauth.js`
   (a complete local OAuth fixture) and `tools/picker/tests/mock-ctl.js` only
   print what they see; make them assert, then add them to the runner. Smaller
   gaps: desktop notification text, vendor `read_file` base64, the Record
   button's enabled state, the composer + menu, the welcome screen, and
   whether `options.html` and `install-welcome.html` load without errors.
5. **Knowledge graph, smaller open items** (found by the 2026-10-28 review,
   not fixed): when observations are not what makes a graph big, the 2 MiB
   cap still drops all of them and saves above 2 MiB (the result reports the
   count); a failed `kiContextResolve` sends a write to `chat:<owner>`
   instead of the shared `ws:<id>` graph; nodes written without ids are not
   matched by kind and label, so re-run recon duplicates them; digest
   suggestions match triggers as raw substrings ("id" matches "/guide");
   nodes saved before 2026-10-28 with slash or space ids can be read but not
   updated; there is no way to remove one node short of `reset`.
6. **Mimosa scanning**: exclude generated bundles (`background/background.js`,
   `chunks/*`) from line-level diff scans — their line numbers shift every
   rebuild and produce phantom findings. Scan `tools/picker/src/`,
   `security/`, `providers/` instead. Blocked (checked 2026-10-29): Mimosa
   1.0.4 is installed only as a zcode CLI plugin, not in Claude Code, and
   `.mimosa/` has no runs since 2026-10-25. Its README documents no per-repo
   exclude (it skips only files over 2 MB or that look binary; every bundle
   is smaller), and its engine is sealed, so whether one exists is
   unconfirmed.
7. **Load-only test failures** (low value): three tests fail only under
   stalls far beyond realistic load — `tools/picker/tests/context.test.js`
   (20 s), `tools/ptk/authz-transport.test.mjs` (10 s) and the IAST taint-TTL
   test in `tools/security/tests/runtime-iast-propagation.test.mjs` (10 s).
8. **BugHunterz and Shodan integrations**: follow-up work, not started
    (moved here from the README).
9. **omnigraph**: deferred until graph-query volume justifies a real graph
    engine; the embedded graph has not been a bottleneck in any session.
10. **Evidence harnesses overwrite on failure**: the harnesses listed in
    `tools/security/evidence/README.md` rewrite cited, tracked JSON, most of
    them even when they fail; default them to the OS temp directory with an
    opt-in refresh (as `cdp-screenshot.browser.cjs` now does) so they can join
    the runner. `collection-combinations.json` is stale against its generator.
11. **Timing flakes in the browser runner**: `chat-cards.browser.cjs` and
    `writing-retention.browser.cjs` fail inside the full sequential run but
    pass alone. Closed 2026-12-29: `iast.browser.cjs` clicked Back twice, but
    "Scans and settings" has closed in one click since `3a8ea8c`; it clicks
   once and passes. `passage-ui.browser.cjs` used `path` before declaring it
   and never ran; fixed and passing. The DVWA rehearsal passes against
   `tools/security/tests/fixtures/dvwa-compose.yml` on port 4280 after
   `prepare-dvwa.cjs`. One full run the same day passed 48 of 48 with both
   checks in sequence (17 minutes, nothing else running), so the cause is
   still unknown; the runner now prints a failing check's stderr, which the
   next occurrence will carry.

Closed 2026-10-29: the unit suite hung on a machine without Chromium build
1234, which 88 test files hard-coded (a Playwright update had replaced it), and
a failed launch in `providers/authz.test.js` and `providers/security.test.js`
left their fixture server holding the run open. Tests now launch the newest
installed build (`tools/chromium-path.cjs`; `CHROMIUM_PATH` still overrides)
and start fixtures after the launch: 763/763 with no `CHROMIUM_PATH`, and a
missing browser fails in about 1 s instead of hanging. The build the test
Playwright module ships with (1212, Chromium 146) is too old: on it the macro
and port-probe checks fail and the CSP check timed out; 1248 (Chromium 156)
passes them.

Closed 2026-12-29: on this machine the suite ran 856 passed and 38 failed of
896. 35 failures were three files with no Chromium build installed, and 2 were
the parity tests, whose pinned reference (`../insp/pentestkit-10.0.0-release`)
was gone; both are provisioned now (the reference is upstream branch
`10.0.0-release` at commit `f3e5bb9aa0`, see
`tools/security/reference/README.md`) and the full run is 941 passed, 0
failed, 2 skipped (tests that need the managed browser runtime). The last
failure was real: `killTree` stamped the shell's death at the `kill()` call,
while a shell thread inside CreateProcess finishes 1–3 ms later, so the sweep
refused that last child as not created while its parent lived and left it
running — 4 orphans in 200 cancels through the host, 5 in 300 in a replay.
The stamp is now the exit event: 0 in 300. The same day every tool
description went back within two sentences (standing prompt 12,995 to 12,486
characters), and AGENTS.md gained a map of the tree and a vocabulary that
`tools/picker/tests/naming.test.js` enforces.
Same day: `local_read_file` says 512 KiB per call like the host,
`save_as_pdf` says it saves to Downloads, and the browser runner points at
this backlog instead of a deleted `HANDOFF.md`.
Same day, unused test scripts: 13 picker scripts that only printed what they
saw, or that maintained checks supersede, and the companion archive under
`tools/security/reference` (it targeted code that no longer exists) were
deleted; git keeps them at a81b057. Seven harnesses that passed alone joined
the browser runner (authz isolated transport, DAST start contract, CDP
screenshots, upload and `save_file`, CVE wire parity, DAST link discovery,
candidate investigation), as did the two managed-browser host tests, which
run only when a local runtime is installed. The other host
`security-*.test.cjs` files joined the unit command: setup no longer runs
`npm ci` against the registry, raw evidence goes to a temp directory instead
of `%LOCALAPPDATA%`, and the upgrade test skips without a runtime (792
tests: 790 pass, the two managed-browser ones skip). `native-test.js` now
requires the MCP session ID, which only `mcp-test.js` checked. 25 of the 26
runner checks pass on Chromium 156; the DVWA rehearsal needs its container
and was not run.

Closed 2026-12-29: subagents of one turn ran one after another. The
scheduler orders a turn's tool calls by the accesses their execution
declares, and the agent tool declared none, which is exclusive; on BugStore
four recon subagents took 32.5 minutes where the longest took about 10. The
agent tool now declares a shared read, so its calls overlap each other and
still wait for every other call in the turn. Because two subagents can now
act on one tab, calls on a tab take turns in `kiPolicyWrap`: the steps of
one tool never interleave with another's on the same page, while calls on
different tabs, or with no tab, overlap. A subagent without a tab of its
own gets one on its first navigate, so sharing a tab takes an explicit
`tab`. The audit of other shared state found every store already serialized
(graph, outputs and jobs, policy, CSP, DAST and authz batches) or held in
one in-memory object, with one exception: capture is recorded per chat and
subagents share their chat's record, so a second start on the tab by
another conversation wiped the first capture's requests. It is refused
now, with what to do instead (`dast.test.js`).
Verified with `tools/picker/tests/parallel-subagents.browser.cjs`
(production build, scripted provider): three 2 s subagents start 8 ms
apart and the turn takes 2.4 s, against 6.4 s without the access; two
subagents clicking the top and the bottom of a long page land 8 of 8
clicks, against 5 of 8 without the queue; evaluations on two tabs overlap;
a browser call in the same turn waits for the subagents. Unit suite 946
passed, 0 failed, 2 skipped, with five new tests; browser runner 49 run, 0
failed with DVWA up.
Same day: `CertXDastInputs`, the only `globalThis` hook spelled with a
capital C, is `certXDastInputs` (24 uses in 13 files), and `naming.test.js`
accepts the `certX` form only.
Same day: the error contract's two missing halves. The bundle has no schema
validation (its validator returns null), so a missing or misnamed argument
surfaced only when an executor happened to check. `kiPolicyWrap` now checks
every call against the tool's schema before any approval prompt: a numeric
string is read as a number, a required free-form object left out is read as
empty (`run_saved_skill` takes `args: {}` for a recipe without parameters), a
tab may be named by one unique piece of its URL or its exact title, and what
cannot be fixed comes back as the expected shape with the model's own call
corrected (one unknown argument beside one missing one, with a value that
fits it, is shown renamed; a tab name that matches nothing returns the open
tabs). Security tools take `runId: "latest"` for the chat's newest run, and a
start refused on a busy engine names this chat's running scans and says to
wait for them, where the engine's own message said only "stop it or wait".
Tests: `policy-arguments.test.js`, `security-references.test.js` and the
`args` scenario of `tools/picker/tests/parallel-subagents.browser.cjs`. Unit
suite 959 passed, 0 failed, 2 skipped; browser runner 49 run, 0 failed.

Closed 2026-12-29: the test scripts assumed one machine. Every browser check
loaded Playwright from a global npm path inside the developer's account, in 93
scripts and six textual forms. They now load it through
`tools/playwright-module.cjs`: `PLAYWRIGHT_MODULE` names a module outright,
otherwise the repository's `node_modules`, then the Windows global npm
install; the browser comes from `tools/chromium-path.cjs` as before. The
same kind of path sat in `tools/security/import.cjs`, `import-report.cjs`
and `gs-login.cjs`; they now resolve the pinned reference beside the
repository and the profile under the home directory, which is where the old
paths pointed. The browser runner prints a failing check's stderr now. After
it: 941 of 943 unit tests pass (the two that need a managed runtime skip),
and the browser runner is 48 run, 0 failed.

Closed 2026-10-28 (a311f71, 46cde53): the unit suite's rare failure (1 of
760) and its hang. `tools/host/jobs.js` reported a job completed before
collecting its declared outputs; `tools/host/tests/host.test.js` hung the
whole run when a test failed mid-command (node:test skips later `t.after`
hooks once one throws, and removing the temp dir threw EPERM because Windows
will not delete a live process's working directory); 10 more races that
failed tests only under CPU load wait on conditions or carry bounded timeouts.
Reproduced with 34 busy loops (suite about 10x slower) or an injected stall;
763/763 twice after. Same day: cancelling a command left the children it
started during taskkill's ~700 ms window running (orphans 3 of 3 times
before, 0 after; the new host test fails 3 of 3 on the old code, with 5-6 of
about 17 children surviving). The cost is a kill of about 1.5-2.5 s.

Closed 2026-10-28: `tools/picker/tests/graph.test.js` (21 tests; Mimosa,
which blocked writing it, does not run in Claude Code). Writing and reviewing
it found graph bugs, now fixed: concurrent writes lost each other's (across
workspaces too; one key holds every workspace's graph); one failed storage
read made the next write erase every graph; node ids that edges could never
use; the 500-node bound counted
updates; reset dropped the nodes sent with it; updates without data wiped
stored data; duplicate edges; eviction dropped the wrong observations;
`graph_find` traversals and id lookups returned up to 50 unrelated nodes plus
10 playbooks, could push the requested node past the limit, and answered
unknown ids with an empty result.

Closed 2026-10-27: clearer 404 message (moved here from
the parallel-subagents handoff, since deleted; plan text kept as written).
Swaps after "Same rule when the provider answers 404" in `apply-picker.js`
plus `kiModelUnavailableText` in `ki-provider-compat.js`; a manual `/compact`
that gets a 404 no longer switches models either. Tested by
`tools/picker/tests/model-404.browser.cjs` (turn and compaction). In
`d6a64b9` the vendor's 404 model recovery is off; in `apply-picker.js`,
search for "Same rule when the provider answers 404". That recovery cleared
the saved default model and re-sent the conversation to another model on any
connection. The provider's raw 404 now reaches the user as
`APIModelUnavailableError`. It is accurate, but it doesn't say what to do.
Wanted: "Model X isn't available (provider said: …). Pick another model in
the model menu." Per the AGENTS.md error contract, it is a user action.
Where: the 404 becomes that error in the llm factory's generate wrapper
(search `new rE(e.message,e.requestId)`); the wrapper also builds the llm
with the model name. Check variable shadowing in the minified code before
using it. Test: the mock provider answers 404 on chat/completions. The panel
message names the model and the model menu, no other model is called, and
`sidepanel_last_model_v2` is unchanged.

Closed 2026-10-24: provider-refusal surfacing (named errors, unit-tested);
subagent auto-resume (oP retries once via durable state, proven by
stream-kill injection in the DVWA rehearsal); download failures (diagnosed
working-as-intended — clear HTTP errors on genuinely failing URLs — plus
network errors name the URL); lifecycle flake (deterministic
condition-waits, 4/4 solo + 15/15 full battery); FIXME limits (read cap
raised 128→512 KiB against the 900 KiB frame ceiling; foreground/job/save
caps each carry their stated reason).

Reopened and closed 2026-10-26: the lifecycle flake returned (8/8 failures in
one window). Two root causes, found by reproducing under full CPU load: a live
DAST event overtaking the adoption replay failed it with
`dast_runtime_event_cursor_gap` and lost the interrupted scan's evidence (a
product bug, also seen unloaded), and the test restarted the worker before the
executor had saved a request record. 15/15 after the fixes (10 normal, 5 with
every core saturated). Same day: Page.handleJavaScriptDialog no longer queues
behind a debugger command the dialog itself blocks (it waited out the 300 s
CDP timeout after a click whose handler alerted).
