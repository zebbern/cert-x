var NM = "sidepanel-mirror";
function PM() {
  return {
    draft: "",
    caret: null,
    route: {
      kind: "composer",
    },
    openMenu: null,
    scroll: {
      pinnedToBottom: true,
    },
    selection: null,
    expandedItems: [],
    expandedGroups: [],
    groupScrolls: [],
    attachments: [],
    slashChip: null,
    mentionedTabs: [],
  };
}
function FM(e) {
  const t = PM();
  if (!e || typeof e != "object") return t;
  const n = e;
  return {
    ...t,
    ...n,
    route: LM(n),
    mentionedTabs: IM(n.mentionedTabs),
  };
}
function IM(e) {
  return Array.isArray(e)
    ? e.flatMap((e) => {
        if (!e || typeof e != "object") return [];
        const t = e;
        return typeof t.id != "number" || !Number.isFinite(t.id)
          ? []
          : [
              {
                id: t.id,
                title: typeof t.title == "string" ? t.title : "Untitled tab",
                url: typeof t.url == "string" ? t.url : "about:blank",
                ...(typeof t.favIconUrl == "string"
                  ? {
                      favIconUrl: t.favIconUrl,
                    }
                  : {}),
                ...(typeof t.active == "boolean"
                  ? {
                      active: t.active,
                    }
                  : {}),
                ...(typeof t.index == "number"
                  ? {
                      index: t.index,
                    }
                  : {}),
              },
            ];
      })
    : [];
}
function LM(e) {
  const t = e.route;
  if (t && typeof t == "object") {
    const e = t.kind;
    if (e === "settings")
      return {
        kind: "settings",
      };
    if (e === "workflow") {
      const e = t.workflowId;
      if (typeof e == "string" && e)
        return {
          kind: "workflow",
          workflowId: e,
        };
    }
    return {
      kind: "composer",
    };
  }
  if (t === "settings")
    return {
      kind: "settings",
    };
  if (t === "recorder") {
    const t = e.recorderTargetId;
    return typeof t == "string" && t
      ? {
          kind: "workflow",
          workflowId: t,
        }
      : {
          kind: "composer",
        };
  }
  return {
    kind: "composer",
  };
}
var RM = (e) => `vs:${e}`;
async function readPanelView(e) {
  try {
    const t = RM(e);
    const n = (await chrome.storage.session.get(t))[t];
    return n ? FM(n) : await kiReadDraftView(e);
  } catch (t) {
    console.warn("[storage] viewstate load failed", e, t);
    return null;
  }
}
async function savePanelView(e, t) {
  try {
    await updateStorage("session", RM(e), {
      merge: () => t,
      confirm: () => true,
    });
  } catch (t) {
    console.warn("[viewstate] save failed", e, t);
    checkQuota(t);
  }
}
function resolvePanelRoute(e) {
  const { overlay: t, recorderPending: n, historyOpen: r, settingsOpen: i, manualRoute: a } = e;
  return t === "review"
    ? {
        kind: "recorder",
        mode: "review",
      }
    : t === "recording"
      ? {
          kind: "recorder",
          mode: "recording",
        }
      : n
        ? {
            kind: "recorder",
            mode: "loading",
          }
        : r
          ? {
              kind: "history",
            }
          : i
            ? {
                kind: "settings",
              }
            : a.kind === "workflow"
              ? {
                  kind: "recorder",
                  mode: "detail",
                  workflowId: a.workflowId,
                }
              : {
                  kind: "composer",
                };
}
