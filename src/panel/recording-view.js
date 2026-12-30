function RecordingDialog({
  open: e,
  mode: t,
  onClose: n,
  session: r,
  selection: i,
  busy: a,
  onRunWorkflow: o,
  onSaved: s,
  onCreated: c,
  openWorkflow: l,
  onDetailChange: u,
  embedded: d = false,
  language: p,
  onOpenSettings: h,
}) {
  const g = p ?? currentLanguage();
  const v = React.useCallback((e, t) => translateMessage(g, e, t), [g]);
  const y = React.useRef(t);
  y.current = t;
  const [b, x] = React.useState([]);
  const [S, C] = React.useState({});
  const w = React.useRef(new Set());
  const T = React.useRef(null);
  const E = React.useRef(true);
  const [ee, te] = React.useState(null);
  const [D, O] = React.useState([]);
  const [ne, re] = React.useState("recording");
  const [ie, ae] = React.useState(false);
  const [oe, se] = React.useState(null);
  const [ce, le] = React.useState(false);
  const [ue, de] = React.useState("");
  const [fe, pe] = React.useState("");
  const [me, he] = React.useState("");
  const [ge, _e] = React.useState("");
  const [ve, ye] = React.useState("manual");
  const [be, xe] = React.useState(null);
  const [Se, Ce] = React.useState([]);
  const [we, k] = React.useState({});
  const [Te, Ee] = React.useState(undefined);
  const [Oe] = React.useState(null);
  const ke = React.useRef(false);
  const [Ae, Me] = React.useState(false);
  const Ne = React.useRef(null);
  const [Pe, Fe] = React.useState(false);
  React.useEffect(
    () => (
      (Ne.current = null),
      Fe(false),
      () => {
        Ne.current = null;
      }
    ),
    [e, t, r]
  );
  const [Le, Re] = React.useState(false);
  const [ze, Be] = React.useState(false);
  const [Ve, He] = React.useState(undefined);
  const [Ue, We] = React.useState(undefined);
  const [Ge, Ke] = React.useState(undefined);
  const [qe, Je] = React.useState(false);
  const [Xe, Ze] = React.useState(null);
  const [et, tt] = React.useState(false);
  const [nt, rt] = React.useState(false);
  const [it, at] = React.useState(null);
  const ot = React.useRef(null);
  const ct = React.useCallback((e) => {
    const t = ot.current === e.id;
    ot.current = e.id;
    xe(e);
    O(e.steps);
    de(e.name);
    pe(e.prompt);
    he(e.description ?? "");
    _e(e.notes ?? "");
    ye(e.source ?? "manual");
    Ee(e.sourceUrl);
    Ce(e.inputs);
    k((n) => {
      const r = fP(e.inputs);
      if (t)
        for (let e of Object.keys(r))
          if (e in n) {
            r[e] = n[e];
          }
      return r;
    });
    Je(false);
    tt(false);
    at(null);
  }, []);
  React.useEffect(() => {
    if (e && l) {
      ct(l);
    }
  }, [e, l, ct]);
  React.useEffect(() => {
    if (!e) return;
    let t = false;
    const n = (e) => {
      if (!t) {
        if (e != null && e.sessionName === r) {
          x(e.steps);
          re(e.status);
          ae(!!e.modelDegraded);
        }
      }
    };
    readRecording().then(n);
    const i = onRecordingChange(n);
    return () => {
      t = true;
      i();
    };
  }, [e, r]);
  React.useEffect(() => {
    if (!e || !r || (t !== "recording" && t !== "review")) return;
    let n = false;
    (async () => {
      const e = b.filter((e) => !w.current.has(e.id));
      if (e.length === 0) return;
      const t = await Promise.all(e.map(async (e) => [e.id, await QN(r, `${e.id}:marked`)]));
      if (n) return;
      const i = {};
      for (let [e, n] of t)
        if (n) {
          i[e] = n;
          w.current.add(e);
        }
      if (Object.keys(i).length) {
        C((e) => ({
          ...e,
          ...i,
        }));
      }
    })();
    return () => {
      n = true;
    };
  }, [e, r, t, b]);
  React.useEffect(() => {
    if (t === "loading") {
      w.current = new Set();
      C({});
    }
  }, [t]);
  const lt = React.useRef(false);
  React.useEffect(() => {
    if (!e) return;
    let t = false;
    const n = (e) => {
      if (!t) {
        if (e != null && e.session === r && y.current !== "detail") {
          if (y.current !== "review") {
            lt.current = false;
          }
          Re(e.status === "distilling");
          Be(e.status === "distill_failed");
          He(e.stopReason);
          We(e.degradeReason);
          Ke(e.replacedDraft);
          if (!lt.current) {
            O(e.steps);
            Ee(e.sourceUrl);
            de(e.name);
            pe(e.prompt);
            he(e.description ?? "");
            _e(e.notes ?? "");
            ye(e.source ?? "manual");
            Ce(e.inputs);
            k(e.inputValues);
          }
        }
      }
    };
    readReview().then(n);
    const i = onReviewChange(n);
    return () => {
      t = true;
      i();
    };
  }, [e, r]);
  React.useEffect(() => {
    if (t !== "review") {
      Re(false);
      Be(false);
      He(undefined);
      We(undefined);
      Ke(undefined);
    }
    if (t !== "recording") {
      se(null);
      le(false);
    }
  }, [t]);
  React.useEffect(() => {
    if (t === "recording") {
      E.current = true;
    }
  }, [t]);
  React.useEffect(() => {
    if (t !== "recording" || !E.current) return;
    const e = T.current;
    if (e) {
      e.scrollTop = e.scrollHeight;
    }
  }, [t, b.length, S]);
  React.useEffect(() => {
    if (t !== "review" || !lt.current) return;
    const e = {
      session: r,
      sourceUrl: Te,
      name: ue,
      prompt: fe,
      description: me,
      inputs: Se,
      inputValues: we,
      steps: D,
      status: "ready",
      source: ve,
      notes: ge,
      ...(Ve
        ? {
            stopReason: Ve,
          }
        : {}),
      ...(Ue
        ? {
            degradeReason: Ue,
          }
        : {}),
      ...(Ge
        ? {
            replacedDraft: Ge,
          }
        : {}),
    };
    const n = setTimeout(() => {
      if (y.current === "review") {
        saveReview(e);
      }
    }, 250);
    return () => clearTimeout(n);
  }, [t, r, D, Te, ue, fe, me, Se, we, ve, ge, Ve, Ue, Ge]);
  const ut = React.useCallback(async () => {
    const e = ne === "recording" ? "PAUSE_RECORDING" : "RESUME_RECORDING";
    await chrome.runtime
      .sendMessage({
        type: e,
      })
      .catch(() => {});
  }, [ne]);
  const ft = React.useCallback(async () => {
    if (Ne.current) return;
    const e = Symbol();
    Ne.current = e;
    Fe(true);
    at(null);
    try {
      if (
        !(
          await chrome.runtime.sendMessage({
            type: "STOP_RECORDING",
          })
        )?.ok
      )
        throw Error("Stop recording failed");
    } catch {
      if (Ne.current !== e) return;
      Ne.current = null;
      Fe(false);
      at(v("rec.stopFailed"));
    }
  }, [v]);
  const pt = React.useCallback(async () => {
    rt(false);
    await chrome.runtime
      .sendMessage({
        type: "CANCEL_RECORDING",
      })
      .catch(() => {});
  }, []);
  React.useEffect(() => {
    if (t !== "recording") {
      rt(false);
    }
  }, [t]);
  React.useEffect(() => {
    if (!ie) {
      le(false);
      return;
    }
    if (oe || ce) return;
    const e = b.find((e) => !gP(e) && !e.description);
    if (e) {
      se(e.id);
    }
  }, [ie, oe, ce, b]);
  const mt = React.useCallback(() => {
    pt();
    h?.();
  }, [pt, h]);
  const ht =
    oe === null
      ? null
      : jsx("div", {
          className: "wb-recording-generation is-danger",
          role: "alert",
          children: jsxs("div", {
            className: "wb-recording-generation-head",
            children: [
              jsx("span", {
                className: "min-w-0",
                children: jsx("strong", {
                  children: v("rec.degradedBanner"),
                }),
              }),
              h &&
                jsx("button", {
                  type: "button",
                  onClick: mt,
                  className: "wb-recording-button wb-recording-button-secondary is-sm shrink-0",
                  children: v("rec.degradedDiscardSettings"),
                }),
              jsx("button", {
                type: "button",
                onClick: () => {
                  se(null);
                  le(true);
                },
                className: "wb-recording-button wb-recording-button-secondary is-sm shrink-0",
                children: v("rec.degradedContinue"),
              }),
            ],
          }),
        });
  const gt = oe ? b.findIndex((e) => e.id === oe) : -1;
  const vt = React.useCallback(async () => {
    if (!ke.current) {
      ke.current = true;
      Me(true);
      try {
        const e = {
          id: be?.id ?? crypto.randomUUID(),
          name: ue.trim() || v("rec.unnamed"),
          command: WN(ue.trim() || v("rec.unnamed")),
          createdAt: Date.now(),
          sourceUrl: Te,
          source: ve,
          prompt: fe.trim(),
          description: me.trim() || undefined,
          inputs: Se,
          steps: D,
          notes: ge.trim() || undefined,
        };
        if (!(await TN(e))) {
          at(v("rec.saveFailed"));
          return;
        }
        at(null);
        await pP(e);
        await discardReview();
        if (r) {
          $N(r);
        }
        s?.();
        c?.();
        n();
      } finally {
        ke.current = false;
        Me(false);
      }
    }
  }, [be, ue, Te, ve, fe, me, Se, D, ge, s, c, r, n, v]);
  const yt = React.useCallback(
    async (e) => {
      if (!(await EN(e))) {
        at(v("rec.deleteFailed"));
        return;
      }
      at(null);
      s?.();
      u?.(null);
      n();
    },
    [s, u, n, v]
  );
  const bt = React.useCallback(() => {
    at(null);
    chrome.runtime
      .sendMessage({
        type: "RETRY_DISTILL",
      })
      .catch(() => {});
  }, []);
  const xt = React.useCallback(() => {
    at(null);
    chrome.runtime
      .sendMessage({
        type: "REDISTILL_REVIEW",
      })
      .catch(() => {});
  }, []);
  const St = React.useCallback(
    async (e) => {
      if (!be) return;
      const t = {
        ...be,
        ...e,
      };
      await TN(t);
      xe(t);
      try {
        if (t.name !== be.name) {
          const e = dP(await readSkills(), be.name);
          if (e) {
            await deleteSkill(e.id);
          }
        }
        await pP(t);
      } catch (e) {
        console.warn("[webbridge] agent-skill mirror sync on detail edit failed:", e);
      }
      s?.();
    },
    [be, s]
  );
  const Ct = React.useCallback(() => {
    const e = be;
    if (e) {
      if (a) {
        at(v("common.taskRunning"));
        return;
      }
      at(null);
      o(e.id, `/${e.command || e.name}`, {
        prompt: fe,
        inputValues: we,
      });
      n();
    }
  }, [be, a, fe, we, o, n, v]);
  const wt = (e, t) => {
    if (y.current === "review") {
      lt.current = true;
    }
    k((n) => ({
      ...n,
      [e]: t,
    }));
  };
  if (!e) return null;
  const Tt = v(t === "review" ? "rec.titleSave" : t === "detail" ? "rec.titleDetail" : "rec.titleRecord");
  const Et = () => {
    if (!ke.current) {
      discardReview();
      if (r) {
        $N(r);
      }
      n();
    }
  };
  const Dt =
    t === "recording"
      ? () => rt(true)
      : t === "review"
        ? Et
        : t === "detail"
          ? () => {
              u?.(null);
              n();
            }
          : n;
  const Ot = t === "recording" ? v("rec.exitRecording") : t === "review" ? v("rec.discard") : null;
  const kt = Ot ?? v(t === "detail" ? "common.back" : "common.close");
  return jsxs("div", {
    ref: (e) => Ze(e?.closest(".wb-stage")),
    className: d
      ? "wb-recording-panel flex flex-1 flex-col min-h-0"
      : "wb-recording-panel fixed inset-0 z-50 flex flex-col bg-[var(--wb-bg)] text-[var(--wb-text)]",
    children: [
      !d &&
        (t === "recording"
          ? jsx("div", {
              className: "wb-sk-header wb-sk-header--bare",
              children: jsx("div", {
                className: "wb-sk-header-title",
                children: Tt,
              }),
            })
          : jsxs("div", {
              className: "wb-sk-header",
              children: [
                jsx("span", {
                  className: "wb-sk-header-icon",
                  "aria-hidden": true,
                  children: jsx(De, {}),
                }),
                jsx("div", {
                  className: "wb-sk-header-titles",
                  children: jsx("div", {
                    className: "wb-sk-header-title truncate",
                    children: Tt,
                  }),
                }),
                jsxs("button", {
                  type: "button",
                  className: Ot ? "wb-icon-button wb-sk-tip-anchor" : "wb-icon-button",
                  onClick: Dt,
                  "aria-label": kt,
                  children: [
                    jsx(dt, {
                      className: "h-4 w-4",
                    }),
                    Ot &&
                      jsx("span", {
                        className: "wb-sk-tip is-down is-end",
                        role: "tooltip",
                        children: Ot,
                      }),
                  ],
                }),
              ],
            })),
      jsxs("div", {
        ref: T,
        className: "wb-recording-body flex-1 overflow-y-auto px-4 py-4",
        onScroll: (e) => {
          const t = e.currentTarget;
          E.current = t.scrollHeight - t.scrollTop - t.clientHeight < 80;
        },
        children: [
          it &&
            jsx("div", {
              className:
                "wb-recording-error mb-3 rounded-xl border border-[var(--wb-error)] bg-[var(--wb-bg-2)] px-3.5 py-2.5 text-sm text-[var(--wb-error)]",
              role: "alert",
              children: it,
            }),
          t === "loading" &&
            jsxs("div", {
              className:
                "flex flex-col items-center justify-center gap-2 py-16 text-sm text-[var(--wb-mid)]",
              children: [
                jsx(Ye, {
                  className: "h-5 w-5 animate-spin",
                }),
                jsx("span", {
                  children: v("rec.opening"),
                }),
              ],
            }),
          t === "detail" &&
            !be &&
            jsxs("div", {
              className:
                "flex flex-col items-center justify-center gap-2 py-16 text-sm text-[var(--wb-mid)]",
              children: [
                jsx(Ye, {
                  className: "h-5 w-5 animate-spin",
                }),
                jsx("span", {
                  children: v("rec.opening"),
                }),
              ],
            }),
          t === "recording" &&
            jsxs("div", {
              className: "wb-recording-editor flex flex-col gap-3",
              children: [
                jsxs("div", {
                  className: `wb-recording-live${ne === "paused" ? " is-paused" : ""}`,
                  role: "status",
                  "aria-live": "polite",
                  children: [
                    ne === "recording"
                      ? jsx("span", {
                          className: "wb-recording-live-dot",
                          "aria-hidden": true,
                        })
                      : jsx(Qe, {
                          className: "h-3.5 w-3.5 shrink-0 text-[var(--wb-mid)]",
                          "aria-hidden": true,
                        }),
                    jsx("strong", {
                      children: v(ne === "recording" ? "rec.liveRecording" : "rec.livePaused"),
                    }),
                    jsx("span", {
                      className: "wb-recording-live-count",
                      children: v("rec.stepCount", {
                        n: b.length,
                      }),
                    }),
                  ],
                }),
                jsx(CP, {
                  steps: b,
                  shots: S,
                  onZoom: te,
                  t: v,
                  insertBeforeIndex: gt,
                  insertNode: ht,
                }),
                ht && gt === -1 && ht,
              ],
            }),
          t === "review" &&
            jsxs("div", {
              className: "wb-recording-review",
              children: [
                ve === "agent" &&
                  jsxs("div", {
                    className: "wb-recording-context flex items-start gap-2.5 text-sm text-[var(--wb-mid)]",
                    children: [
                      jsx("span", {
                        className: "wb-composer-glyph wb-composer-glyph--skill mt-0.5 shrink-0",
                        "aria-hidden": true,
                      }),
                      jsx("span", {
                        children: v("rec.agentSkillNote"),
                      }),
                    ],
                  }),
                Ve === "storage_limit" &&
                  jsx("div", {
                    className: "wb-recording-generation",
                    role: "status",
                    children: jsx("div", {
                      className: "wb-recording-generation-head",
                      children: jsxs("span", {
                        className: "min-w-0",
                        children: [
                          jsx("strong", {
                            children: v("rec.storageLimitTitle"),
                          }),
                          jsx("span", {
                            children: v("rec.storageLimitDesc"),
                          }),
                        ],
                      }),
                    }),
                  }),
                Ge &&
                  jsx("div", {
                    className: "wb-recording-generation",
                    role: "status",
                    children: jsx("div", {
                      className: "wb-recording-generation-head",
                      children: jsx("span", {
                        className: "min-w-0",
                        children: jsx("span", {
                          children: v("rec.reviewReplacedDraft", {
                            name: Ge.name,
                            count: Ge.stepCount,
                          }),
                        }),
                      }),
                    }),
                  }),
                !Le &&
                  Ue === "no-model" &&
                  jsx("div", {
                    className: "wb-recording-generation",
                    role: "alert",
                    children: jsxs("div", {
                      className: "wb-recording-generation-head",
                      children: [
                        jsxs("span", {
                          className: "min-w-0",
                          children: [
                            jsx("strong", {
                              children: v("rec.reviewNoModel"),
                            }),
                            jsx("span", {
                              children: v("rec.redistillNote"),
                            }),
                          ],
                        }),
                        h &&
                          jsx("button", {
                            type: "button",
                            onClick: h,
                            className: "wb-recording-button wb-recording-button-secondary is-sm shrink-0",
                            children: v("rec.degradedGoSettings"),
                          }),
                        jsx("button", {
                          type: "button",
                          onClick: xt,
                          className: "wb-recording-button wb-recording-button-secondary is-sm shrink-0",
                          children: v("rec.redistill"),
                        }),
                      ],
                    }),
                  }),
                !Le &&
                  Ue === "analysis-failed" &&
                  jsx("div", {
                    className: "wb-recording-generation",
                    role: "alert",
                    children: jsxs("div", {
                      className: "wb-recording-generation-head",
                      children: [
                        jsxs("span", {
                          className: "min-w-0",
                          children: [
                            jsx("strong", {
                              children: v("rec.reviewAnalysisFailed"),
                            }),
                            jsx("span", {
                              children: v("rec.redistillNote"),
                            }),
                          ],
                        }),
                        jsx("button", {
                          type: "button",
                          onClick: xt,
                          className: "wb-recording-button wb-recording-button-secondary is-sm shrink-0",
                          children: v("rec.redistill"),
                        }),
                      ],
                    }),
                  }),
                !Le &&
                  Ue === "partial-enrichment" &&
                  jsx("div", {
                    className: "wb-recording-generation",
                    role: "status",
                    children: jsx("div", {
                      className: "wb-recording-generation-head",
                      children: jsx("span", {
                        className: "min-w-0",
                        children: jsx("strong", {
                          children: v("rec.reviewPartial"),
                        }),
                      }),
                    }),
                  }),
                Le &&
                  jsx("div", {
                    className: "wb-recording-generation",
                    role: "status",
                    "aria-live": "polite",
                    children: jsxs("div", {
                      className: "wb-recording-generation-head",
                      children: [
                        jsx("span", {
                          className: "wb-recording-generation-icon",
                          "aria-hidden": true,
                          children: jsx(Ye, {
                            className: "h-4 w-4 animate-spin",
                          }),
                        }),
                        jsx("strong", {
                          className: "min-w-0 truncate",
                          children: v("rec.generating"),
                        }),
                      ],
                    }),
                  }),
                !Le &&
                  ze &&
                  jsx("div", {
                    className: "wb-recording-generation",
                    role: "alert",
                    children: jsxs("div", {
                      className: "wb-recording-generation-head",
                      children: [
                        jsxs("span", {
                          className: "min-w-0",
                          children: [
                            jsx("strong", {
                              children: v("rec.distillFailedTitle"),
                            }),
                            jsx("span", {
                              children: v("rec.distillFailedDesc"),
                            }),
                          ],
                        }),
                        jsx("button", {
                          type: "button",
                          onClick: bt,
                          className: "wb-recording-button wb-recording-button-secondary is-sm shrink-0",
                          children: v("rec.distillRetry"),
                        }),
                      ],
                    }),
                  }),
                jsxs("label", {
                  className: "wb-sk-field",
                  htmlFor: "wb-recording-name",
                  children: [
                    jsx("span", {
                      children: v("rec.fieldName"),
                    }),
                    jsx("input", {
                      id: "wb-recording-name",
                      className: "wb-sk-input",
                      value: ue,
                      onChange: (e) => {
                        lt.current = true;
                        de(e.target.value);
                      },
                    }),
                  ],
                }),
                jsxs("label", {
                  className: "wb-sk-field",
                  htmlFor: "wb-recording-description",
                  children: [
                    jsx("span", {
                      children: v("rec.fieldDesc"),
                    }),
                    Le
                      ? jsxs("div", {
                          className: "wb-sk-input wb-recording-skeleton is-compact min-h-[4rem]",
                          "aria-hidden": true,
                          children: [
                            jsx("span", {
                              className: "is-long",
                            }),
                            jsx("span", {
                              className: "is-medium",
                            }),
                          ],
                        })
                      : jsx("textarea", {
                          id: "wb-recording-description",
                          value: me,
                          onChange: (e) => {
                            lt.current = true;
                            he(e.target.value);
                          },
                          rows: 2,
                          placeholder: v("rec.descPlaceholder"),
                          className: "wb-sk-input",
                        }),
                  ],
                }),
                jsx("section", {
                  "aria-label": v("rec.sectionSteps"),
                  children: Le
                    ? jsxs("div", {
                        className: "wb-sk-field",
                        children: [
                          jsx("span", {
                            children: v("rec.sectionSteps"),
                          }),
                          jsxs("div", {
                            className: "wb-sk-input wb-recording-skeleton is-compact min-h-[7rem]",
                            "aria-hidden": true,
                            children: [
                              jsx("span", {
                                className: "is-long",
                              }),
                              jsx("span", {}),
                              jsx("span", {
                                className: "is-medium",
                              }),
                            ],
                          }),
                        ],
                      })
                    : jsxs("details", {
                        className: "wb-sk-card",
                        open: true,
                        children: [
                          jsxs("summary", {
                            className: "wb-sk-tip-anchor",
                            children: [
                              jsx(je, {
                                className: "wb-sk-chevron",
                                "aria-hidden": true,
                              }),
                              jsx("span", {
                                className: "wb-sk-card-title",
                                children: v("rec.sectionSteps"),
                              }),
                              jsx("span", {
                                className: "wb-sk-card-meta",
                                children: v("rec.stepsCount", {
                                  n: xP(fe).length,
                                }),
                              }),
                              jsx("span", {
                                className: "wb-sk-tip",
                                role: "tooltip",
                                children: v("rec.sectionStepsDescEdit"),
                              }),
                            ],
                          }),
                          jsx("div", {
                            className: "wb-sk-card-body",
                            children: jsx(SP, {
                              prompt: fe,
                              steps: b,
                              shots: S,
                              onZoom: te,
                              t: v,
                              onChange: (e) => {
                                lt.current = true;
                                pe(e);
                              },
                            }),
                          }),
                        ],
                      }),
                }),
                Se.length > 0 &&
                  jsx("section", {
                    "aria-label": v("rec.sectionParams"),
                    children: Le
                      ? jsxs("div", {
                          className: "wb-sk-field",
                          children: [
                            jsx("span", {
                              children: v("rec.sectionParams"),
                            }),
                            jsx("div", {
                              className: "wb-sk-card",
                              children: Se.map((e) =>
                                jsxs(
                                  "div",
                                  {
                                    className: "wb-sk-param",
                                    children: [
                                      jsx("span", {
                                        className: "wb-sk-param-name",
                                        children: e.label,
                                      }),
                                      jsx("span", {
                                        className: "wb-sk-param-value",
                                        children:
                                          e.kind === "secret"
                                            ? v("rec.paramSecret")
                                            : e.default || v("rec.paramEmpty"),
                                      }),
                                    ],
                                  },
                                  e.name
                                )
                              ),
                            }),
                          ],
                        })
                      : jsxs("details", {
                          className: "wb-sk-card",
                          open: true,
                          children: [
                            jsxs("summary", {
                              className: "wb-sk-tip-anchor",
                              children: [
                                jsx(je, {
                                  className: "wb-sk-chevron",
                                  "aria-hidden": true,
                                }),
                                jsx("span", {
                                  className: "wb-sk-card-title",
                                  children: v("rec.sectionParams"),
                                }),
                                jsx("span", {
                                  className: "wb-sk-card-meta",
                                  children: v("rec.paramsCount", {
                                    n: Se.length,
                                  }),
                                }),
                                jsx("span", {
                                  className: "wb-sk-tip",
                                  role: "tooltip",
                                  children: v("rec.sectionParamsDescReview"),
                                }),
                              ],
                            }),
                            jsx("div", {
                              className: "wb-sk-card-body",
                              children: Se.map((e) =>
                                jsxs(
                                  "div",
                                  {
                                    className: "wb-sk-param",
                                    children: [
                                      jsx("span", {
                                        className: "wb-sk-param-name",
                                        children: e.label,
                                      }),
                                      jsx("span", {
                                        className: "wb-sk-param-value",
                                        children:
                                          e.kind === "secret"
                                            ? v("rec.paramSecret")
                                            : e.default || v("rec.paramEmpty"),
                                      }),
                                    ],
                                  },
                                  e.name
                                )
                              ),
                            }),
                          ],
                        }),
                  }),
                jsxs("label", {
                  className: "wb-sk-field",
                  htmlFor: "wb-recording-notes",
                  children: [
                    jsxs("span", {
                      className: "wb-sk-tip-anchor",
                      children: [
                        v("rec.sectionNotes"),
                        jsx("span", {
                          className: "wb-sk-tip is-start",
                          role: "tooltip",
                          children: v("rec.sectionNotesDesc"),
                        }),
                      ],
                    }),
                    Le
                      ? jsxs("div", {
                          className: "wb-sk-input wb-recording-skeleton is-compact min-h-[5rem]",
                          "aria-hidden": true,
                          children: [
                            jsx("span", {
                              className: "is-long",
                            }),
                            jsx("span", {
                              className: "is-medium",
                            }),
                          ],
                        })
                      : jsx("textarea", {
                          id: "wb-recording-notes",
                          value: ge,
                          onChange: (e) => {
                            lt.current = true;
                            _e(e.target.value);
                          },
                          rows: 3,
                          placeholder: v("rec.notesPlaceholder"),
                          className: "wb-sk-input",
                        }),
                  ],
                }),
              ],
            }),
          t === "detail" &&
            be &&
            jsxs("div", {
              className: "wb-recording-review",
              children: [
                jsxs("header", {
                  className: "wb-sk-hero",
                  children: [
                    et
                      ? jsx("input", {
                          autoFocus: true,
                          value: ue,
                          onChange: (e) => de(e.target.value),
                          onBlur: () => {
                            tt(false);
                            const e = ue.trim();
                            if (e && e !== be.name) {
                              de(e);
                              St({
                                name: e,
                              });
                            } else {
                              de(be.name);
                            }
                          },
                          onKeyDown: (e) => {
                            if (e.key === "Enter") {
                              e.currentTarget.blur();
                            }
                            if (e.key === "Escape") {
                              de(be.name);
                              tt(false);
                            }
                          },
                          "aria-label": v("rec.editNameAria"),
                          className: "wb-recording-detail-name-input",
                        })
                      : jsxs("h2", {
                          role: "button",
                          tabIndex: 0,
                          title: v("rec.editNameHint"),
                          className: "wb-recording-detail-name",
                          onClick: () => tt(true),
                          onKeyDown: (e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              tt(true);
                            }
                          },
                          children: [
                            be.name,
                            jsx($e, {
                              className: "wb-recording-step-pencil",
                              "aria-hidden": true,
                            }),
                          ],
                        }),
                    jsx("div", {
                      className: "wb-sk-hero-desc",
                      children: jsx(bP, {
                        text: me,
                        emptyHint: v("rec.descEmptyHint"),
                        t: v,
                        onCommit: (e) => {
                          he(e);
                          St({
                            description: e || undefined,
                          });
                        },
                      }),
                    }),
                  ],
                }),
                jsx("section", {
                  "aria-label": v("rec.sectionSteps"),
                  children: jsxs("details", {
                    className: "wb-sk-card",
                    children: [
                      jsxs("summary", {
                        className: "wb-sk-tip-anchor",
                        children: [
                          jsx(je, {
                            className: "wb-sk-chevron",
                            "aria-hidden": true,
                          }),
                          jsx("span", {
                            className: "wb-sk-card-title",
                            children: v("rec.sectionSteps"),
                          }),
                          jsx("span", {
                            className: "wb-sk-card-meta",
                            children: v("rec.stepsCount", {
                              n: xP(fe).length,
                            }),
                          }),
                          jsx("span", {
                            className: "wb-sk-tip",
                            role: "tooltip",
                            children: v("rec.sectionStepsDescEdit"),
                          }),
                        ],
                      }),
                      jsx("div", {
                        className: "wb-sk-card-body",
                        children: jsx(SP, {
                          prompt: fe,
                          steps: [],
                          shots: {},
                          t: v,
                          onChange: (e) => {
                            pe(e);
                            St({
                              prompt: e.trim(),
                            });
                          },
                        }),
                      }),
                    ],
                  }),
                }),
                Se.length > 0 &&
                  jsx("section", {
                    "aria-label": v("rec.sectionParams"),
                    children: jsxs("details", {
                      className: "wb-sk-card",
                      open: true,
                      children: [
                        jsxs("summary", {
                          children: [
                            jsx(je, {
                              className: "wb-sk-chevron",
                              "aria-hidden": true,
                            }),
                            jsx("span", {
                              className: "wb-sk-card-title",
                              children: v("rec.sectionParams"),
                            }),
                            jsx("span", {
                              className: "wb-sk-card-meta",
                              children: v("rec.paramsHint"),
                            }),
                          ],
                        }),
                        jsx("div", {
                          className: "wb-sk-card-body",
                          children: jsx(hP, {
                            inputs: Se,
                            values: we,
                            onChange: wt,
                          }),
                        }),
                      ],
                    }),
                  }),
                jsxs("label", {
                  className: "wb-sk-field",
                  children: [
                    jsxs("span", {
                      className: "wb-sk-tip-anchor",
                      children: [
                        v("rec.sectionNotes"),
                        jsx("span", {
                          className: "wb-sk-tip is-start",
                          role: "tooltip",
                          children: v("rec.sectionNotesDesc"),
                        }),
                      ],
                    }),
                    jsx("textarea", {
                      value: ge,
                      onChange: (e) => _e(e.target.value),
                      onBlur: () =>
                        void St({
                          notes: ge.trim() || undefined,
                        }),
                      rows: 3,
                      placeholder: v("rec.notesPlaceholder"),
                      className: "wb-sk-input",
                      "aria-label": v("rec.sectionNotes"),
                    }),
                  ],
                }),
              ],
            }),
        ],
      }),
      jsx("div", {
        className: "wb-recording-footer",
        children: jsx("div", {
          className: "wb-sk-footer-inner",
          children: Oe
            ? jsxs("div", {
                className: "flex flex-1 items-center justify-center gap-2 text-sm text-[var(--wb-mid)]",
                children: [
                  jsx(Ye, {
                    className: "h-4 w-4 animate-spin",
                  }),
                  Oe,
                ],
              })
            : t === "recording"
              ? jsxs(Fragment, {
                  children: [
                    jsx("button", {
                      type: "button",
                      onClick: ut,
                      disabled: Pe,
                      className: "wb-recording-button wb-recording-button-secondary",
                      "aria-label": v(ne === "recording" ? "rec.pauseRecording" : "rec.resumeRecording"),
                      children:
                        ne === "recording"
                          ? jsx(Qe, {
                              "aria-hidden": true,
                            })
                          : jsx(Ie, {
                              "aria-hidden": true,
                            }),
                    }),
                    jsx("button", {
                      type: "button",
                      onClick: () => rt(true),
                      disabled: Pe,
                      className: "wb-recording-button wb-recording-button-secondary",
                      "aria-label": v("rec.exitRecording"),
                      children: jsx(dt, {
                        "aria-hidden": true,
                      }),
                    }),
                    jsx("span", {
                      className: "flex-1",
                    }),
                    jsxs("button", {
                      type: "button",
                      onClick: ft,
                      className: "wb-recording-button wb-recording-button-primary wb-recording-stop",
                      disabled: Pe,
                      "aria-busy": Pe,
                      children: [
                        jsx("span", {
                          className: "wb-recording-stop-size",
                          "aria-hidden": true,
                          children: v("rec.stopGenerate", {
                            n: b.length,
                          }),
                        }),
                        jsxs("span", {
                          className: "wb-recording-stop-label",
                          "aria-live": "polite",
                          children: [
                            Pe &&
                              jsx(Ye, {
                                "aria-hidden": true,
                                className: "animate-spin",
                              }),
                            Pe
                              ? v("rec.generating")
                              : v("rec.stopGenerate", {
                                  n: b.length,
                                }),
                          ],
                        }),
                      ],
                    }),
                  ],
                })
              : t === "review"
                ? jsxs(Fragment, {
                    children: [
                      jsx("button", {
                        type: "button",
                        onClick: Et,
                        className: "wb-recording-button wb-recording-button-secondary",
                        children: v("rec.discard"),
                      }),
                      jsx("span", {
                        className: "flex-1",
                      }),
                      jsx("button", {
                        type: "button",
                        onClick: vt,
                        disabled: Le || Ae || (ve === "agent" ? !fe.trim() : D.length === 0),
                        className: "wb-recording-button wb-recording-button-primary",
                        children: Le
                          ? jsxs(Fragment, {
                              children: [
                                jsx(Ye, {
                                  className: "animate-spin",
                                  "aria-hidden": true,
                                }),
                                v("rec.generating"),
                              ],
                            })
                          : v("rec.saveSkill"),
                      }),
                    ],
                  })
                : t === "detail" && be
                  ? jsxs(Fragment, {
                      children: [
                        jsxs("button", {
                          type: "button",
                          onClick: () => Je(true),
                          className:
                            "wb-recording-button wb-recording-button-icon wb-recording-button-danger wb-sk-tip-anchor",
                          "aria-label": v("rec.deleteSkill"),
                          children: [
                            jsx(st, {
                              "aria-hidden": true,
                            }),
                            jsx("span", {
                              className: "wb-sk-tip is-start",
                              role: "tooltip",
                              children: v("rec.deleteSkill"),
                            }),
                          ],
                        }),
                        jsx("span", {
                          className: "flex-1",
                        }),
                        jsx("button", {
                          type: "button",
                          onClick: () => {
                            u?.(null);
                            n();
                          },
                          className: "wb-recording-button wb-recording-button-secondary",
                          children: v("common.back"),
                        }),
                        jsx("button", {
                          type: "button",
                          onClick: Ct,
                          disabled: a,
                          title: a ? v("common.taskRunning") : undefined,
                          className: "wb-recording-button wb-recording-button-primary",
                          children: v("rec.replay"),
                        }),
                      ],
                    })
                  : null,
        }),
      }),
      nt &&
        jsx(ConfirmDialog, {
          portalTarget: Xe,
          danger: true,
          title: v("rec.exitConfirmTitle"),
          description: v("rec.exitConfirmBody", {
            n: b.length,
          }),
          cancelLabel: v("rec.resumeRecording"),
          confirmLabel: v("rec.exitRecording"),
          onCancel: () => rt(false),
          onConfirm: () => {
            rt(false);
            pt();
          },
        }),
      qe &&
        be &&
        jsx(ConfirmDialog, {
          portalTarget: Xe,
          danger: true,
          title: v("rec.deleteConfirmTitle", {
            name: be.name,
          }),
          description: v("rec.deleteConfirmBody"),
          cancelLabel: v("common.cancel"),
          confirmLabel: v("common.delete"),
          onCancel: () => Je(false),
          onConfirm: () => {
            Je(false);
            yt(be.id);
          },
        }),
      ee &&
        jsx(ImageViewer, {
          src: ee,
          title: v("rec.shotTitle"),
          alt: v("rec.shotAlt"),
          onClose: () => te(null),
        }),
    ],
  });
}
function hP({ inputs: e, values: t, onChange: n }) {
  return e.length === 0
    ? null
    : jsx(Fragment, {
        children: e.map((e) =>
          jsxs(
            "label",
            {
              className: "wb-sk-param-field",
              children: [
                jsx("span", {
                  children: e.label,
                }),
                jsx("input", {
                  value: t[e.name] ?? e.default,
                  onChange: (t) => n(e.name, t.target.value),
                }),
              ],
            },
            e.name
          )
        ),
      });
}
function gP(e) {
  return e.type === "navigate" || e.type === "create_tab";
}
function _P(e) {
  if (!e) return "";
  try {
    return new URL(e).hostname.replace(/^www\./, "");
  } catch {
    return e;
  }
}
function vP(e) {
  return chrome.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(e)}&size=32`);
}
function yP({ url: e }) {
  const [t, n] = React.useState(false);
  return jsx("span", {
    className: `wb-recording-favicon flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded border border-[var(--wb-line)] bg-[var(--wb-bg-2)]`,
    title: e,
    children:
      e && !t
        ? jsx("img", {
            src: vP(e),
            alt: "",
            className: "h-4 w-4",
            onError: () => n(true),
          })
        : jsx(Ge, {
            className: "h-3.5 w-3.5 text-[var(--wb-mid)]",
          }),
  });
}
function bP({ text: e, onCommit: t, emptyHint: n, t: r }) {
  const [i, a] = React.useState(false);
  const [o, s] = React.useState(e);
  React.useEffect(() => {
    if (!i) {
      s(e);
    }
  }, [e, i]);
  return !i && !e.trim() && n
    ? jsxs("span", {
        className: "wb-recording-step-text wb-recording-step-text-empty",
        role: "button",
        tabIndex: 0,
        onClick: () => a(true),
        onKeyDown: (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            a(true);
          }
        },
        children: [
          n,
          jsx($e, {
            className: "wb-recording-step-pencil",
            "aria-hidden": true,
          }),
        ],
      })
    : i
      ? jsx("textarea", {
          autoFocus: true,
          value: o,
          rows: 1,
          onChange: (e) => s(e.target.value),
          onBlur: () => {
            a(false);
            const n = o.trim();
            if (n && n !== e) {
              t(n);
            }
          },
          onKeyDown: (t) => {
            if (t.key === "Escape") {
              s(e);
              a(false);
            } else {
              if (t.key === "Enter" && (t.metaKey || t.ctrlKey)) {
                t.currentTarget.blur();
              }
            }
          },
          "aria-label": r("rec.editStepAria"),
          className: "wb-recording-step-edit-input",
        })
      : jsxs("span", {
          className: "wb-recording-step-text min-w-0 flex-1 whitespace-pre-wrap break-words",
          role: "button",
          tabIndex: 0,
          title: r("rec.clickToEdit"),
          onClick: () => a(true),
          onKeyDown: (e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              a(true);
            }
          },
          children: [
            e,
            jsx($e, {
              className: "wb-recording-step-pencil",
              "aria-hidden": true,
            }),
          ],
        });
}
function xP(e) {
  const t = e
    .split(
      `
`
    )
    .map((e) => e.trim())
    .filter(Boolean);
  const n =
    t.length > 1
      ? t
      : e
          .split(/(?<=[。!?!?;；])/)
          .map((e) => e.trim())
          .filter(Boolean);
  return (n.length > 1 ? n : t).map((e) => e.replace(/^\d{1,2}[.、)）]\s*/, ""));
}
function SP({ prompt: e, steps: t, shots: n, onZoom: r, onChange: i, t: a }) {
  const o = xP(e);
  if (o.length === 0)
    return jsx("div", {
      className: "px-1 py-3 text-center text-sm text-[var(--wb-dim)]",
      children: a("rec.noSteps"),
    });
  const s = (e) => {
    const n = t.length;
    const r = o.length;
    return n === 0 ? [] : t.slice(Math.floor((e * n) / r), Math.floor(((e + 1) * n) / r));
  };
  return jsx("div", {
    className: "wb-recording-prompt-steps",
    children: o.map((e, c) => {
      const l = s(c);
      const u = e.match(/^Open\s+(https?:\/\/\S+?)(?:\s+in a new tab)?$/i);
      const d = u ? t.find((e) => e.url === u[1])?.title?.trim() : undefined;
      const f = (e) => {
        const t = o.slice();
        t[c] = e;
        i(
          t.join(`
`)
        );
      };
      return jsxs(
        "div",
        {
          className: "wb-recording-step-row",
          children: [
            jsx("span", {
              className: "wb-sk-num",
              children: String(c + 1).padStart(2, "0"),
            }),
            jsxs("span", {
              className: "min-w-0 flex-1",
              children: [
                u
                  ? jsxs("span", {
                      className: "flex items-center gap-1.5",
                      children: [
                        jsx(yP, {
                          url: u[1],
                        }),
                        jsx(bP, {
                          text: a("rec.openPage", {
                            title: d || _P(u[1]),
                          }),
                          onCommit: f,
                          t: a,
                        }),
                      ],
                    })
                  : jsx(bP, {
                      text: e,
                      onCommit: f,
                      t: a,
                    }),
                !u &&
                  l.length > 0 &&
                  jsx("span", {
                    className: "mt-1.5 flex flex-wrap items-center gap-1.5",
                    children: l.map((e) =>
                      gP(e)
                        ? jsx(
                            yP,
                            {
                              url: e.url,
                            },
                            e.id
                          )
                        : n[e.id]
                          ? jsx(
                              "button",
                              {
                                type: "button",
                                onClick: () => r?.(n[e.id]),
                                title: a("rec.zoomHint"),
                                "aria-label": a("rec.previewShotAria"),
                                className:
                                  "wb-recording-shot shrink-0 cursor-zoom-in overflow-hidden rounded border border-[var(--wb-line)]",
                                children: jsx("img", {
                                  src: n[e.id],
                                  alt: a("rec.shotTitle"),
                                  loading: "lazy",
                                  className: "h-14 w-24 object-cover",
                                }),
                              },
                              e.id
                            )
                          : jsx(
                              "span",
                              {
                                className:
                                  "wb-recording-shot-loading flex h-14 w-24 shrink-0 items-center justify-center rounded border border-[var(--wb-line)] bg-[var(--wb-bg-2)]",
                                role: "status",
                                "aria-label": a("rec.shotLoading"),
                                children: jsx(Ye, {
                                  className: "h-3.5 w-3.5 animate-spin text-[var(--wb-dim)]",
                                }),
                              },
                              e.id
                            )
                    ),
                  }),
              ],
            }),
          ],
        },
        c
      );
    }),
  });
}
function CP({ steps: e, shots: t, onZoom: n, t: r, insertBeforeIndex: i, insertNode: a }) {
  return e.length === 0
    ? jsx("div", {
        className: "py-10 text-center text-sm text-[var(--wb-mid)]",
        children: r("rec.emptySteps"),
      })
    : jsx("div", {
        className: "wb-sk-steps flex flex-col",
        children: e.map((e, o) =>
          jsxs(
            React.Fragment,
            {
              children: [
                o === i ? a : null,
                jsxs("div", {
                  className: "wb-sk-step",
                  children: [
                    gP(e)
                      ? jsx("span", {
                          className: "wb-sk-step-thumb",
                          "aria-hidden": true,
                          children: jsx(yP, {
                            url: e.url,
                          }),
                        })
                      : t[e.id]
                        ? jsx("button", {
                            type: "button",
                            onClick: () => n?.(t[e.id]),
                            title: r("rec.zoomHint"),
                            "aria-label": r("rec.previewStepShotAria", {
                              n: o + 1,
                            }),
                            className: "wb-sk-step-thumb wb-recording-shot",
                            children: jsx("img", {
                              src: t[e.id],
                              alt: r("rec.stepShotAlt", {
                                n: o + 1,
                              }),
                              loading: "lazy",
                            }),
                          })
                        : jsx("span", {
                            className: "wb-sk-step-thumb wb-recording-shot-loading",
                            role: "status",
                            "aria-label": r("rec.shotLoading"),
                            children: jsx(Ye, {
                              className: "h-3.5 w-3.5 animate-spin text-[var(--wb-dim)]",
                            }),
                          }),
                    jsxs("span", {
                      className: "wb-sk-step-text",
                      children: [
                        o + 1,
                        ".",
                        " ",
                        gP(e)
                          ? r("rec.openPage", {
                              title: e.title?.trim() || _P(e.url) || r("rec.pageFallback"),
                            })
                          : e.description || FN(e),
                      ],
                    }),
                  ],
                }),
              ],
            },
            e.id
          )
        ),
      });
}
function SkillDialog({ open: e, onClose: t, skill: n, language: r }) {
  const i = r ?? currentLanguage();
  const a = React.useCallback((e, t) => translateMessage(i, e, t), [i]);
  const [o, s] = React.useState("");
  const [c, l] = React.useState("");
  const [u, d] = React.useState("");
  const [p, h] = React.useState(false);
  const [g, v] = React.useState(false);
  const [y, b] = React.useState(null);
  const [x, S] = React.useState(null);
  React.useEffect(() => {
    if (!(!e || !n)) {
      s(n.name);
      l(n.description);
      d(n.notes ?? "");
      h(false);
      v(false);
      S(null);
    }
  }, [e, n]);
  const C = React.useCallback(
    async (e) => {
      if (n)
        try {
          await editSkill(n.id, {
            name: e.name ?? o,
            description: e.description ?? c,
            notes: e.notes ?? u,
            whenToUse: n.whenToUse,
            body: n.body,
          });
          S(null);
        } catch (e) {
          s(n.name);
          S(e instanceof Error ? e.message : a("skills.saveFailed"));
        }
    },
    [n, o, c, u, a]
  );
  const w = React.useCallback(() => {
    h(false);
    if (!n) return;
    const e = o.trim();
    if (e && e !== n.name) {
      C({
        name: e,
      });
    } else {
      s(n.name);
    }
  }, [n, o, C]);
  const T = React.useCallback(() => {
    if (!n) return;
    const e = u.trim();
    if (e !== (n.notes ?? "")) {
      C({
        notes: e,
      });
    }
  }, [n, u, C]);
  const E = React.useCallback(async () => {
    if (n) {
      await deleteSkill(n.id);
      t();
    }
  }, [n, t]);
  return !e || !n
    ? null
    : jsxs("div", {
        ref: (e) => b(e?.closest(".wb-stage")),
        className:
          "wb-recording-panel fixed inset-0 z-50 flex flex-col bg-[var(--wb-bg)] text-[var(--wb-text)]",
        children: [
          jsxs("div", {
            className: "wb-sk-header",
            children: [
              jsx("span", {
                className: "wb-sk-header-icon",
                "aria-hidden": true,
                children: jsx(De, {}),
              }),
              jsx("div", {
                className: "wb-sk-header-titles",
                children: jsx("div", {
                  className: "wb-sk-header-title truncate",
                  children: a("skills.title"),
                }),
              }),
              jsx("button", {
                type: "button",
                className: "wb-icon-button",
                onClick: t,
                "aria-label": a("common.back"),
                children: jsx(dt, {
                  className: "h-4 w-4",
                }),
              }),
            ],
          }),
          jsxs("div", {
            className: "wb-recording-body flex-1 overflow-y-auto px-4 py-4",
            children: [
              x &&
                jsx("div", {
                  className:
                    "wb-recording-error mb-3 rounded-xl border border-[var(--wb-error)] bg-[var(--wb-bg-2)] px-3.5 py-2.5 text-sm text-[var(--wb-error)]",
                  role: "alert",
                  children: x,
                }),
              jsxs("div", {
                className: "wb-recording-review",
                children: [
                  jsxs("header", {
                    className: "wb-sk-hero",
                    children: [
                      p
                        ? jsx("input", {
                            autoFocus: true,
                            value: o,
                            onChange: (e) => s(e.target.value),
                            onBlur: w,
                            onKeyDown: (e) => {
                              if (e.key === "Enter") {
                                e.currentTarget.blur();
                              }
                              if (e.key === "Escape") {
                                s(n.name);
                                h(false);
                              }
                            },
                            "aria-label": a("rec.editNameAria"),
                            className: "wb-recording-detail-name-input",
                          })
                        : jsxs("h2", {
                            role: "button",
                            tabIndex: 0,
                            title: a("rec.editNameHint"),
                            className: "wb-recording-detail-name",
                            onClick: () => h(true),
                            onKeyDown: (e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                h(true);
                              }
                            },
                            children: [
                              n.name,
                              jsx($e, {
                                className: "wb-recording-step-pencil",
                                "aria-hidden": true,
                              }),
                            ],
                          }),
                      jsx("div", {
                        className: "wb-sk-hero-desc",
                        children: jsx(TP, {
                          text: c,
                          emptyHint: a("skills.descEmptyHint"),
                          t: a,
                          onCommit: (e) => {
                            l(e);
                            C({
                              description: e,
                            });
                          },
                        }),
                      }),
                    ],
                  }),
                  jsx("section", {
                    "aria-label": a("skills.body"),
                    children: jsxs("details", {
                      className: "wb-sk-card",
                      children: [
                        jsxs("summary", {
                          className: "wb-sk-tip-anchor",
                          children: [
                            jsx(je, {
                              className: "wb-sk-chevron",
                              "aria-hidden": true,
                            }),
                            jsx("span", {
                              className: "wb-sk-card-title",
                              children: a("skills.body"),
                            }),
                            jsx("span", {
                              className: "wb-sk-card-meta",
                              children: a("skills.bodyMeta", {
                                n: n.body.split(`
`).length,
                              }),
                            }),
                            jsx("span", {
                              className: "wb-sk-tip",
                              role: "tooltip",
                              children: a("skills.bodyTip"),
                            }),
                          ],
                        }),
                        jsx("div", {
                          className: "wb-sk-card-body",
                          children: jsx("textarea", {
                            readOnly: true,
                            value: n.body,
                            rows: 12,
                            "aria-label": a("skills.bodyAria"),
                            className: "wb-sk-input font-mono text-sm",
                          }),
                        }),
                      ],
                    }),
                  }),
                  n.recipe &&
                    jsx("section", {
                      "aria-label": a("skills.recipe"),
                      children: jsxs("details", {
                        className: "wb-sk-card",
                        children: [
                          jsxs("summary", {
                            className: "wb-sk-tip-anchor",
                            children: [
                              jsx(je, {
                                className: "wb-sk-chevron",
                                "aria-hidden": true,
                              }),
                              jsx("span", {
                                className: "wb-sk-card-title",
                                children: a("skills.recipe"),
                              }),
                              jsx("span", {
                                className: "wb-sk-card-meta",
                                children: a("skills.recipeMeta", {
                                  n: n.recipe.params.length,
                                }),
                              }),
                              jsx("span", {
                                className: "wb-sk-tip",
                                role: "tooltip",
                                children: a("skills.recipeTip"),
                              }),
                            ],
                          }),
                          jsxs("div", {
                            className: "wb-sk-card-body",
                            children: [
                              jsxs("div", {
                                className: "wb-sk-field",
                                children: [
                                  jsx("span", {
                                    children: a("skills.recipeEntry"),
                                  }),
                                  jsx("input", {
                                    readOnly: true,
                                    value: n.recipe.entryUrl,
                                    "aria-label": a("skills.recipeEntry"),
                                    className: "wb-sk-input font-mono text-xs",
                                  }),
                                ],
                              }),
                              jsxs("div", {
                                className: "wb-sk-field",
                                children: [
                                  jsx("span", {
                                    children: a("skills.recipeVerifiedAt"),
                                  }),
                                  jsx("input", {
                                    readOnly: true,
                                    value: new Date(n.recipe.verifiedAt).toLocaleString(),
                                    "aria-label": a("skills.recipeVerifiedAt"),
                                    className: "wb-sk-input text-xs",
                                  }),
                                ],
                              }),
                              jsxs("div", {
                                className: "wb-sk-field",
                                children: [
                                  jsx("span", {
                                    children: a("skills.recipeParams"),
                                  }),
                                  jsx("textarea", {
                                    readOnly: true,
                                    value:
                                      n.recipe.params.map(
                                        (e) => `${e.name}${e.required ? " *" : ""} — ${e.description}`
                                      ).join(`
`) || "—",
                                    rows: Math.max(2, n.recipe.params.length),
                                    "aria-label": a("skills.recipeParams"),
                                    className: "wb-sk-input font-mono text-xs",
                                  }),
                                ],
                              }),
                              jsxs("div", {
                                className: "wb-sk-field",
                                children: [
                                  jsx("span", {
                                    children: a("skills.recipeScript"),
                                  }),
                                  jsx("textarea", {
                                    readOnly: true,
                                    value: n.recipe.script,
                                    rows: 10,
                                    "aria-label": a("skills.recipeAria"),
                                    className: "wb-sk-input font-mono text-xs",
                                  }),
                                ],
                              }),
                            ],
                          }),
                        ],
                      }),
                    }),
                  jsxs("label", {
                    className: "wb-sk-field",
                    children: [
                      jsxs("span", {
                        className: "wb-sk-tip-anchor",
                        children: [
                          a("rec.sectionNotes"),
                          jsx("span", {
                            className: "wb-sk-tip is-start",
                            role: "tooltip",
                            children: a("skills.notesDesc"),
                          }),
                        ],
                      }),
                      jsx("textarea", {
                        value: u,
                        onChange: (e) => d(e.target.value),
                        onBlur: T,
                        rows: 3,
                        placeholder: a("rec.notesPlaceholder"),
                        className: "wb-sk-input",
                        "aria-label": a("rec.sectionNotes"),
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
          jsx("div", {
            className: "wb-recording-footer",
            children: jsxs("div", {
              className: "wb-sk-footer-inner",
              children: [
                jsxs("button", {
                  type: "button",
                  onClick: () => v(true),
                  className:
                    "wb-recording-button wb-recording-button-icon wb-recording-button-danger wb-sk-tip-anchor",
                  "aria-label": a("skills.deleteSkill"),
                  children: [
                    jsx(st, {
                      "aria-hidden": true,
                    }),
                    jsx("span", {
                      className: "wb-sk-tip is-start",
                      role: "tooltip",
                      children: a("skills.deleteSkill"),
                    }),
                  ],
                }),
                jsx("span", {
                  className: "flex-1",
                }),
                jsx("button", {
                  type: "button",
                  onClick: t,
                  className: "wb-recording-button wb-recording-button-secondary",
                  children: a("common.back"),
                }),
              ],
            }),
          }),
          g &&
            jsx(ConfirmDialog, {
              portalTarget: y,
              danger: true,
              title: a("rec.deleteConfirmTitle", {
                name: n.name,
              }),
              description: a("rec.deleteConfirmBody"),
              cancelLabel: a("common.cancel"),
              confirmLabel: a("common.delete"),
              onCancel: () => v(false),
              onConfirm: () => {
                v(false);
                E();
              },
            }),
        ],
      });
}
function TP({ text: e, onCommit: t, emptyHint: n, t: r }) {
  const [i, a] = React.useState(false);
  const [o, s] = React.useState(e);
  React.useEffect(() => {
    if (!i) {
      s(e);
    }
  }, [e, i]);
  return !i && !e.trim() && n
    ? jsxs("span", {
        className: "wb-recording-step-text wb-recording-step-text-empty",
        role: "button",
        tabIndex: 0,
        onClick: () => a(true),
        onKeyDown: (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            a(true);
          }
        },
        children: [
          n,
          jsx($e, {
            className: "wb-recording-step-pencil",
            "aria-hidden": true,
          }),
        ],
      })
    : i
      ? jsx("textarea", {
          autoFocus: true,
          value: o,
          rows: 1,
          onChange: (e) => s(e.target.value),
          onBlur: () => {
            a(false);
            const n = o.trim();
            if (n && n !== e) {
              t(n);
            }
          },
          onKeyDown: (t) => {
            if (t.key === "Escape") {
              s(e);
              a(false);
            } else {
              if (t.key === "Enter" && (t.metaKey || t.ctrlKey)) {
                t.currentTarget.blur();
              }
            }
          },
          "aria-label": r("skills.editDescAria"),
          className: "wb-recording-step-edit-input",
        })
      : jsxs("span", {
          className: "wb-recording-step-text min-w-0 flex-1 whitespace-pre-wrap break-words",
          role: "button",
          tabIndex: 0,
          title: r("rec.clickToEdit"),
          onClick: () => a(true),
          onKeyDown: (e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              a(true);
            }
          },
          children: [
            e,
            jsx($e, {
              className: "wb-recording-step-pencil",
              "aria-hidden": true,
            }),
          ],
        });
}
