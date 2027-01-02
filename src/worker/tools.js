function kiChatReaderCatalog(tools, session) {
  return kiPolicyTools(tools, session).map((tool) =>
    Object.hasOwn(pP, tool.name) ? kiChatReaderContract(tool) : tool
  );
}
// A failed tab reference carries the tabs this conversation can still use, the working tab
// first and then the most recently used, so the model picks one instead of spending a turn on list_tabs.
async function kiTabChoices(n, s) {
  const owned = new Set(gP.get(n) ?? []), borrowed = new Set(_P.get(n) ?? []);
  const ids = [...new Set([s.primaryTabId, ...(await groupedTabs(s.sessionName)), ...owned, ...borrowed])].filter((id) => id != null);
  const tabs = [];
  for (const id of ids)
    try {
      const tab = await chrome.tabs.get(id);
      tabs.push({ tabId: tab.id, url: tab.url ?? "", title: tab.title ?? "", used: tab.lastAccessed ?? 0, working: tab.id === s.primaryTabId });
    } catch {}
  return tabs.sort((a, b) => b.working - a.working || b.used - a.used).slice(0, 10).map(({ used, working, ...tab }) => tab);
}
function kiTabFailure(recovery, tabs) {
  return { output: JSON.stringify({ success: false, retryable: false, recovery, ...(tabs.length ? { tabs } : {}) }), isError: true };
}
function kP(e, t, n, kiChatReader, kiView) {
  let r = mP[e];
  if (!r) throw Error(`tool-registry: no daemon tool registered for "${e}"`);
  return {
    name: e,
    description: t.description,
    parameters: t.parameters,
    resolveExecution(i) {
      let a = i ?? {};
      return {
        approvalRule: `allow`,
        async execute(i) {
          let o = Object.prototype.hasOwnProperty.call(a, `tab`);
          if (
            o &&
            ![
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
            ].includes(e)
          )
            return {
              output: `Tool ${e} failed: this tool does not take a tab argument.`,
              isError: !0,
            };
          if (o && kiChatReader) {
            const issue = kiTabIssue(a.tab);
            if (issue)
              return {
                output: "Tool " + e + " failed: " + issue,
                isError: true,
              };
          } else if (
            o &&
            (typeof a.tab != `number` || !Number.isInteger(a.tab) || a.tab < 1 || a.tab > 2147483647)
          )
            return {
              output: `Tool ${e} failed: tab must be an integer between 1 and 2147483647.`,
              isError: !0,
            };
          let s = Tt(n);
          if (!s)
            return {
              output: `Tool ${e} failed: no tab-group binding for conversation ${n}.`,
              isError: !0,
            };
          let c = o ? a.tab : void 0;
          if (c != null) {
            let t = new Set(await groupedTabs(s.sessionName));
            s.primaryTabId != null && t.add(s.primaryTabId);
            for (let e of gP.get(n) ?? []) t.add(e);
            for (let e of _P.get(n) ?? []) t.add(e);
            if (!t.has(c)) return kiTabFailure(`Tool ${e} failed: tab ${c} is not part of this session. Pass one of tabs as tab, or call list_tabs.`, await kiTabChoices(n, s));
          }
          let l = c == null ? await hP(n) : await chrome.tabs.get(c).catch(() => null);
          if (o && l == null)
            return kiTabFailure(`Tool ${e} failed: tab ${c} is no longer available. Pass one of tabs as tab, or call list_tabs.`, await kiTabChoices(n, s));
          let u = l?.id ?? null,
            d = wP(e === `navigate` || e === `find_tab` ? a.url : l?.url),
            f;
          if (e === `upload`) {
            let e = Array.isArray(a.attachments),
              t = Array.isArray(a.files),
              g = a.generated !== void 0;
            if (Number(e) + Number(t) + Number(g) !== 1)
              return {
                output: "upload: choose exactly one source: attachments, files, or generated.",
                isError: !0,
              };
            if (e) {
              let e = await OP(s.sessionName, a.attachments);
              if (`error` in e)
                return {
                  output: e.error,
                  isError: !0,
                };
              f = e.originals;
            }
          }
          let p = await TP(
            {
              domain: d,
              action: t.permissionAction,
              toolCallId: i.toolCallId,
              toolName: e,
              policyLease: i[KI_POLICY_CONTEXT],
              session: n,
              preview:
                f === void 0
                  ? EP(e, a)
                  : {
                      text: `${f.map((e) => e.name).join(`, `)} → ${typeof a.selector == `string` && a.selector ? a.selector : `file input`}`,
                    },
            },
            i.signal
          );
          if (p) return p;
          if (i.signal.aborted)
            return {
              output: `Tool "${e}" was aborted`,
              isError: !0,
            };
          if (t.attachesBeforeRun !== !1) {
            if (u == null) {
              const tabs = await kiTabChoices(n, s);
              return kiTabFailure(tabs.length ? `Tool ${e} failed: no active tab found. Call attach_tab with one of tabs as tabId to make it the working tab.` : `Tool ${e} failed: no active tab found. Call navigate with the target URL to open one.`, tabs);
            }
            if (e !== `navigate` && e !== `find_tab` && HN(l?.url))
              return {
                output: `Tool ${e} can't run on the current tab (${l?.url}): it is a browser page that cannot be inspected. Use the navigate tool to open the target web page first, then retry.`,
                isError: !0,
              };
            try {
              (SP(n, u) || (await ensureTabGroup(u, s.sessionName)), await T(u));
            } catch (t) {
              return {
                output: `Tool ${e} setup failed: ${t instanceof Error ? t.message : String(t)}`,
                isError: !0,
              };
            }
            if (e !== `upload`) await Da(n, u);
          }
          try {
            let o = {
              ...Object.fromEntries(Object.entries(a).filter(([e]) => !e.startsWith(`_`))),
              _session: s.sessionName,
            };
            if (
              ((e === `evaluate` || e === `read_page`) && (o._maxResultChars = iP),
              u != null && (o._tabId = u),
              kiChatReader && e === "read_page" && (o._kiReading = true),
              f !== void 0 && (o._payloads = f),
              e === `navigate` && u == null && (o.newTab = !0),
              e === `list_tabs` || e === `close_session` || e === `find_tab` || e === `close_tab`)
            ) {
              let t = await groupedTabs(s.sessionName);
              if (i.signal.aborted)
                return {
                  output: `Tool "${e}" was aborted`,
                  isError: !0,
                };
              let r = [...(gP.get(n) ?? [])],
                a = [...(_P.get(n) ?? [])];
              ((o._tabIds = [...new Set([...t, ...r, ...a])]), (o._ownedTabIds = [...new Set([...t, ...a])]));
            }
            await kiPolicyRecheck(i[KI_POLICY_CONTEXT]);
            const kiState = kiDialogTabState(kiView, u);
            if (kiRepeatedClick(kiState, e, o)) {
              const pending = openPageDialogs.get(u);
              if (pending && kiChatReader) {
                const event = {tabId: u, dialog: pending, interrupted: false};
                kiRecordInterruption(kiState, e, o, event);
                return kiDialogResult({kiNativeDialog: event});
              }
              return {
                output: JSON.stringify({
                  success: false,
                  retryable: false,
                  recovery:
                    "This click already opened a dialog. Check the result with read_page. Interactive snapshots omit plain text.",
                }),
                isError: true,
              };
            }
            // The workspace map records a tab from the chat's claim on it, made before the
            // agent's script runs: a request the tab sends while that script runs is the agent's.
            if (u != null && (e === `evaluate` || e === `read_page` || e === `navigate`)) await kiMapClaim(n, u);
            const mapStarted = e === `evaluate` && u != null ? Date.now() : 0;
            let c = await kiBrowserAgentResult(
              e,
              o,
              e === "dialog" ? await r.execute(o, kiView) : await r.execute(o),
              n
            );
            if (mapStarted) await kiMapFeed(n, u, { window: [mapStarted, Date.now()] });
            // A page read takes the page's links and forms into the map, then offers what the
            // agent has not reached, once it has requested something.
            if (e === `read_page` && u != null && c && typeof c === `object` && !c.isError) {
              await kiMapFeed(n, u, { inventory: true });
              const hint = await kiMapHintFor(n);
              if (hint) c.detailHint = hint;
            }
            // A navigation is the agent requesting that address.
            if (e === `navigate` && typeof c?.tabId === `number` && typeof a.url === `string`)
              await kiMapFeed(n, c.tabId, { agent: [{ method: `GET`, url: a.url }] });
            if (e === `navigate` || e === `find_tab` || e === `attach_tab`) {
              let e = c?.tabId;
              typeof e == `number` &&
                (Et(n, e), c?.borrowed === !0 ? yP(n, e) : SP(n, e) && bP(n, e), await Da(n, e));
            }
            if (u != null && t.attachesBeforeRun !== !1 && !CP.has(e) && SP(n, u)) {
              bP(n, u);
              try {
                let e = await chrome.tabs.get(u);
                (await chrome.windows.get(e.windowId)).type === `normal` &&
                  (await ensureTabGroup(u, s.sessionName)) != null &&
                  _P.get(n)?.delete(u);
              } catch {}
            }
            return (
              e === `close_session`
                ? (gP.delete(n), _P.delete(n), Dt(n))
                : e === `close_tab` && u != null && (xP(n, u), s.primaryTabId === u && Dt(n)),
              kiDialogPageResult(kiState, e, o, c),
              await DP(
                kiState && e === "dialog"
                  ? kiDialogOutcome(
                      kiChatReader ? await kiChatDialogFeedback(c, u, a.action, i.signal, kiState) : c,
                      a
                    )
                  : c,
                {
                  selfBounded: t.selfBoundedOutput,
                }
              )
            );
          } catch (t) {
            if (t?.recovery) return kiReadFailure(t.message, t.recovery);
            if (t?.kiNativeDialog) {
              kiRecordInterruption(kiDialogTabState(kiView, t.kiNativeDialog.tabId), e, a, t.kiNativeDialog);
              if (kiChatReader) return kiDialogResult(t);
            }
            return {
              output: `${e} failed: ${t instanceof Error ? t.message : String(t)}`,
              isError: !0,
            };
          }
        },
      };
    },
  };
}
function AP(e, t, n) {
  let r = pP.agent;
  return {
    name: `agent`,
    description: r.description,
    parameters: r.parameters,
    resolveExecution(r) {
      let i = r ?? {};
      return {
        accesses: [
          {
            kind: `subagent`,
            operation: `read`,
            path: `subagent`,
          },
        ],
        approvalRule: `allow`,
        async execute(r) {
          if (typeof i.prompt != `string` || !i.prompt.trim())
            return {
              output: `agent failed: prompt is required.`,
              isError: !0,
            };
          if (typeof i.description != `string` || !i.description.trim())
            return {
              output: `agent failed: description is required.`,
              isError: !0,
            };
          let work;
          try {
            const ran = await oP({
              prompt: i.prompt,
              description: i.description,
              parentSignal: r.signal,
              parentConversationId: e,
              llm: t,
              parentToolCallId: r.toolCallId,
              onWork: (messages) => {
                work = messages;
              },
              ...(n === void 0
                ? {}
                : {
                    onChildEvent: n,
                  }),
            });
            // A subagent that could not get its own model ran on the chat's.
            return { output: ran.text, ...(ran.detailHint ? { detailHint: ran.detailHint } : {}) };
          } catch (e) {
            if (r.signal.aborted) throw e;
            return {
              output: kiSubagentFailure(e, classifyFailure(e).cls, work),
              isError: !0,
            };
          }
        },
      };
    },
  };
}
var jP = 1e4;
function MP(e, t, n, r) {
  return new Promise((i) => {
    let a = !1,
      o,
      s = () => {
        (chrome.tabs.onUpdated.removeListener(l),
          chrome.tabs.onRemoved.removeListener(u),
          n.removeEventListener(`abort`, d),
          o != null && clearTimeout(o));
      },
      c = (e) => {
        a || ((a = !0), s(), i(e));
      },
      l = (n, r, i) => {
        n === e && r.status === `complete` && i.url && i.url !== t && c(`navigated`);
      },
      u = (t) => {
        t === e && c(`navigated`);
      },
      d = () => c(`aborted`);
    if (n.aborted) return c(`aborted`);
    if (r != null) {
      let e = r - Date.now();
      if (e <= 0) return c(`timeout`);
      o = setTimeout(() => c(`timeout`), e);
    }
    (n.addEventListener(`abort`, d, {
      once: !0,
    }),
      chrome.tabs.onUpdated.addListener(l),
      chrome.tabs.onRemoved.addListener(u),
      chrome.tabs.get(e).then(
        (e) => {
          e.url && e.url !== t && c(`navigated`);
        },
        () => c(`navigated`)
      ));
  });
}
function NP(e) {
  switch (e) {
    case `confirmed`:
      return {
        output: JSON.stringify({
          status: `continue`,
          note: `The user finished the manual step (or the page navigated past it). Re-read the page with snapshot to confirm the block is gone, then continue the task.`,
        }),
      };
    case `cancelled`:
      return {
        output: JSON.stringify({
          status: `cancelled`,
          note: `The user declined to complete the manual step. Stop here and explain that you cannot proceed without it. Do not call await_user_action again for the same block.`,
        }),
      };
    case `aborted`:
      return {
        output: JSON.stringify({
          status: `aborted`,
          note: `The wait was interrupted.`,
        }),
      };
  }
}
function PP(e) {
  let t = pP.await_user_action;
  return {
    name: `await_user_action`,
    description: t.description,
    parameters: t.parameters,
    resolveExecution(t) {
      let n = t ?? {};
      return {
        approvalRule: `allow`,
        async execute(t) {
          let r =
              typeof n.reason == `string` && n.reason.trim()
                ? n.reason.trim()
                : `A manual step is required on this page before I can continue.`,
            i = await hP(e),
            a = i?.id ?? null,
            o = i?.url;
          if (a != null) {
            let e = await MP(a, o, t.signal, Date.now() + jP);
            if (e === `aborted`) return NP(`aborted`);
            if (e === `navigated`) return NP(`confirmed`);
          }
          let s = new AbortController(),
            c = () => s.abort();
          t.signal.addEventListener(`abort`, c, {
            once: !0,
          });
          try {
            let e = nP
                .request(
                  {
                    id: t.toolCallId,
                    reason: r,
                    url: o,
                  },
                  t.signal
                )
                .then((e) => ({
                  kind: `card`,
                  outcome: e,
                })),
              n =
                a == null
                  ? new Promise(() => {})
                  : MP(a, o, s.signal).then((e) => ({
                      kind: `nav`,
                      r: e,
                    })),
              i = await Promise.race([e, n]);
            return i.kind === `nav`
              ? i.r === `navigated`
                ? (nP.resolve(t.toolCallId, `confirmed`), NP(`confirmed`))
                : NP(`aborted`)
              : NP(i.outcome);
          } finally {
            (s.abort(), t.signal.removeEventListener(`abort`, c));
          }
        },
      };
    },
  };
}
function FP(e) {
  let t = pP.skill;
  return {
    name: `skill`,
    description: t.description,
    parameters: t.parameters,
    resolveExecution(t) {
      let n = t ?? {};
      return {
        approvalRule: `allow`,
        async execute() {
          if (typeof n.skill != `string` || !n.skill.trim())
            return {
              output: `skill failed: skill name is required.`,
              isError: !0,
            };
          let t = e.getSkill(n.skill.trim());
          if (!t)
            return {
              output: `Skill "${n.skill.trim()}" not found in the current skill listing.`,
              isError: !0,
            };
          if (t.disableModelInvocation === !0)
            return {
              output: `Skill "${t.name}" can only be triggered by the user (model invocation is disabled).`,
              isError: !0,
            };
          let r = typeof n.args == `string` ? n.args : ``,
            i = e.renderSkillPrompt(t, r);
          return {
            output: zN({
              skillName: t.name,
              skillArgs: r,
              skillContent: i,
              skillSource: t.source,
            }),
          };
        },
      };
    },
  };
}
function IP() {
  let e = pP.save_skill;
  return {
    name: `save_skill`,
    description: e.description,
    parameters: e.parameters,
    resolveExecution(e) {
      let t = e ?? {};
      return {
        approvalRule: `allow`,
        async execute() {
          if (typeof t.name != `string` || !t.name.trim())
            return {
              output: `save_skill failed: name is required.`,
              isError: !0,
            };
          if (typeof t.description != `string` || !t.description.trim())
            return {
              output: `save_skill failed: description is required.`,
              isError: !0,
            };
          if (typeof t.body != `string` || !t.body.trim())
            return {
              output: `save_skill failed: body is required.`,
              isError: !0,
            };
          let e;
          if (t.recipe != null) {
            let n = LN(t.recipe);
            if (typeof n == `string`)
              return {
                output: `save_skill failed: ${n}.`,
                isError: !0,
              };
            e = n;
          }
          try {
            let n = await sj({
              name: t.name,
              description: t.description,
              whenToUse: typeof t.when_to_use == `string` ? t.when_to_use : void 0,
              body: t.body,
              recipe: e,
            });
            return {
              output: JSON.stringify({
                status: `saved`,
                name: n.name,
                executable: n.recipe != null,
                note: n.recipe
                  ? `Skill saved with an executable recipe. Future conversations can run it deterministically with run_saved_skill.`
                  : `Skill saved. It will appear in the skill listing of future conversations and can be loaded with the skill tool.`,
              }),
            };
          } catch (e) {
            return {
              output: `save_skill failed: ${e instanceof Error ? e.message : String(e)}`,
              isError: !0,
            };
          }
        },
      };
    },
  };
}
function LP() {
  let e = pP.delete_skill;
  return {
    name: `delete_skill`,
    description: e.description,
    parameters: e.parameters,
    resolveExecution(e) {
      let t = e ?? {};
      return {
        approvalRule: `allow`,
        async execute() {
          if (typeof t.name != `string` || !t.name.trim())
            return {
              output: `delete_skill failed: name is required.`,
              isError: !0,
            };
          let e = mj(t.name.trim()),
            n = await readSavedSkills(),
            r = n.find((t) => mj(t.name) === e);
          if (!r) {
            let e = n.map((e) => e.name).join(`, `);
            return {
              output: `delete_skill: no saved skill named "${t.name.trim()}". Saved skills: ${e || `(none)`}.`,
              isError: !0,
            };
          }
          return (
            await cj(r.id),
            {
              output: JSON.stringify({
                status: `deleted`,
                name: r.name,
              }),
            }
          );
        },
      };
    },
  };
}
async function RP(e, t, n) {
  if ((Et(e, t), SP(e, t))) {
    bP(e, t);
    try {
      let r = await chrome.tabs.get(t);
      (await chrome.windows.get(r.windowId)).type === `normal` &&
        (await ensureTabGroup(t, n)) != null &&
        _P.get(e)?.delete(t);
    } catch {}
  } else await ensureTabGroup(t, n);
  await Da(e, t);
}
function zP(e) {
  let t = pP.run_saved_skill;
  return {
    name: `run_saved_skill`,
    description: t.description,
    parameters: t.parameters,
    resolveExecution(n) {
      let r = n ?? {};
      return {
        approvalRule: `allow`,
        async execute(n) {
          if (typeof r.name != `string` || !r.name.trim())
            return {
              output: `run_saved_skill failed: name is required.`,
              isError: !0,
            };
          let i = mj(r.name.trim()),
            a = (await readSavedSkills()).find((e) => mj(e.name) === i);
          if (!a)
            return {
              output: `run_saved_skill: no saved skill named "${r.name.trim()}".`,
              isError: !0,
            };
          let o = a.recipe;
          if (!o)
            return {
              output: `run_saved_skill: skill "${a.name}" has no executable recipe — load it with the skill tool and follow its body instead.`,
              isError: !0,
            };
          if (typeof o.entryUrl != `string` || typeof o.script != `string` || !Array.isArray(o.params))
            return {
              output: `run_saved_skill: the stored recipe for "${a.name}" is malformed — re-save the skill with save_skill (same name) to repair it.`,
              isError: !0,
            };
          let s = typeof r.args == `object` && r.args != null && !Array.isArray(r.args) ? r.args : {},
            c = {};
          for (let [e, t] of Object.entries(s))
            t != null && (c[e] = typeof t == `string` ? t : JSON.stringify(t));
          let l = new Set(o.params.map((e) => e.name)),
            u = Object.keys(c).filter((e) => !l.has(e)),
            d = o.params.filter((e) => e.required && !c[e.name]?.trim()).map((e) => e.name);
          if (d.length > 0) {
            let e =
              o.params
                .map((e) => `${e.name}${e.required ? ` (required)` : ``} — ${e.description}`)
                .join(`; `) || `(none)`;
            return {
              output: `run_saved_skill failed: missing required param(s): ${d.join(`, `)}. Declared params: ${e}.`,
              isError: !0,
            };
          }
          let f = Tt(e);
          if (!f)
            return {
              output: `run_saved_skill failed: no tab-group binding for conversation ${e}.`,
              isError: !0,
            };
          let p = await TP(
            {
              domain: wP(o.entryUrl),
              action: t.permissionAction,
              toolCallId: n.toolCallId,
              toolName: `run_saved_skill`,
              policyLease: n[KI_POLICY_CONTEXT],
              session: e,
              preview: {
                url: o.entryUrl,
                text: JSON.stringify(c).slice(0, 200),
              },
            },
            n.signal
          );
          if (p) return p;
          if (n.signal.aborted)
            return {
              output: `Tool "run_saved_skill" was aborted`,
              isError: !0,
            };
          let m;
          try {
            let t = await hP(e),
              n = !1;
            try {
              n = !!t?.url && new URL(t.url).origin === new URL(o.entryUrl).origin;
            } catch {
              n = !1;
            }
            if (t?.id != null && n) ((m = t.id), await T(m));
            else {
              let e = {
                url: o.entryUrl,
                _session: f.sessionName,
              };
              t?.id == null ? (e.newTab = !0) : (e._tabId = t.id);
              let n = await mP.navigate.execute(e);
              if (typeof n.tabId != `number`)
                return {
                  output: `run_saved_skill failed: could not open the recipe entry page.`,
                  isError: !0,
                };
              m = n.tabId;
            }
            await RP(e, m, f.sessionName);
          } catch (e) {
            let t = e instanceof Error ? e.message : String(e);
            return {
              output: `run_saved_skill "${a.name}" setup failed: ${t}`,
              isError: !0,
            };
          }
          try {
            let e = `(async (args) => { return await (${o.script})(args); })(${JSON.stringify(c)})`,
              t = await DP(
                await mP.evaluate.execute({
                  code: e,
                  _tabId: m,
                  _maxResultChars: iP,
                })
              );
            return u.length > 0 && typeof t.output == `string`
              ? {
                  ...t,
                  output: `${t.output}\nNote: undeclared arg(s) passed through to the script: ${u.join(`, `)}. Declared params: ${[...l].join(`, `) || `(none)`}.`,
                }
              : t;
          } catch (e) {
            let t = e instanceof Error ? e.message : String(e);
            return {
              output: `run_saved_skill "${a.name}" failed: ${t}\nThe recipe may be stale (the site changed since it was saved). Load the skill with the skill tool and finish this run by following its body manually, then offer to regenerate the recipe with /web-skill-creator under the same name (re-saving overwrites the old recipe).`,
              isError: !0,
            };
          }
        },
      };
    },
  };
}
function BP(e, t, n, r, i = `main`) {
  const kiCards = kiPresentationTools(i, e);
  return (kiCards.length ? kiChatReaderCatalog : kiPolicyTools)(
    [
      ...kiCards,
      ...Object.entries(pP)
        .filter(([e]) => i === `main` || e !== `agent`)
        .map(([i, a]) =>
          i === `agent`
            ? AP(e, t, r?.onChildEvent)
            : i === `await_user_action`
              ? PP(e)
              : i === `skill`
                ? FP(n)
                : i === `save_skill`
                  ? IP()
                  : i === `delete_skill`
                    ? LP()
                    : i === `run_saved_skill`
                      ? zP(e)
                      : kP(i, a, e, !!kiCards.length, r?.kiView)
        ),
      ...kiMcpToolDefs(e),
      ...kiNativeToolDefs(e),
      ...kiProductTools(i, e),
      ...kiGraphToolDefs(e),
      ...kiSecurityToolDefs(e),
    ],
    e
  );
}
