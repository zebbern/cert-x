# Open engineering work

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
4. **Browser coverage.** Add assertions for desktop notification text and
   file content in the local integration checks.
5. **Knowledge graph, smaller open items** (found by the 2026-10-28 review,
   not fixed): when observations are not what makes a graph big, the 2 MiB
   cap still drops all of them and saves above 2 MiB (the result reports the
   count); a failed `kiContextResolve` sends a write to `chat:<owner>`
   instead of the shared `ws:<id>` graph; nodes written without ids are not
   matched by kind and label, so re-run recon duplicates them; digest
   suggestions match triggers as raw substrings ("id" matches "/guide");
   nodes saved before 2026-10-28 with slash or space ids can be read but not
   updated; there is no way to remove one node short of `reset`.
6. **Load-only test failures** (low value): three tests fail only under
   stalls far beyond realistic load — `tools/picker/tests/context.test.js`
   (20 s), `tools/ptk/authz-transport.test.mjs` (10 s) and the IAST taint-TTL
   test in `tools/security/tests/runtime-iast-propagation.test.mjs` (10 s).
7. **BugHunterz and Shodan integrations**: follow-up work, not started
    (moved here from the README).
8. **omnigraph**: deferred until graph-query volume justifies a real graph
    engine; the embedded graph has not been a bottleneck in any session.
9. **Browser suite timing.** Track any remaining timing failures in
   `chat-cards.browser.cjs` and `writing-retention.browser.cjs` when running
   the full suite. The runner prints stderr for each failed check. Record
   the Chromium version and the step that failed before retrying.
