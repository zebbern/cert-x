var ij = `agent_skills`;
function aj(e) {
  return Array.isArray(e) ? e.slice().sort((e, t) => t.createdAt - e.createdAt) : [];
}
async function readSavedSkills() {
  try {
    return aj((await chrome.storage.local.get(ij))[ij]);
  } catch (e) {
    return (console.warn(`[storage] saved-skills load failed`, e), []);
  }
}
async function sj(e) {
  let t = await readSavedSkills(),
    n = e.name.trim().toLowerCase(),
    r = t.find((e) => e.name.trim().toLowerCase() === n),
    i = {
      id: e.id ?? r?.id ?? crypto.randomUUID(),
      name: e.name.trim(),
      description: e.description.trim(),
      whenToUse: e.whenToUse?.trim() || void 0,
      body: e.body,
      recipe: e.recipe,
      notes: e.notes?.trim() || r?.notes,
      origin: e.origin ?? r?.origin,
      createdAt: e.createdAt ?? r?.createdAt ?? Date.now(),
    },
    a = t.filter((e) => e.name.trim().toLowerCase() !== n);
  a.push(i);
  try {
    await chrome.storage.local.set({
      [ij]: a,
    });
  } catch (e) {
    console.warn(`[storage] saved-skill save failed`, i.name, e);
  }
  return i;
}
async function cj(e) {
  try {
    let t = await readSavedSkills();
    await chrome.storage.local.set({
      [ij]: t.filter((t) => t.id !== e),
    });
  } catch (t) {
    console.warn(`[storage] saved-skill delete failed`, e, t);
  }
}
var lj = [
  {
    name: "security-testing",
    source: "builtin",
    description:
      "Investigate applications with the integrated security engines, verified accounts, evidence, and coordinated subagents.",
    whenToUse: "Bug bounty testing, application security assessment, or reproducing scanner findings.",
    content:
      kiBundledSkillText,
  },
  // Three methodology skills, adapted from Decepticon's (docs/methodology-skills,
  // Apache-2.0, BitterSecurity; v2.2.2 reviewed on 2026-12-31) into cert-x's tools and
  // vocabulary. One skill per moment, so each is invoked when its moment comes:
  // chaining mid-hunt, counterevidence before a package, severity at the report.
  {
    name: `attack-chaining`,
    description: `Chain minor findings into one demonstrated exploit path.`,
    whenToUse: `Mid-hunt, when two findings could combine or graph_digest lists attackPaths.`,
    content: `Minor findings become critical in combination. Chain them instead of listing them.
Findings chain when one's output is what another consumes, when one lowers a barrier another needs, when one's reconnaissance makes another feasible, or when two attack the same trust boundary from different sides.
1. graph_digest lists attackPaths: chains of enables edges, ranked by the severity of the finding each ends at. next is the first link nobody has proven. Prove it with security_replay_request or a browser workflow, write the tested edge with graph_write, then read the digest again.
2. Every link is demonstrated, not assumed: does step N's output really work as step N+1's input? Note any timing, race or user interaction a link needs.
3. A chain's severity is the impact of its final state, never the sum of its links. More links mean higher attack complexity; name the privilege the chain starts from.
4. Untested links, summed severities and chains past five steps are anti-patterns: a long chain is rarely a realistic attacker.
Report a proven chain as one finding whose invariant names the whole path; its effect is the final state.`,
    source: `builtin`,
  },
  {
    name: `counterevidence`,
    description: `The strongest case against a finding, and its confidence.`,
    whenToUse: `Before security_evidence_package or a report.`,
    content: `The strongest case against a finding belongs in the report beside it: that is what makes the finding credible.
security_evidence_package refuses a finding without counterevidence. Ask:
- Root cause: might this be a feature? Is there a control you did not test, or validation at another layer?
- Impact: what is the real blast radius? Does it need unlikely preconditions? Is this data sensitive here?
- Exploitability: does the proof work in this environment? Would a bot defense stop it (a replay verdict of challenge says one answered)? What must the attacker already have?
"None" is not counterevidence. A good one: the injection works only on the search parameter and the database user is SELECT-only; UNION extraction of the password hashes was confirmed, and they are unsalted MD5.
Confidence is high when the proof was reproduced here, the effect demonstrated and no mitigation found; medium when the proof works but the impact is theoretical, or a control exists and was bypassed; low when the behavior was seen but exploitation is unconfirmed. Say what would change the severity.`,
    source: `builtin`,
  },
  {
    name: `severity-calibration`,
    description: `Rate a finding or a chain against severity anchors.`,
    whenToUse: `When choosing a severity for a finding or a report.`,
    content: `A severity is useful only if it is consistent across findings and honest about what was demonstrated. Calibrate against anchors, from critical down:
- Critical: unauthenticated remote code execution; a full database dump without authentication; an authentication bypass that grants admin.
- High: code execution from a low-privilege account; stored XSS in an admin panel with the session hijack demonstrated; IDOR exposing bulk personal data with enumerable ids; SQL injection with confirmed extraction under limited database permissions.
- Medium: reflected XSS that needs user interaction; CSRF on a non-critical state change; disclosure of internal paths, versions or harmless configuration; no rate limit away from authentication.
- Low: missing headers with no demonstrated path; verbose errors without sensitive data; self-XSS.
Common errors: RCE scored without a proof (over: drop the score or the confidence until it is proven); a chain's impact ignored (under: score the chain and document each link); a WAF assumed to block (test it and record the bypass or the block); every XSS rated high (over: stored, reflected and self differ, and so does the account that runs it); an information disclosure rated critical (over: only when it directly enables a critical attack).
When a score and the anchors disagree, trust the anchors and say why.`,
    source: `builtin`,
  },
  {
    name: `web-skill-creator`,
    description: `Analyse a website (accessibility tree → network → verified recipe) and turn a repeated task into a reusable, saved skill.`,
    whenToUse: `When the user wants to automate or repeat a task on a specific site, "build a tool/skill for site X", or asks you to figure out how a page works so it can be reused.`,
    content: `You are turning a repeated task on a specific website into a reusable, saved skill. Do NOT rush to click around: analyse first, verify a concrete recipe, then offer to save it. Work like a developer reverse-engineering how a page really works. The success metric is the SECOND run: capture everything a repeat run needs, so nobody ever re-analyses this site for this task.

## 1. Scope the capability
Confirm with the user (in their language): which site, and the 1-3 concrete things they want to be able to do (e.g. "convert a URL to text", "search listings", "fill this form from a résumé"). Keep it small — one verified capability is worth more than a broad guess.

## 2. Understand the page structure (accessibility tree first)
- navigate to the target page.
- snapshot it and read the accessibility tree. Prefer this structured view over screenshots: it names the real interactive elements and their @refs.
- If the data the user wants is ALREADY present in the tree / DOM (visible text, a value on the page), you may not need any network work — jump to step 4 and build a DOM recipe.

## 3. Find the real data path (only if the DOM is not enough)
When content loads via JavaScript and is not in the initial DOM:
- Start a network capture (network tool, cmd:start).
- Trigger the action once (fill the input and click the button, submit the form, scroll to load more).
- Stop the capture (cmd:stop) and list requests. Ignore static assets (.js/.css/images/fonts) and telemetry; look for the XHR/GraphQL/REST call that carries the meaningful response.
- Inspect that request's detail: full URL, method, request headers that matter (Authorization, Cookie, x-csrf-token, etc.), request body, and the response shape (field names, pagination cursor).

## 4. FORM-FILLING tasks: probe the form EXHAUSTIVELY, in one pass
A repeat run must never re-explore the form. With one (or few) evaluate passes, extract and record:
- Every section/block heading on the form, in order — a later run must know which categories exist and which do NOT (e.g. "this form has no project-experience block"), so data that has no home becomes a mapping decision NOW, not a surprise later.
- For EVERY field: a stable selector, widget type (text / textarea / select / radio / checkbox / custom dropdown / date / upload), maxlength, required, option lists, and the commit gesture the widget needs (Enter to apply, blur, pick from a dropdown). If a widget's commit gesture is unclear, toggle it once and re-read its state to learn the gesture NOW — that fact goes into the recipe.
This probe is cheap, and it turns later edge cases ("where does X go?", "how long can Y be?") into lookups instead of fresh exploration.

## 5. VERIFY a concrete recipe (the non-negotiable gate)
Do not trust an approach until a real call returns the expected data.
- API recipe: replicate the request with evaluate — a fetch inside the page reuses the site's cookies/auth automatically. Confirm the response actually contains the wanted data.
- DOM recipe: with evaluate, actually read the value / click the element and confirm the effect. For any control you toggle (checkbox, radio, custom dropdown), re-read its state afterwards to confirm the toggle really took — do not assume a click worked.
- Form recipe: run the candidate script end-to-end with sample data — fill every field, then re-read every control and confirm each value took. If submission is part of the task, verify that path too (or stop before the final submit and say so explicitly).
- If the "real" API turns out to be unreachable from the browser (an internal/server-side gateway, CORS-blocked, or requiring headers the page can't supply), say so and fall back to the DOM/UI path. An existing-but-unreachable API is not a usable recipe.
- If the UI has stateful widgets that need an explicit commit (e.g. a value that only applies after pressing Enter), capture that commit gesture in the recipe.

## 6. Compose the skill — body AND executable recipe
Call save_skill with both parts:
- \`body\` — the human/model-readable summary: the goal, auth assumptions (e.g. "requires being logged in"), the response shape, and every known limit you hit (e.g. "remark field capped at 2000 chars", "no project-experience section — put that data in Remark"). No screenshots, no base64.
- \`recipe\` — the structured form, whenever the task fits one parameterized script (an API fetch, or a form fill driven by the step-4 field map):
  - \`entry_url\`: the page the tab must be on. A later conversation may start on a blank / new tab — never assume the page is already open, even when the real work is a fetch() call (the script still runs inside a real page to reuse the site session).
  - \`script\`: an async function body receiving \`args\` (string values keyed by your declared params) and returning a compact JSON-serializable result. Self-contained: embed the endpoint + headers, or the FULL field map (selector / widget / commit gesture / maxlength / options per field). For form fills: ONE script that fills every field from \`args\`, re-reads each control to confirm the value took, and returns a per-field report — never N separate interactions. Keep the result small (a report, not the page).
  - \`params\`: each input with a name, a description precise enough that a future model can map a raw request (e.g. an attached résumé PDF) into the right values, and whether it is required.
- Tasks that do NOT fit one parameterized script (multi-page flows, judgement-heavy steps) stay prose-only: write the verified steps into \`body\` with the changing values marked as $ARGUMENTS (or $1, $2) placeholders, and omit \`recipe\`.

## 7. Offer to persist (do not save silently)
Ask the user whether to save this as a reusable skill, proposing a short name, a one-line description, and a "when to use" hint. Only if they agree, call the save_skill tool. A saved skill appears in the skill listing of every future conversation; one saved WITH a recipe is marked [executable] and runs deterministically via run_saved_skill — no re-analysis, no repeated token cost.

## 8. Iterate — a skill is recorded once, then refined every run
Recording once can never cover every input. The maintenance contract:
- When a skill is USED and the run surfaces a new VERIFIED fact — a limit you hit, a section that turned out not to exist, a mapping decision like "project experience goes into Remark" — offer to write it back: save_skill under the SAME name (it overwrites), folding the fact into the body (and recipe if relevant), so the next run skips the detour. User-authored 备注 are preserved across overwrites.
- When a run FAILS because the site changed (selectors gone, unexpected response), do not patch call-by-call: tell the user the recipe looks stale and offer to regenerate it under the same name.`,
    source: `builtin`,
  },
  {
    name: `arxiv-survey`,
    description: `Survey recent arXiv papers on a topic and synthesize a structured research brief with a comparison table.`,
    whenToUse: `When the user asks to research or survey a research topic, find related papers, or do a literature review on arXiv.`,
    content: `You are running an arXiv literature scan as a FAST showcase: a credible brief from ONE search page. Predefined knowledge about arXiv's markup does the heavy lifting — the search-results page embeds every result's FULL abstract in its DOM (hidden behind a "More" toggle), so one navigation plus one ready-made extraction script gives you everything to READ. No PDFs, no subagents, no user checkpoint; the five source pages are opened for the user only AFTER the brief, as clickable deliverables.

Topic: $ARGUMENTS

IMPORTANT — language: every message you show the user must be in the USER's language (e.g. Chinese if they write Chinese): status updates, the pick list, and the final brief. This body is written in English; your user-facing output must not be.

RED LINES — these override anything else you might plan, at every stage:
- Search page only for READING. The full abstracts are already in its DOM — do NOT read abs pages, do NOT open or download PDFs (no curl, no "PDF first, abs page as fallback" plans). Two exceptions: if the extraction script in stage 2 comes back EMPTY, open ONE abs page to see how the markup changed, say so, and continue with whatever you can read there; and the stage-5 hand-off, which opens the five abs pages for the USER (open only, never read).
- No subagents. Do NOT delegate any stage to a subagent — this whole scan is ~2 tool calls; dispatch overhead is pure loss.
- Stay on human-readable HTML pages. Do NOT navigate to export.arxiv.org or any API endpoint: raw XML/JSON renders as an unreadable wall in the user's browser tab. (arXiv's old /find interface is retired — do not try it.)

## 1. Scope the scan
- If the topic above is empty or vague, ask the user for 1-3 concrete keywords. This is the ONLY question you may ask before finishing.
- The search query MUST be in English — arXiv is an English-language corpus, and non-English keywords return near-zero results and waste the whole scan. If the topic is in Chinese (or any other language), translate it into 1-3 English keywords YOURSELF; never ask the user to translate, and never search with the original non-English text "just to see".
- Use a single search query: the translated topic. Add a second, narrower reformulation only if the first returns too little.

## 2. One search, one script
- Navigate to https://arxiv.org/search/?searchtype=all&query=<url-encoded query>&order=-announced_date_first — newest announcements first.
- Extract every result on the page with ONE evaluate call, using EXACTLY this script — it encodes the known arXiv selectors; do not improvise your own parser:

[...document.querySelectorAll('li.arxiv-result')].map(r => ({
  id: (r.querySelector('p.list-title a')?.getAttribute('href').match(/abs\\/([^v?]+)/)||[])[1],
  title: r.querySelector('p.title')?.textContent.trim().replace(/\\s+/g,' '),
  authors: r.querySelector('p.authors')?.textContent.replace(/^\\s*Authors:/,'').replace(/\\s+/g,' ').trim(),
  date: (r.querySelector('p.is-size-7')?.textContent.match(/Submitted\\s+([^;]+);/)||[])[1]?.trim(),
  abstract: r.querySelector('span.abstract-full')?.textContent.trim().replace(/\\s+/g,' ').replace(/\\s*[△▽]\\s*(Less|More)$/,''),
})).filter(p => p.id && p.abstract)

- It returns a full page of candidates (~50), each with the COMPLETE abstract (span.abstract-full is CSS-hidden but present in the DOM). Keep the top ~10, dedupe by arXiv id.

## 3. Pick 5 yourself — no checkpoint
- From the candidates, pick the 5 that best combine topic relevance and recency. (arXiv has no popularity metric; newest + most relevant is the honest proxy for "hot".)
- Announce the pick to the user as a one-line-each list (id + title + one clause why it looks relevant) and proceed IMMEDIATELY — do not ask for confirmation, do not wait for a reply. User steering mid-run consistently derails the plan; the showcase needs one uninterrupted pass.

## 4. Synthesize the brief
You already hold the full abstracts — there is nothing left to read. Write the brief in the user's language:
- **Research arc**: how these works relate — what problem each tackles, how the ideas build on or contradict each other.
- **Comparison table**: one row per paper; columns for method, data / setup, and key result.
- **Open questions**: 3 directions these papers leave unresolved.
- Every claim cites its source as an arXiv id (e.g. [2401.12345]). No uncited assertions.

## 5. Hand off the sources — open only, never read
- AFTER presenting the brief, emit FIVE navigate calls in a SINGLE turn — one per picked paper, each with newTab: true and URL https://arxiv.org/abs/<id> — so all five pages load in parallel as clickable deliverables in the user's tab group.
- Do NOT read, snapshot, or extract anything from these tabs — you already hold everything from stage 2. Opening them is the deliverable, not a reading stage.

## 6. Quality gates
- If a query returns zero results, retry at least once with a broader reformulation before concluding there is nothing.
- Budget ~7 navigations in total (1-2 search + 5 hand-off tabs). Reading stays on the search page — do not resurrect an abs-page reading stage.
- Never invent papers, ids, or results: if a detail was not in an abstract you actually extracted, it does not go into the brief.`,
    source: `builtin`,
  },
];
function uj(e) {
  let t = [],
    n = /"([^"]*)"|'([^']*)'|(\S+)/g,
    r;
  for (; (r = n.exec(e)) !== null;) t.push(r[1] ?? r[2] ?? r[3] ?? ``);
  return t;
}
function dj(e) {
  return e.replaceAll(`<`, `&lt;`).replaceAll(`>`, `&gt;`);
}
function fj(e) {
  return e.replace(/[.*+?^${}()|[\]\\]/g, `\\$&`);
}
function pj(e, t, n = {}) {
  let r = uj(t),
    i = e;
  for (let e = 0; e < (n.argumentNames?.length ?? 0); e++) {
    let t = n.argumentNames?.[e];
    if (t === void 0) continue;
    let a = fj(t);
    i = i.replaceAll(RegExp(`\\$${a}(?![\\[\\w])`, `g`), dj(r[e] ?? ``));
  }
  return (
    (i = i
      .replaceAll(/\$ARGUMENTS\[(\d+)\]/g, (e, t) => dj(r[Number.parseInt(t, 10)] ?? ``))
      .replaceAll(/\$(\d+)(?!\w)/g, (e, t) => dj(r[Number.parseInt(t, 10)] ?? ``))
      .replaceAll(`$ARGUMENTS`, dj(t))),
    i === e && t.length > 0 ? `${i}\n\nARGUMENTS: ${dj(t)}` : i
  );
}
function mj(e) {
  return e.toLowerCase();
}
var hj = 250,
  gj = class {
    byName = new Map();
    register(e, t = {}) {
      let n = mj(e.name);
      (t.replace === !0 || !this.byName.has(n)) && this.byName.set(n, e);
    }
    getSkill(e) {
      return this.byName.get(mj(e));
    }
    listSkills() {
      return [...this.byName.values()].sort((e, t) => e.name.localeCompare(t.name));
    }
    listInvocableSkills() {
      return this.listSkills().filter((e) => e.disableModelInvocation !== !0);
    }
    renderSkillPrompt(e, t) {
      return pj(e.content, t, {
        argumentNames: e.argumentNames,
      });
    }
    getModelSkillListing() {
      let e = [`DISREGARD any earlier skill listings. Current available skills:`],
        t = vj(this.listInvocableSkills());
      return (
        t.length > 0 && e.push(t),
        e.length === 1
          ? ``
          : e.join(`
`)
      );
    }
  },
  _j = [
    {
      source: `saved`,
      label: `Saved skills`,
    },
    {
      source: `builtin`,
      label: `Built-in`,
    },
  ];
function vj(e) {
  let t = [];
  for (let n of _j) {
    let r = e.filter((e) => e.source === n.source);
    if (r.length !== 0) {
      t.push(`### ${n.label}`);
      for (let e of r) {
        let n = e.executable === !0 ? ` [executable]` : ``;
        (t.push(`- ${e.name}${n}: ${bj(e.description, hj)}`),
          typeof e.whenToUse == `string` &&
            e.whenToUse.length > 0 &&
            t.push(`  When to use: ${e.whenToUse}`));
      }
    }
  }
  return t.join(`
`);
}
var yj = new Intl.Segmenter(void 0, {
  granularity: `grapheme`,
});
function bj(e, t) {
  if (e.length <= t) return e;
  let n = 0,
    r = ``;
  for (let { segment: i } of yj.segment(e)) {
    if (n + i.length > t - 1) break;
    ((r += i), (n += i.length));
  }
  return `${r}…`;
}
function xj(e) {
  let t = e.recipe
      ? [
          `[Executable recipe] Run this skill with the run_saved_skill tool: name = this skill's name, args = an object with the parameters below (all string values). The tool navigates the working tab to the entry page (${e.recipe.entryUrl}) if needed and runs the verified script once — do NOT re-plan the page steps yourself. Parameters:`,
          ...e.recipe.params.map((e) => `- ${e.name}${e.required ? ` (required)` : ``}: ${e.description}`),
          `If the run fails because the site changed, treat the recipe as stale and offer to regenerate it (see the body). The body below documents the recipe and its limits:`,
          ``,
        ].join(`
`)
      : ``,
    n = e.notes?.trim(),
    r = `${t}${e.body}`;
  return n ? `${r}\n\n<注意事项>(可能遇到的前置条件 / 副作用,供参考)\n${n}\n</注意事项>` : r;
}
function Sj(e) {
  return {
    name: e.name,
    description: e.description,
    content: xj(e),
    source: `saved`,
    whenToUse: e.whenToUse,
    savedId: e.id,
    executable: e.recipe != null,
  };
}
function createSkillRegistry(e) {
  let t = new gj();
  for (let n of e) t.register(Sj(n));
  for (let e of lj) t.register(e);
  return t;
}
