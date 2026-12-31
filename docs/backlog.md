# Open engineering work

1. **Failed subagents keep no partial work**: the failure envelope carries
   none of it; only what the subagent wrote with `graph_write` survives.
2. **Browser coverage.** Add assertions for desktop notification text and
   file content in the local integration checks.
3. **Knowledge graph, smaller open items** (found by the 2026-10-28 review,
   not fixed): when observations are not what makes a graph big, the 2 MiB
   cap still drops all of them and saves above 2 MiB (the result reports the
   count); a failed `kiContextResolve` sends a write to `chat:<owner>`
   instead of the shared `ws:<id>` graph; nodes written without ids are not
   matched by kind and label, so re-run recon duplicates them; digest
   suggestions match triggers as raw substrings ("id" matches "/guide");
   nodes saved before 2026-10-28 with slash or space ids can be read but not
   updated; there is no way to remove one node short of `reset`.
4. **Load-only test failures** (low value): three tests fail only under
   stalls far beyond realistic load — `tools/picker/tests/context.test.js`
   (20 s), `tools/ptk/authz-transport.test.mjs` (10 s) and the IAST taint-TTL
   test in `tools/security/tests/runtime-iast-propagation.test.mjs` (10 s).
5. **BugHunterz and Shodan integrations**: follow-up work, not started
    (moved here from the README).
6. **omnigraph**: deferred until graph-query volume justifies a real graph
    engine; the embedded graph has not been a bottleneck in any session.
7. **Browser suite timing.** Track any remaining timing failures in
   `chat-cards.browser.cjs` and `writing-retention.browser.cjs` when running
   the full suite. The runner prints stderr for each failed check. Record
   the Chromium version and the step that failed before retrying.
   `reply-ui.browser.cjs` times out at the wait for highlighted code after
   **Show highlighting** is clicked on the 1,200-row JSON block, but only
   while the machine is busy: 0 of 8 runs failed idle, 10 of 14 under
   contention (Chromium 161.0.8219.4, Playwright 1.59.1, 2026-12-31). In the
   failing runs the page had the highlighted code visible about one second
   after the click and kept painting, while the test's 30-second wait ended
   after 62 to 282 seconds of page time. The test process is being starved,
   not the page. Run browser checks one at a time.
