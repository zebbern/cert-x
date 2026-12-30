var EP = new Set(["snapshot", "screenshot", "network", "list_tabs", "find_tab"]);
var DP = new Set(["await_user_action"]);
function canExportTimeline(e) {
  return e.some((e) => e.kind === "tool" && !EP.has(e.name) && !DP.has(e.name));
}
function recorderAvailability(e, t, n) {
  return e
    ? t && n === 0
      ? {
          disabled: true,
          titleKey: "slash.recordNewNoModel",
        }
      : {
          disabled: false,
          titleKey: null,
        }
    : {
        disabled: true,
        titleKey: "slash.recordNewDisabled",
      };
}
function AP(e, t = currentLanguage()) {
  let n =
    e
      .split(/[\n。!?!?]/)
      .map((e) => e.trim())
      .find(Boolean) ?? "";
  n = n.replace(/^\d{1,2}[.、)）]\s*/, "");
  const r = n.match(/^Open\s+(https?:\/\/\S+?)(?:\s+in a new tab)?$/i);
  if (r)
    try {
      return translateMessage(t, "rec.openHost", {
        host: new URL(r[1]).hostname.replace(/^www\./, ""),
      });
    } catch {}
  return n.length > 80 ? `${n.slice(0, 80)}…` : n;
}
function skillDescription(e, t = currentLanguage()) {
  return e.description?.trim() || AP(e.prompt, t);
}
var compactPattern = /^\/compact(?:\s+([\s\S]*))?$/i;
function compactInstruction(e) {
  const t = e.trim();
  if (!startsWithSlash(t)) return null;
  const n = compactPattern.exec(normalizeSlash(t));
  return n
    ? {
        instruction: n[1]?.trim() || undefined,
      }
    : null;
}
function parseSkillCommand(e, t) {
  if (!startsWithSlash(e)) return null;
  const n = normalizeSlash(e);
  let r = null;
  for (let e of t) {
    const t = `/${e}`;
    if (t.length <= 1 || n.length < t.length || n.slice(0, t.length).toLowerCase() !== t.toLowerCase())
      continue;
    const i = n.slice(t.length);
    if (!(i.length > 0 && !/^\s/.test(i))) {
      if (!r || t.length > r.triggerLen) {
        r = {
          name: e,
          triggerLen: t.length,
        };
      }
    }
  }
  return r
    ? {
        name: r.name,
        args: n.slice(r.triggerLen).trim(),
      }
    : null;
}
function matchSavedSkill(e, t) {
  const n = parseSkillCommand(
    e,
    t.map((e) => e.name)
  );
  if (!n) return null;
  const r = t.find((e) => e.name.toLowerCase() === n.name.toLowerCase());
  return r
    ? {
        skill: r,
        args: n.args,
      }
    : null;
}
var skillCreator = {
  name: "web-skill-creator",
  description:
    "Analyse a website (accessibility tree → network → verified recipe) and turn a repeated task into a reusable, saved skill.",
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
  source: "builtin",
};
var paperSurvey = {
  name: "arxiv-survey",
  description:
    "Survey recent arXiv papers on a topic and synthesize a structured research brief with a comparison table.",
  whenToUse:
    "When the user asks to research or survey a research topic, find related papers, or do a literature review on arXiv.",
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
  source: "builtin",
};
var builtInSkills = [skillCreator, paperSurvey];
function matchBuiltInSkill(e) {
  const t = parseSkillCommand(
    e,
    builtInSkills.map((e) => e.name)
  );
  if (!t) return null;
  const n = builtInSkills.find((e) => e.name.toLowerCase() === t.name.toLowerCase());
  return n
    ? {
        skill: n,
        args: t.args,
      }
    : null;
}
function BP(e) {
  const t = [];
  const n = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let r;
  for (; (r = n.exec(e)) !== null;) t.push(r[1] ?? r[2] ?? r[3] ?? "");
  return t;
}
function VP(e) {
  return e.replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}
function HP(e) {
  return e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function renderSkill(e, t, n = {}) {
  const r = BP(t);
  let i = e;
  for (let e = 0; e < (n.argumentNames?.length ?? 0); e++) {
    const t = n.argumentNames?.[e];
    if (t === undefined) continue;
    const a = HP(t);
    i = i.replaceAll(RegExp(`\\$${a}(?![\\[\\w])`, "g"), VP(r[e] ?? ""));
  }
  i = i
    .replaceAll(/\$ARGUMENTS\[(\d+)\]/g, (e, t) => VP(r[Number.parseInt(t, 10)] ?? ""))
    .replaceAll(/\$(\d+)(?!\w)/g, (e, t) => VP(r[Number.parseInt(t, 10)] ?? ""))
    .replaceAll("$ARGUMENTS", VP(t));
  return i === e && t.length > 0 ? `${i}\n\nARGUMENTS: ${VP(t)}` : i;
}
function WP(e) {
  return e
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}
function skillActivation(e) {
  return [
    `User activated the skill "${WP(e.skillName)}". Follow the loaded skill instructions.`,
    "",
    KP(e, "user-slash"),
  ].join(`
`);
}
function KP(e, t) {
  return [
    `<zebbern-skill-loaded${[
      ["name", e.skillName],
      ["trigger", t],
      ["source", e.skillSource],
      ["args", e.skillArgs || undefined],
    ]
      .filter((e) => e[1] !== undefined)
      .map(([e, t]) => ` ${e}="${WP(t)}"`)
      .join("")}>`,
    e.skillContent,
    "</zebbern-skill-loaded>",
  ].join(`
`);
}
new Intl.Segmenter(undefined, {
  granularity: "grapheme",
});
function skillContent(e) {
  const t = e.recipe
    ? [
        `[Executable recipe] Run this skill with the run_saved_skill tool: name = this skill's name, args = an object with the parameters below (all string values). The tool navigates the working tab to the entry page (${e.recipe.entryUrl}) if needed and runs the verified script once — do NOT re-plan the page steps yourself. Parameters:`,
        ...e.recipe.params.map((e) => `- ${e.name}${e.required ? " (required)" : ""}: ${e.description}`),
        `If the run fails because the site changed, treat the recipe as stale and offer to regenerate it (see the body). The body below documents the recipe and its limits:`,
        "",
      ].join(`
`)
    : "";
  const n = e.notes?.trim();
  const r = `${t}${e.body}`;
  return n ? `${r}\n\n<注意事项>(可能遇到的前置条件 / 副作用,供参考)\n${n}\n</注意事项>` : r;
}
