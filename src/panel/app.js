function SidePanel() {
  const kiSubmittedDraft = React.useRef(null);
  const kiNoteSend = React.useRef(null);
  const pendingAddMenu = React.useRef(null);
  React.useLayoutEffect(() => {
    globalThis.certXStartup?.ready();
  }, []);
  const [kiSettingsRoute, kiSetSettingsRoute] = React.useState({});
  const [kiMissing, kiSetMissing] = React.useState(null);
  function kiOpenSettings(initialSection, initialProvider) {
    setModelMenuOpen(false);
    kiSetSettingsRoute({
      initialSection,
      initialProvider,
      returnFocus: kiSettingsReturnFocus(),
    });
    showSettings();
  }
  function modelTitle(model) {
    if (!model?.label) return "";
    const label = connections.find(item => item.id === model.connectionId)?.label;
    if (label) {
      for (const prefix of [label + " · ", label + ": "]) {
        if (model.label.startsWith(prefix)) return model.label.slice(prefix.length);
      }
    }
    return model.label;
  }
  const [timeline, dispatchTimeline] = React.useReducer(reduceTimeline, []);
  const [draft, setDraft] = React.useState("");
  const [mentionedTabs, setMentionedTabs] = React.useState([]);
  const [caret, setCaret] = React.useState(0);
  const tabById = React.useRef(new Map());
  const [mentionsDismissed, dismissMentions] = React.useState(false);
  const [selectedMention, setSelectedMention] = React.useState(null);
  const {
    language,
    currentTheme,
    changeLanguage,
    theme,
    changeTheme,
    zoom,
    changeZoom,
    zoomToast,
    setZoomToast,
  } = usePanelAppearance();
  const [attachments, setAttachments] = React.useState([]);
  const removedAttachments = React.useRef(new Set());
  const [imagePreview, setImagePreview] = React.useState(null);
  const [running, setRunning] = React.useState(false);
  const [stopping, setStopping] = React.useState(false);
  const [queuedMessages, setQueuedMessages] = React.useState([]);
  const [contextUsage, setContextUsage] = React.useState({
    tokens: 0,
    maxTokens: 0,
  });
  const [quotaReached, setQuotaReached] = React.useState(false);
  const { showComposerNotice, composerNotice } = useComposerNotice();
  const pendingRequests = usePendingRequests(dispatchTimeline);
  const [approvalMode, setApprovalMode] = React.useState(defaultApproval);
  const [approvalMenuOpen, setApprovalMenuOpen] = React.useState(false);
  const [confirmFullAccess, setConfirmFullAccess] = React.useState(false);
  const [newTaskDialog, setNewTaskDialog] = React.useState(null);
  const [historyOpen, setHistoryOpen] = React.useState(false);
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [pendingHistoryEntry, setPendingHistoryEntry] = React.useState(null);
  const newTaskHintId = React.useId();
  const { open: modelMenuOpen, setOpen: setModelMenuOpen, anchor: modelMenuAnchor } = useMenu();
  const [savedEfforts, setSavedEfforts] = React.useState({});
  const [modelRevision, setModelRevision] = React.useState(0);
  const [pendingModel, setPendingModel] = React.useState(null);
  const modelForNewChat = React.useRef(null);
  const [selectedTurns, setSelectedTurns] = React.useState(null);
  const [selectionMinHeight, setSelectionMinHeight] = React.useState(undefined);
  const [toast, setToast] = React.useState(null);
  const selectionAnchor = React.useRef(null);
  const startSelectingTurns = React.useCallback((e) => {
    setSelectionMinHeight(selectionAnchor.current?.offsetHeight);
    setSelectedTurns(new Set([e]));
  }, []);
  const toggleSelectedTurn = React.useCallback((e) => {
    setSelectedTurns((t) => {
      if (!t) return t;
      const n = new Set(t);
      if (n.has(e)) {
        n.delete(e);
      } else {
        n.add(e);
      }
      return n;
    });
  }, []);
  const [manualRoute, setManualRoute] = React.useState({
    kind: "composer",
  });
  const [overlay, setOverlay] = React.useState(null);
  const [workflows, setWorkflows] = React.useState([]);
  const [skills, setSkills] = React.useState([]);
  const [activeSkillId, setActiveSkillId] = React.useState(null);
  const activeSkill = React.useMemo(
    () => (activeSkillId ? (skills.find((e) => e.id === activeSkillId) ?? null) : null),
    [activeSkillId, skills]
  );
  const workflowsLoaded = React.useRef(false);
  const openWorkflow = React.useMemo(
    () =>
      manualRoute.kind === "workflow"
        ? (workflows.find((e) => e.id === manualRoute.workflowId) ?? null)
        : null,
    [manualRoute, workflows]
  );
  const [slashDismissed, dismissSlash] = React.useState(false);
  const [slashChip, setSlashChip] = React.useState(null);
  const [slashIndex, setSlashIndex] = React.useState(0);
  const slashList = React.useRef(null);
  const mentionList = React.useRef(null);
  const draftNavigation = React.useRef(null);
  const [supportedPage, setSupportedPage] = React.useState(false);
  const [recorderPending, setRecorderPending] = React.useState(false);
  const route = React.useMemo(
    () =>
      resolvePanelRoute({
        overlay,
        recorderPending,
        historyOpen,
        settingsOpen,
        manualRoute,
      }),
    [overlay, recorderPending, historyOpen, settingsOpen, manualRoute]
  );
  const refreshWorkflows = React.useCallback(() => {
    readWorkflows().then((e) => {
      workflowsLoaded.current = true;
      setWorkflows(e);
    });
  }, []);
  const closeSettings = React.useCallback(() => {
    kiSetSettingsRoute({});
    setManualRoute({
      kind: "composer",
    });
    setSettingsOpen(false);
    setRecorderPending(false);
  }, []);
  React.useEffect(
    () => (
      refreshWorkflows(),
      onWorkflowsChange((e) => {
        workflowsLoaded.current = true;
        setWorkflows(e);
      })
    ),
    [refreshWorkflows]
  );
  React.useEffect(() => (readSkills().then(setSkills), onSkillsChange(setSkills)), []);
  const [{ connections, models, done: discoveryReady, firstKnown: kiFirstKnown }, refreshCatalog] = kiUseModelCatalog();
  React.useEffect(() => {
    if (modelMenuOpen) void refreshCatalog();
  }, [modelMenuOpen, refreshCatalog]);
  const configuredRetryMode = discoveryReady ? (models.length ? "ready" : "notice") : "hidden";
  const [modelSelection, setModelSelection] = React.useState(null);
  const selectedModel = modelSelection
    ? models.find(
        (e) => e.connectionId === modelSelection.connectionId && e.modelId === modelSelection.modelId
      )
    : undefined;
  const modelMissing = !selectedModel;
  const nativePdf = supportsInput(selectedModel?.capabilities, "file") === true;
  const incompatibleFile = attachments.find(file => !compatibleAttachment(selectedModel, file));
  const transcriptPane = React.useRef(null);
  const panelRoot = React.useRef(null);
  const composerDock = React.useRef(null);
  const panelScrolled = React.useRef(false);
  const updatePanelScroll = React.useCallback((e) => {
    const t = !!(e && e.scrollTop > 4);
    if (t !== panelScrolled.current) {
      panelScrolled.current = t;
      panelRoot.current?.setAttribute("data-wb-scrolled", t ? "true" : "false");
    }
  }, []);
  const approvalMenuAnchor = React.useRef(null);
  const editor = React.useRef(null);
  const filePicker = React.useRef(null);
  const activeTabRef = React.useRef(undefined);
  const selectionRef = React.useRef(null);
  const [activeTabId, setActiveTabId] = React.useState(undefined);
  const pageColor = usePageColor(activeTabId);
  const availableTabs = useAvailableTabs(activeTabRef, activeTabId, language);
  const followsLatest = React.useRef(true);
  const [jumpVisible, setJumpVisible] = React.useState(false);
  const setFollowsLatest = React.useCallback((e) => {
    followsLatest.current = e;
    setJumpVisible(!e);
  }, []);
  const scrollController = React.useRef(null);
  const pendingAction = React.useRef(null);
  const runningRef = React.useRef(false);
  const [chatId, setChatId] = React.useState(null);
  const hasChat = chatId !== null && activeTabId != null;
  const [openToolId, setOpenToolId] = React.useState(null);
  const kiTaskContext = KiUseContextState(chatId);
  React.useEffect(() => setOpenToolId(null), [chatId]);
  const openTool =
    openToolId === null
      ? undefined
      : timeline.find((e) => e.kind === "tool" && e.toolCallId === openToolId && e.subagent !== undefined);
  React.useEffect(() => setSelectedTurns(null), [chatId]);
  React.useEffect(() => {
    if (!selectedTurns) return;
    const e = (e) => {
      if (e.key === "Escape") {
        setSelectedTurns(null);
      }
    };
    window.addEventListener("keydown", e);
    return () => window.removeEventListener("keydown", e);
  }, [selectedTurns]);
  const chatIdRef = React.useRef(null);
  React.useEffect(() => {
    showComposerNotice(null);
    setQuotaReached(false);
  }, [chatId, showComposerNotice]);
  const timelineRef = React.useRef(timeline);
  const groupedChats = React.useRef(new Set());
  const restoreStarted = React.useRef(null);
  const readyRef = React.useRef(false);
  const [ready, setReady] = React.useState(false);
  const panelState = React.useRef({
    manualRoute: {
      kind: "composer",
    },
    approvalMenuOpen: false,
    pending: [],
    slashChip: null,
    mentionedTabs: [],
  });
  const loadSavedView = React.useRef(() => Promise.resolve());
  const pendingRestore = React.useRef(null);
  const finishRestore = React.useRef(() => {});
  const restoreChat = React.useCallback(async () => {
    const id = chatIdRef.current;
    if (restoreStarted.current === id) return;
    restoreStarted.current = id;
    await loadSavedView.current();
    await pendingRestore.current?.catch(() => undefined);
    if (chatIdRef.current === id) finishRestore.current();
  }, []);
  const storedAttachments = React.useRef(new Set());
  const previewUrls = React.useRef(new Map());
  const releasePreview = React.useCallback((e) => {
    const t = previewUrls.current.get(e);
    if (t) {
      URL.revokeObjectURL(t);
      previewUrls.current.delete(e);
    }
  }, []);
  React.useEffect(() => {
    chatIdRef.current = chatId;
  }, [chatId]);
  React.useEffect(() => {
    timelineRef.current = timeline;
  }, [timeline]);
  const chat = useChatPort(activeTabId, chatId, {
    onSnapshot: (e, n, r, i, a, o) => {
      if (e) {
        setChatId(e);
      }
      dispatchTimeline({
        type: "hydrate",
        items: n,
      });
      runningRef.current = r;
      setRunning(r);
      if (!r) {
        setStopping(false);
      }
      setQueuedMessages(i);
      setContextUsage(a);
      setQuotaReached(o);
      // A tab closing sends a null snapshot. Only a live chat can
      // claim restoration, even if the next tab is already loading.
      if (e) void restoreChat();
    },
    onAction: dispatchTimeline,
    onEditTurn: ({message,noticeId}) => {
      if (runningRef.current || timelineRef.current.at(-1)?.id !== noticeId) return;
      if (draft || editor.current?.getValue() || attachments.length || mentionedTabs.length || slashChip) {
        showComposerNotice(translateMessage(language, "notice.keepDraft"));
        return;
      }
      setDraft(message.text);
      const tabs = message.mentionedTabs ?? [];
      for (const tab of tabs) tabById.current.set(tab.id, tab);
      setMentionedTabs(tabs);
      setAttachments((message.attachments ?? [])
        .filter(file => file.kind === "image" ? file.imageUrl != null : file.text != null)
        .map(file => ({...file,status:"ready"})));
      chat.editReady(noticeId,chatId);
    },
    onRunning: (active) => {
      runningRef.current = active;
      if (active) {
        // A local model can finish before React paints its first update.
        // Commit the start so Stop and the live region see both transitions.
        flushSync(() => setRunning(true));
      } else {
        setRunning(false);
        setStopping(false);
      }
    },
    onQueue: (e) => setQueuedMessages(e),
    onContext: (e) => setContextUsage(e),
    onQuota: (e) => setQuotaReached(e),
  });
  React.useEffect(() => {
    slashList.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({
      block: "nearest",
    });
  }, [slashIndex]);
  React.useEffect(() => {
    mentionList.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({
      block: "nearest",
    });
  }, [selectedMention]);
  const recording = React.useRef(false);
  const reviewing = React.useRef(false);
  const refreshOverlay = React.useCallback(() => {
    setOverlay(reviewing.current ? "review" : recording.current ? "recording" : null);
  }, []);
  React.useEffect(() => {
    const e = (e) => {
      const t = e != null && e.sessionName === chatId;
      recording.current = t;
      if (t) {
        setRecorderPending(false);
      }
      refreshOverlay();
    };
    readRecording().then(e);
    return onRecordingChange(e);
  }, [chatId, refreshOverlay]);
  React.useEffect(() => {
    const e = (e) => {
      const t = e != null && e.session === chatId;
      reviewing.current = t;
      if (t) {
        setRecorderPending(false);
      }
      refreshOverlay();
    };
    readReview().then(e);
    return onReviewChange(e);
  }, [chatId, refreshOverlay]);
  React.useEffect(() => {
    panelState.current = {
      manualRoute,
      approvalMenuOpen,
      pending: attachments,
      slashChip,
      mentionedTabs,
    };
  }, [manualRoute, approvalMenuOpen, attachments, slashChip, mentionedTabs]);
  const restoreVersion = React.useRef(0);
  const restoreAttachments = React.useCallback(async (e) => {
    const t = chatIdRef.current;
    if (!t) return;
    const n = ++restoreVersion.current;
    const r = [];
    for (let n of e)
      if (n.status === "error" || n.status === "parsing") r.push(kiDocuments.pendingFile(n));
      else if (n.kind === "image") {
        const e = await loadAttachment(t, n.id);
        if (e === null) {
          r.push(kiDocuments.pendingFile(n));
          continue;
        }
        storedAttachments.current.add(n.id);
        r.push({
          id: n.id,
          kind: "image",
          fileName: n.fileName,
          mimeType: n.mimeType,
          fileSize: n.fileSize,
          media: n.media,
          imageUrl: e ?? undefined,
          status: n.status,
        });
      } else if (n.kind === "file") {
        const e = await loadAttachment(t, n.id);
        if (e === null) {
          r.push(kiDocuments.pendingFile(n));
          continue;
        }
        storedAttachments.current.add(n.id);
        r.push({
          id: n.id,
          kind: "file",
          kiPdf: n.kiPdf,
          fileName: n.fileName,
          mimeType: n.mimeType,
          fileSize: n.fileSize,
          media: n.media,
          text: e ?? undefined,
          status: n.status,
          kiRevision: n.kiRevision,
        });
      } else
        r.push({
          id: n.id,
          kind: "selection",
          text: n.text,
          source: n.source,
          fileName: n.fileName,
          mimeType: n.mimeType,
          pinned: n.pinned,
          context: n.context,
          pinnedByCard: n.pinnedByCard,
          status: n.status,
        });
    if (n === restoreVersion.current) {
      setAttachments(r);
    }
  }, []);
  const captureView = (e) => {
    const t = panelState.current;
    const n = editor.current;
    const r = transcriptPane.current;
    const i = t.pending.map((t) =>
      t.status === "error" || t.status === "parsing"
        ? kiDocuments.pendingFile(t)
        : t.kind === "image" && t.imageUrl
          ? (storedAttachments.current.has(t.id) ||
              (saveAttachment(e, t.id, t.imageUrl), storedAttachments.current.add(t.id)),
            {
              id: t.id,
              kind: "image",
              fileName: t.fileName,
              mimeType: t.mimeType,
              fileSize: t.fileSize,
              media: t.media,
              status: t.status,
            })
          : t.kind === "file" && t.text != null
            ? (storedAttachments.current.has(t.id) ||
                (saveAttachment(e, t.id, t.text), storedAttachments.current.add(t.id)),
              {
                id: t.id,
                kind: "file",
                kiPdf: t.kiPdf,
                fileName: t.fileName,
                mimeType: t.mimeType,
                fileSize: t.fileSize,
                media: t.media,
                status: t.status,
                kiRevision: t.kiRevision,
              })
            : {
                id: t.id,
                kind: t.kind,
                fileName: t.fileName,
                mimeType: t.mimeType,
                status: t.status,
                text: t.text,
                source: t.source,
                pinned: t.pinned,
                context: t.context,
                pinnedByCard: t.pinnedByCard,
              }
    );
    let a = {
      pinnedToBottom: true,
    };
    if (r && !followsLatest.current) {
      const e = captureScrollAnchor(r);
      if (e) {
        a = {
          pinnedToBottom: false,
          ...e,
        };
      }
    }
    return {
      draft: n?.getValue() ?? "",
      caret: n
        ? {
            start: n.getCaret(),
            end: n.getCaret(),
          }
        : null,
      route: t.manualRoute,
      openMenu: t.approvalMenuOpen ? "approval" : null,
      scroll: a,
      selection: captureTextSelection(),
      expandedItems: r ? expandedItems(r) : [],
      expandedGroups: r ? expandedGroups(r) : [],
      groupScrolls: r ? captureGroupScroll(r) : [],
      attachments: i,
      slashChip: t.slashChip,
      mentionedTabs: t.mentionedTabs,
    };
  };
  const restoreDraft = (e) => {
    setDraft(e.draft);
    if (e.caret) {
      const t = e.caret.start;
      requestAnimationFrame(() => editor.current?.setCaret(t));
    }
    for (let t of e.mentionedTabs) tabById.current.set(t.id, t);
    setManualRoute(e.route);
    setApprovalMenuOpen(e.openMenu === "approval");
    setSlashChip(e.slashChip);
    setMentionedTabs(e.mentionedTabs);
    if (
      panelState.current.pending.map((e) => e.id).join(",") !== e.attachments.map((e) => e.id).join(",")
    ) {
      pendingRestore.current = restoreAttachments(e.attachments);
    }
    const t = transcriptPane.current;
    if (t) {
      restoreExpandedGroups(t, e.expandedGroups);
      restoreExpandedItems(t, e.expandedItems);
    }
  };
  const restoreView = (e, t = false) => {
    const restoringChat = chatIdRef.current;
    if (e) {
      restoreDraft(e);
    }
    const n = () => {
      if (chatIdRef.current !== restoringChat) return;
      try {
        const t = transcriptPane.current;
        if (t) {
          if (e && !e.scroll.pinnedToBottom) {
            const n = restoreScrollAnchor(t, e.scroll.anchorItemId, e.scroll.offset);
            setFollowsLatest(!n);
            if (!n) {
              t.scrollTop = t.scrollHeight;
            }
          } else {
            t.scrollTop = t.scrollHeight;
            setFollowsLatest(true);
          }
          if (e) {
            restoreGroupScroll(t, e.groupScrolls);
          }
          if (e?.selection) {
            restoreTextSelection(t, e.selection);
          }
          updatePanelScroll(t);
        }
      } finally {
        readyRef.current = true;
        setReady(true);
      }
    };
    if (t) {
      n();
    } else {
      requestAnimationFrame(() => requestAnimationFrame(n));
    }
  };
  const activeView = React.useRef(null);
  const saveTimer = React.useRef(null);
  const scheduleViewSave = React.useCallback(() => {
    if (readyRef.current && document.visibilityState === "visible") {
      if (saveTimer.current) {
        clearTimeout(saveTimer.current);
      }
      saveTimer.current = setTimeout(() => {
        const e = chatIdRef.current;
        if (e) {
          savePanelView(e, captureView(e));
        }
      }, 150);
    }
  }, []);
  loadSavedView.current = () => {
    const e = chatIdRef.current;
    return e
      ? readPanelView(e).then((view) => {
          if (chatIdRef.current !== e) return;
          activeView.current = view;
          restoreView(view ?? FM(null));
        })
      : (setReady(true), Promise.resolve());
  };
  React.useEffect(() => {
    const e = (e, t) => {
      if (t !== "session") return;
      const n = chatIdRef.current;
      if (!n) return;
      const r = e[`vs:${n}`];
      if (!r || !r.newValue) return;
      const i = FM(r.newValue);
      activeView.current = i;
      if (restoreStarted.current && document.visibilityState === "hidden") {
        restoreDraft(i);
      }
    };
    chrome.storage.onChanged.addListener(e);
    return () => chrome.storage.onChanged.removeListener(e);
  }, []);
  React.useEffect(() => {
    const e = () => {
      if (!restoreStarted.current || document.visibilityState !== "visible") return;
      if (activeView.current) {
        restoreView(activeView.current, true);
      }
      const e = chatIdRef.current;
      if (e) {
        readPanelView(e).then((view) => {
          if (chatIdRef.current !== e) return;
          activeView.current = view;
          restoreView(view, true);
        });
      } else {
        if (!activeView.current) {
          loadSavedView.current();
        }
      }
    };
    document.addEventListener("visibilitychange", e);
    return () => document.removeEventListener("visibilitychange", e);
  }, []);
  React.useEffect(() => {
    scheduleViewSave();
  }, [draft, manualRoute, approvalMenuOpen, attachments, slashChip, mentionedTabs, scheduleViewSave]);
  React.useEffect(() => {
    const e = () => scheduleViewSave();
    const t = () => scheduleViewSave();
    document.addEventListener("selectionchange", e);
    const n = transcriptPane.current;
    n?.addEventListener("toggle", t, true);
    return () => {
      document.removeEventListener("selectionchange", e);
      n?.removeEventListener("toggle", t, true);
    };
  }, [scheduleViewSave]);
  React.useEffect(() => {
    if (manualRoute.kind === "workflow" && workflowsLoaded.current) {
      if (!workflows.some((e) => e.id === manualRoute.workflowId)) {
        setManualRoute({
          kind: "composer",
        });
      }
    }
  }, [manualRoute, workflows]);
  React.useEffect(() => {
    if (!recorderPending) return;
    const e = setTimeout(() => setRecorderPending(false), 8e3);
    return () => clearTimeout(e);
  }, [recorderPending]);
  React.useEffect(() => {
    // Without a tab the chat port cannot subscribe or deliver a snapshot.
    if (chatId && activeTabId == null) void restoreChat();
  }, [activeTabId, chatId, restoreChat]);
  const onboarding = useOnboarding();
  const hasUserMessage = timeline.some((e) => e.kind === "user");
  React.useEffect(() => {
    if (onboarding.open && hasUserMessage) {
      onboarding.completeOnFirstMessage();
    }
  }, [hasUserMessage, onboarding.open, onboarding.completeOnFirstMessage]);
  React.useEffect(() => {
    const e = panelRoot.current;
    const t = composerDock.current;
    if (!e || !t) return;
    const n = () => {
      const n = `${t.offsetHeight}px`;
      if (e.style.getPropertyValue("--wb-dock-h") !== n) {
        e.style.setProperty("--wb-dock-h", n);
      }
    };
    n();
    const r = new ResizeObserver(n);
    r.observe(t);
    return () => r.disconnect();
  }, []);
  React.useEffect(() => {
    const e = panelRoot.current;
    const t = composerDock.current;
    if (!e || !t) return;
    const n = `${t.offsetHeight}px`;
    if (e.style.getPropertyValue("--wb-dock-h") !== n) {
      e.style.setProperty("--wb-dock-h", n);
    }
  });
  React.useEffect(() => {
    if (!chatId) return;
    const e = chatId;
    let t = false;
    async function n() {
      const pending = modelForNewChat.current;
      if (pending && pending.from !== e) {
        modelForNewChat.current = null;
        await KiRememberModel(e, pending.model, { makeDefault: true });
        if (t) return;
      }
      const r = await KiResolveChatModel(e, models, kiFirstKnown);
      if (!t) {
        setModelSelection(r.model);
        kiSetMissing(r.missing);
      }
    }
    n().catch((e) => {
      if (!t) {
        setModelSelection(null);
        kiSetMissing(null);
        showComposerNotice(e.message);
      }
    });
    return () => {
      t = true;
    };
  }, [chatId, models, modelRevision, kiTaskContext.revision, kiFirstKnown]);
  React.useEffect(() => {
    let changed = false;
    modelSettings.thinking().then((saved) => {
      if (!changed) setSavedEfforts(saved);
    });
    const stopThinking = modelSettings.onThinkingChange((saved) => {
      changed = true;
      setSavedEfforts(saved);
    });
    const stopDefault = modelSettings.onDefaultChange(() => setModelRevision((revision) => revision + 1));
    return () => {
      changed = true;
      stopThinking();
      stopDefault();
    };
  }, []);
  React.useEffect(() => {
    let e = false;
    loadApproval().then((t) => {
      if (!e) {
        setApprovalMode(t);
      }
    });
    return () => {
      e = true;
    };
  }, []);
  React.useEffect(() => {
    if (approvalMode === "full_access")
      for (let e of permissionRequests.listPending())
        if (!e.policyExplicit) permissionRequests.resolve(e.toolCallId, "allow_once");
  }, [approvalMode]);
  React.useEffect(() => {
    if (!approvalMenuOpen) return;
    const e = (e) => {
      const t = e.target;
      if (!(t instanceof Node && approvalMenuAnchor.current?.contains(t))) {
        setApprovalMenuOpen(false);
      }
    };
    const t = (e) => {
      if (e.key === "Escape") {
        setApprovalMenuOpen(false);
      }
    };
    window.addEventListener("mousedown", e);
    window.addEventListener("keydown", t);
    return () => {
      window.removeEventListener("mousedown", e);
      window.removeEventListener("keydown", t);
    };
  }, [approvalMenuOpen]);
  const activationVersion = React.useRef(0);
  const activateChat = React.useCallback(async (tabId, { forceNew = false, targetSession } = {}) => {
    const version = ++activationVersion.current;
    const tab = tabId == null ? null : await chrome.tabs.get(tabId).catch(() => null);
    const binding = tab && !forceNew ? await findChatForTab(tabId) : null;
    if (version !== activationVersion.current) return false;

    const id = binding?.sessionName ?? targetSession ?? createChatId();
    if (!binding && tabId != null && !(await bindTab(tabId, id))) {
      console.warn("[sidepanel] Could not save the chat for tab", tabId);
    }
    if (forceNew && tab && (await readTabSession(tabId))) {
      await chrome.tabs.ungroup(tabId).catch(() => {});
    }
    if (version !== activationVersion.current) return false;

    const previous = chatIdRef.current;
    if (binding?.groupId != null) groupedChats.current.add(id);
    if (isWebPage(tab?.url)) rememberActiveTab(tabId);
    if (previous === id) return true;
    if (previous && readyRef.current) savePanelView(previous, captureView(previous));
    await KiInitializeChat(id, forceNew && !targetSession ? previous : null);
    const { items } = await loadTimeline(id);
    if (version !== activationVersion.current) return false;
    clearTimeout(saveTimer.current);
    activeView.current = null;
    restoreStarted.current = null;
    readyRef.current = false;
    setReady(false);
    dispatchTimeline({ type: "hydrate", items });
    setChatId(id);
    return true;
  }, []);
  const showComposer = React.useCallback(() => {
    setSettingsOpen(false);
    setHistoryOpen(false);
    setManualRoute((e) =>
      e.kind === "composer"
        ? e
        : {
            kind: "composer",
          }
    );
    setOpenToolId(null);
    setActiveSkillId(null);
    setSelectedTurns(null);
  }, []);
  const adoptChat = React.useCallback(
    async (e, t) => {
      if (!(!t || t === chatIdRef.current)) {
        await activateChat(e, {
          forceNew: true,
          targetSession: t,
        });
      }
    },
    [activateChat]
  );
  const windowId = React.useRef(null);
  const tabInitialized = React.useRef(false);
  const switchTab = React.useCallback(
    async (e) => {
      activeTabRef.current = e;
      if (await activateChat(e)) {
        setActiveTabId(e);
      }
    },
    [activateChat]
  );
  React.useEffect(() => {
    let e = false;
    (async () => {
      try {
        windowId.current = (await chrome.windows.getCurrent()).id ?? null;
      } catch {
        windowId.current = null;
      }
      if (e) return;
      let n;
      const r = new URLSearchParams(window.location.search).get("tabId");
      if (r && /^\d+$/.test(r)) n = Number(r);
      else
        try {
          const [e] = await chrome.tabs.query({
            active: true,
            currentWindow: true,
          });
          n = e?.id;
        } catch {
          n = undefined;
        }
      if (!e) {
        tabInitialized.current = true;
        await switchTab(n);
      }
    })();
    const t = (e) => {
      if (!(
        !tabInitialized.current ||
        windowId.current == null ||
        e.windowId !== windowId.current ||
        kiReaderTabs.has(e.tabId)
      )) {
        switchTab(e.tabId);
      }
    };
    chrome.tabs.onActivated.addListener(t);
    return () => {
      e = true;
      tabInitialized.current = false;
      chrome.tabs.onActivated.removeListener(t);
    };
  }, [switchTab]);
  React.useEffect(() => {
    const e = (e, t) => {
      if (e === activeTabRef.current && t.groupId !== undefined) {
        activateChat(activeTabRef.current);
      }
    };
    chrome.tabs.onUpdated.addListener(e);
    return () => chrome.tabs.onUpdated.removeListener(e);
  }, [activateChat]);
  const attachImage = React.useCallback(async (e) => {
    try {
      const t = await MF(await fetchImageAttachment(e));
      setAttachments((e) =>
        e.length >= 6
          ? e
          : [
              ...e,
              {
                ...t,
                status: "ready",
              },
            ]
      );
    } catch (e) {
      console.warn("[menu-selection] image stage failed", e);
    }
  }, []);
  React.useEffect(() => {
    const e = (e, t, n, r) => {
      if (e) {
        setAttachments((i) =>
          stageSelection(i, {
            id: crypto.randomUUID(),
            kind: "selection",
            text: e,
            source: {
              url: t,
              title: n,
              favIconUrl: r,
            },
            status: "ready",
          })
        );
      }
    };
    const t = (t, n) => {
      const r = t;
      if (r?.type === "PAGE_SELECTION") {
        if (n.tab?.id == null || n.tab.id !== activeTabRef.current) return;
        const { text: t, url: i, title: a } = r.payload ?? {};
        selectionRef.current = t
          ? {
              tabId: n.tab.id,
              text: t,
              url: i,
            }
          : null;
        e(t, i, a, n.tab?.favIconUrl);
        return;
      }
      if (r?.type === "PAGE_SELECTION_CLEARED") {
        if (n.tab?.id == null || n.tab.id !== activeTabRef.current) return;
        selectionRef.current = null;
        setAttachments((e) => clearTemporary(e));
        return;
      }
      if (r?.type === "MENU_SELECTION") {
        const {
          kind: e,
          tabId: t,
          text: n,
          url: i,
          title: a,
          favIconUrl: o,
          srcUrl: s,
          context: c,
          card: l,
          session: u,
        } = r.payload ?? {};
        if (t == null || t !== activeTabRef.current) return;
        clearPendingSelection();
        if (e === "card-sent") {
          if (l && n) {
            setAttachments((e) =>
              clearSelection(e, {
                card: l,
                text: n,
                url: i,
              })
            );
          }
          adoptChat(t, u).finally(showComposer);
          return;
        }
        showComposer();
        if (e === "image") {
          if (s) {
            attachImage(s);
          }
          return;
        }
        if (!n) return;
        setAttachments((e) =>
          pinSelection(
            e,
            {
              id: crypto.randomUUID(),
              kind: "selection",
              text: n,
              source: {
                url: i,
                title: a,
                favIconUrl: o,
              },
              ...(c
                ? {
                    context: c,
                  }
                : {}),
              ...(l
                ? {
                    pinnedByCard: l,
                  }
                : {}),
              status: "ready",
            },
            6
          )
        );
      }
    };
    chrome.runtime.onMessage.addListener(t);
    return () => chrome.runtime.onMessage.removeListener(t);
  }, [attachImage, adoptChat, showComposer]);
  React.useEffect(() => {
    finishRestore.current = () => {
      (async () => {
        const e = pendingSelectionAction(await readPendingSelection(), activeTabRef.current);
        if (e.action === "skip" || (await clearPendingSelection(), e.action === "clear")) return;
        const t = e.stash;
        if (t.kind === "card-sent") {
          setAttachments((e) => clearSelection(e, t));
          adoptChat(t.tabId, t.session).finally(showComposer);
          return;
        }
        showComposer();
        if (t.kind === "image") {
          await attachImage(t.srcUrl);
          return;
        }
        setAttachments((e) =>
          pinSelection(
            e,
            {
              id: crypto.randomUUID(),
              kind: "selection",
              text: t.text,
              source: {
                url: t.url,
                title: t.title,
                favIconUrl: t.favIconUrl,
              },
              ...(t.context
                ? {
                    context: t.context,
                  }
                : {}),
              ...(t.card
                ? {
                    pinnedByCard: t.card,
                  }
                : {}),
              status: "ready",
            },
            6
          )
        );
      })();
    };
  }, [attachImage, adoptChat, showComposer]);
  React.useEffect(() => {
    if (activeTabId != null && restoreStarted.current) {
      finishRestore.current();
    }
  }, [activeTabId]);
  React.useEffect(() => {
    const e = () => {
      const e = chatIdRef.current;
      if (e && readyRef.current) {
        savePanelView(e, captureView(e));
      }
    };
    const t = () => {
      if (document.visibilityState === "hidden") {
        e();
      }
    };
    document.addEventListener("visibilitychange", t);
    window.addEventListener("pagehide", e);
    return () => {
      document.removeEventListener("visibilitychange", t);
      window.removeEventListener("pagehide", e);
    };
  }, []);
  React.useEffect(() => {
    const e = transcriptPane.current;
    if (!e || !ready) return;
    const t = attachAutoScroll(e, {
      onLockChange: (e) => setFollowsLatest(!e),
    });
    scrollController.current = t;
    const n = (n) => {
      const r = n.target?.closest("summary");
      if (!r || !e.contains(r)) return;
      const i = r.parentElement;
      t.holdAnchor(r, {
        refollow: i instanceof HTMLDetailsElement && i.open,
      });
    };
    e.addEventListener("click", n);
    return () => {
      e.removeEventListener("click", n);
      scrollController.current = null;
      t.detach();
    };
  }, [ready, timeline.length === 0, route.kind, setFollowsLatest]);
  const onTranscriptScroll = React.useCallback(() => {
    const e = transcriptPane.current;
    if (e) {
      updatePanelScroll(e);
      scheduleViewSave();
    }
  }, [scheduleViewSave, updatePanelScroll]);
  const scrollToLatest = React.useCallback(() => {
    scrollController.current?.scrollToBottom();
    scheduleViewSave();
  }, [scheduleViewSave]);
  React.useEffect(() => {
    updatePanelScroll(transcriptPane.current);
  }, [route.kind, updatePanelScroll]);
  React.useEffect(
    () => () => {
      pendingAction.current?.abort();
    },
    []
  );
  React.useEffect(() => {
    if (!running && pendingRequests === 0) return;
    const e = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", e);
    return () => window.removeEventListener("beforeunload", e);
  }, [running, pendingRequests]);
  const showSettings = React.useCallback(() => {
    setApprovalMenuOpen(false);
    setSettingsOpen(true);
  }, []);
  React.useEffect(() => {
    let e = false;
    let t;
    chrome.windows
      .getCurrent()
      .then((n) => {
        if (!(e || n.id == null)) {
          t = onSettingsRequest(n.id, () => {
            setHistoryOpen(false);
            showSettings();
          });
        }
      })
      .catch(() => {});
    return () => {
      e = true;
      t?.();
    };
  }, [showSettings]);
  const applyModel = React.useCallback(async (model) => {
    if (!chatId) return;
    try {
      await KiRememberModel(chatId, model, { makeDefault: true });
      if (chatIdRef.current !== chatId) return;
      setModelMenuOpen(false);
      setModelRevision(revision => revision + 1);
    } catch (error) {
      showComposerNotice(error.message);
    }
  }, [chatId, showComposerNotice]);
  const startNewChat = React.useCallback(
    (e) => {
      setNewTaskDialog(null);
      setPendingHistoryEntry(null);
      pendingAction.current?.abort(panelCancellation());
      chat.stop();
      runningRef.current = false;
      setRunning(false);
      setStopping(false);
      showComposerNotice(null);
      chrome.tabs
        .query({
          active: true,
          currentWindow: true,
        })
        .then(([t]) =>
          activateChat(t?.id, {
            forceNew: true,
            targetSession: e,
          })
        )
        .catch(() =>
          activateChat(undefined, {
            forceNew: true,
            targetSession: e,
          })
        )
        .finally(() => {
          chrome.runtime
            .sendMessage({
              type: "SWEEP_ORPHAN_CONVERSATIONS",
            })
            .catch(() => undefined);
        });
    },
    [activateChat, chat]
  );
  const newChatAction = React.useMemo(
    () =>
      newTaskAction({
        timeline,
        draft,
        mentionedTabCount: mentionedTabs.length,
        attachmentCount: attachments.length,
        hasSlashChip: slashChip !== null,
        running,
      }),
    [timeline, draft, mentionedTabs.length, attachments.length, slashChip, running]
  );
  const requestNewChat = React.useCallback(() => {
    if (newChatAction !== "noop") {
      if (newChatAction === "go") {
        startNewChat();
        return;
      }
      setNewTaskDialog(newChatAction === "confirm-running" ? "running" : "discard");
    }
  }, [startNewChat, newChatAction]);
  const kiShowHistoryHit = kiUseHistoryJump(chatId, ready && route.kind === "composer", timeline);
  const openHistoryEntry = React.useCallback(
    async (e) => {
      const t = await resumeFromHistory(e.chatId).catch(() => "missing");
      setHistoryOpen(false);
      kiShowHistoryHit(t === "missing" ? null : e);
      if (t === "resumed") {
        startNewChat(e.chatId);
      }
    },
    [startNewChat]
  );
  const selectHistoryEntry = React.useCallback(
    (e) => {
      if (e.chatId === chatIdRef.current) {
        kiShowHistoryHit(e);
        setHistoryOpen(false);
      } else {
        if (newChatAction === "confirm-running" || newChatAction === "confirm-discard") {
          setPendingHistoryEntry(e);
          setNewTaskDialog(newChatAction === "confirm-running" ? "running" : "discard");
        } else {
          openHistoryEntry(e);
        }
      }
    },
    [newChatAction, openHistoryEntry]
  );
  const confirmNewTask = React.useCallback(() => {
    if (pendingHistoryEntry === null) {
      startNewChat();
    } else {
      setNewTaskDialog(null);
      openHistoryEntry(pendingHistoryEntry);
    }
  }, [startNewChat, pendingHistoryEntry, openHistoryEntry]);
  React.useEffect(() => {
    setNewTaskDialog((e) => (e === null ? e : running ? "running" : e === "running" ? null : e));
  }, [running]);
  React.useEffect(() => {
    if (newTaskDialog === null) {
      setPendingHistoryEntry(null);
    }
  }, [newTaskDialog]);
  const modelSwitchAction = React.useMemo(
    () =>
      switchModelAction({
        timeline,
        running,
      }),
    [timeline, running]
  );
  const selectModel = React.useCallback(
    (e) => {
      if (modelSelection?.connectionId === e.connectionId && modelSelection.modelId === e.modelId) {
        KiRememberModel(chatId, e).catch((e) => showComposerNotice(e.message));
        setModelMenuOpen(false);
        return;
      }
      if (modelSwitchAction === "apply") {
        applyModel(e);
        return;
      }
      setModelMenuOpen(false);
      setPendingModel(e);
    },
    [modelSwitchAction, applyModel, modelSelection]
  );
  React.useEffect(() => {
    if (!pendingModel || modelSwitchAction !== "apply") return;
    const e = pendingModel;
    setPendingModel(null);
    applyModel(e);
  }, [pendingModel, modelSwitchAction, applyModel]);
  const confirmModel = React.useCallback(() => {
    const e = pendingModel;
    if (e) {
      setPendingModel(null);
      modelForNewChat.current = {
        model: e,
        from: chatIdRef.current,
      };
      setManualRoute({
        kind: "composer",
      });
      setSettingsOpen(false);
      startNewChat();
    }
  }, [startNewChat, pendingModel]);
  const applyApproval = React.useCallback(
    (e) => {
      setApprovalMode(e);
      setApprovalMenuOpen(false);
      saveApproval(e).catch(() => {
        showComposerNotice(translateMessage(language, "notice.saveApprovalFailed"));
      });
    },
    [language]
  );
  const chooseApproval = React.useCallback(
    (e) => {
      if (e === "full_access" && approvalMode !== "full_access") {
        setApprovalMenuOpen(false);
        setConfirmFullAccess(true);
        return;
      }
      applyApproval(e);
    },
    [approvalMode, applyApproval]
  );
  const enableFullAccess = React.useCallback(() => {
    setConfirmFullAccess(false);
    applyApproval("full_access");
  }, [applyApproval]);
  const groupForMessage = React.useCallback(async (e) => {
    const t = chatIdRef.current;
    const n = activeTabRef.current;
    if (!t || n == null || groupedChats.current.has(t)) return;
    let r;
    try {
      r = await chrome.tabs.get(n);
    } catch {
      r = undefined;
    }
    if (!isGroupablePage(r?.url)) return;
    const i = await ensureTabGroup(n, t);
    if (i == null) return;
    groupedChats.current.add(t);
    const a = (await historyTitle(t)) ?? titleFromMessage(e);
    if (a) {
      updateGroupTitle(t, a);
    }
  }, []);
  const sendMessage = React.useCallback(
    async (e, t = [], n, r) => {
      const o = r?.reuseLastUserTurn === true;
      if ((!e.trim() && t.length === 0 && !o) || !chatId) return;
      showComposerNotice(null);
      setStopping(false);
      groupForMessage(withoutMentions(e));
      setFollowsLatest(true);
      const s = referenceText(withoutMentions(n ?? e), mentionedTabs);
      const c = runningRef.current;
      chat.send(e, t, mentionedTabs.length > 0 ? s : n, o, mentionedTabs);
      for (let e of t) {
        storedAttachments.current.delete(e.id);
        if (!c) {
          deleteAttachment(chatId, e.id);
        }
      }
      setMentionedTabs([]);
    },
    [chatId, timeline, chat, groupForMessage, mentionedTabs]
  );
  const handleNotice = React.useCallback(
    (action, noticeId) => {
      if (action === "openSettings") return showSettings();
      if (action === "compact") return chat.compact();
      if (runningRef.current || timelineRef.current.at(-1)?.id !== noticeId) return;
      if (action === "continueReply") setFollowsLatest(true);
      chat.recover(action, noticeId, chatId);
    },
    [chat, chatId, showSettings]
  );
  const runWorkflow = React.useCallback(
    async (e, t = []) => {
      const { rec: n, adjustment: r } = e;
      const a = n.command ? `/${n.command}` : `/${n.name}`;
      const o = r ? `${a} ${r}` : a;
      if (r || t.length > 0) {
        sendMessage(o, t, workflowInstructions(n, r));
        return;
      }
      groupForMessage(n.name);
      setFollowsLatest(true);
      const s = mentionedTabs.length > 0 ? referenceText("", mentionedTabs).trim() : undefined;
      chat.runWorkflow(
        n.id,
        o,
        s
          ? {
              adjustment: s,
            }
          : undefined
      );
    },
    [sendMessage, chat, groupForMessage, mentionedTabs]
  );
  const createWebSkill = React.useCallback(
    (e, t = []) => {
      const n = e?.trim();
      sendMessage(
        n ? `/web-skill-creator ${n}` : "/web-skill-creator",
        t,
        n ? `${skillCreator.content}\n\n补充要求：${n}` : skillCreator.content
      );
    },
    [sendMessage]
  );
  const runSkill = React.useCallback(
    (e, t = []) => {
      const { skill: n, args: r } = e;
      sendMessage(
        r ? `/${n.name} ${r}` : `/${n.name}`,
        t,
        skillActivation({
          skillName: n.name,
          skillArgs: r,
          skillContent: renderSkill(skillContent(n), r),
          skillSource: "saved",
        })
      );
    },
    [sendMessage]
  );
  const startSkill = React.useCallback(
    (e, t, n, r = []) => {
      const i = t.trim();
      sendMessage(
        n ?? (i ? `/${e.name} ${i}` : `/${e.name}`),
        r,
        skillActivation({
          skillName: e.name,
          skillArgs: i,
          skillContent: renderSkill(e.content, i),
          skillSource: "builtin",
        }) +
          (language === "zh-CN"
            ? `

注意：用户界面语言为中文。请全程用简体中文与用户交流——状态更新、候选清单、提问以及最终简报都必须使用中文。`
            : "")
      );
    },
    [sendMessage, language]
  );
  const kiQuestion = running && kiPendingQuestion(timeline);
  const submitDraft = React.useCallback(
    (skipFailed = false, explicitQueue = false) => {
      if (!hasChat || incompatibleFile) return;
      if (kiQuestion && !explicitQueue && !skipFailed && draft.trim()) {
        document.querySelector(".ki-question-options button:enabled")?.focus();
        return;
      }
      const e = draft.trim();
      const t = withoutMentions(draft).trim();
      const files = kiDocuments.filesForSend(attachments, skipFailed, nativePdf);
      if (!files) return;
      const o = files.map(({ status: e, pinnedByCard: t, kiRevision: localOnly, ...n }) => n);
      if ((!t && o.length === 0 && mentionedTabs.length === 0 && !slashChip) || modelMissing) return;
      setMentionedTabs([]);
      if (slashChip) {
        if (o.length > 0 && slashChip.kind === "compact") {
          showComposerNotice(translateMessage(language, "notice.slashNoAttachment"));
          return;
        }
        if (runningRef.current && (slashChip.kind === "workflow" || slashChip.kind === "wsc")) {
          showComposerNotice(translateMessage(language, "notice.slashNoQueue"));
          return;
        }
        const e = slashChip;
        const n = t;
        switch ((setSlashChip(null), setDraft(""), setAttachments([]), e.kind)) {
          case "skill": {
            const t = skills.find((t) => t.id === e.id);
            if (!t) {
              showComposerNotice(translateMessage(language, "notice.skillDeleted"));
              return;
            }
            runSkill(
              {
                skill: t,
                args: n,
              },
              o
            );
            scrollToLatest();
            return;
          }
          case "builtin": {
            const t = builtInSkills.find((t) => t.name === e.name);
            if (!t) return;
            startSkill(t, n, undefined, o);
            scrollToLatest();
            return;
          }
          case "wsc":
            createWebSkill(n, o);
            scrollToLatest();
            return;
          case "workflow": {
            const t = workflows.find((t) => t.id === e.id);
            if (!t) {
              showComposerNotice(translateMessage(language, "notice.workflowDeleted"));
              return;
            }
            runWorkflow(
              {
                rec: t,
                adjustment: n,
              },
              o
            );
            scrollToLatest();
            return;
          }
          case "compact":
            chat.compact(n || undefined);
            scrollToLatest();
            return;
        }
      }
      const s = matchBuiltInSkill(t);
      const c = s !== null && s.skill.name === skillCreator.name;
      const l = matchWorkflow(t, workflows);
      if (runningRef.current && (c || l !== null)) {
        showComposerNotice(translateMessage(language, "notice.slashNoQueue"));
        return;
      }
      scrollToLatest();
      if (c && s) {
        setDraft("");
        setAttachments([]);
        createWebSkill(s.args, o);
        return;
      }
      const u = o.length === 0 ? compactInstruction(t) : null;
      if (u) {
        setDraft("");
        setAttachments([]);
        chat.compact(u.instruction);
        return;
      }
      if (s) {
        setDraft("");
        setAttachments([]);
        startSkill(s.skill, s.args, undefined, o);
        return;
      }
      const d = l;
      if (d) {
        setDraft("");
        setAttachments([]);
        runWorkflow(d, o);
        return;
      }
      const p = matchSavedSkill(t, skills);
      if (p) {
        setDraft("");
        setAttachments([]);
        runSkill(p, o);
        return;
      }
      kiNoteSend.current(e);
      setDraft("");
      setAttachments([]);
      sendMessage(e, o, t);
    },
    [
      hasChat,
      kiQuestion,
      draft,
      attachments,
      incompatibleFile,
      nativePdf,
      chat,
      sendMessage,
      workflows,
      skills,
      slashChip,
      runWorkflow,
      createWebSkill,
      runSkill,
      startSkill,
      modelMissing,
      mentionedTabs,
      language,
      scrollToLatest,
    ]
  );
  const stopReply = React.useCallback(() => {
    if (runningRef.current) {
      setStopping(true);
      chat.stop();
    }
  }, [chat]);
  const useSuggestion = React.useCallback(
    (e) => {
      if (modelMissing) {
        setDraft(e);
        requestAnimationFrame(() => editor.current?.focus());
        return;
      }
      setDraft("");
      setSlashChip(null);
      setApprovalMenuOpen(false);
      sendMessage(e);
    },
    [sendMessage, modelMissing]
  );
  const slashMatch = slashAt(draft, caret);
  const mentionMatch = mentionAt(draft, caret);
  const matchingTabs =
    mentionMatch && !mentionsDismissed && !slashChip
      ? matchingReferences(availableTabs, mentionMatch.query)
      : [];
  const mentionIndex = kiReferenceIndex(matchingTabs, selectedMention);
  const pickMention = (e) => {
    const t = mentionAt(draft, editor.current?.getCaret() ?? caret);
    if (!t) return;
    tabById.current.set(e.id, e);
    const c = mentionedTabs.findIndex((t) => t.id === e.id);
    let l = t.start;
    let u;
    if (c >= 0) {
      u = removeMention(`${draft.slice(0, t.start)}${draft.slice(t.end)}`, c);
      setMentionedTabs((t) => t.filter((t) => t.id !== e.id));
    } else {
      const r = mentionCount(draft.slice(0, t.start));
      u = insertMention(draft, t);
      l = t.start + (u.length - (draft.length - (t.end - t.start)));
      setMentionedTabs((t) => {
        const n = [...t];
        n.splice(Math.min(r, n.length), 0, e);
        return n;
      });
    }
    setDraft(u);
    setCaret(l);
    requestAnimationFrame(() => {
      editor.current?.setCaret(l);
      editor.current?.focus();
    });
    dismissMentions(true);
    setSelectedMention(null);
  };
  const handleComposerKey = (t) => {
    if (mentionMatch && !mentionsDismissed && !slashChip) {
      if ((t.key === "ArrowDown" || t.key === "ArrowUp") && !t.nativeEvent.isComposing) {
        t.preventDefault();
        const e = t.key === "ArrowDown" ? 1 : -1;
        if (matchingTabs.length) {
          setSelectedMention(
            matchingTabs[
              mentionIndex < 0
                ? e > 0
                  ? 0
                  : matchingTabs.length - 1
                : (mentionIndex + e + matchingTabs.length) % matchingTabs.length
            ].id
          );
        }
        return;
      }
      if (t.key === "Escape" && !t.nativeEvent.isComposing) {
        t.preventDefault();
        dismissMentions(true);
        return;
      }
      if ((t.key === "Enter" || t.key === "Tab") && !t.nativeEvent.isComposing) {
        t.preventDefault();
        const e = matchingTabs[mentionIndex];
        if (e) {
          pickMention(e);
        }
        return;
      }
    }
    if (menuItems.length > 0) {
      const e = commandNavigation(
        {
          key: t.key,
          shiftKey: t.shiftKey,
          isComposing: t.nativeEvent.isComposing,
          keyCode: t.keyCode,
          which: t.which,
        },
        selectedItemIndex,
        menuItems.length
      );
      if (e) {
        const n = menuItems[selectedItemIndex];
        switch (e.type) {
          case "move":
            t.preventDefault();
            moveMenuSelection(e.index);
            return;
          case "close":
            t.preventDefault();
            dismissAddedSlash();
            dismissSlash(true);
            return;
          case "apply":
            t.preventDefault();
            if (n && n.kind !== "action") {
              chooseCommand(n);
            }
            return;
          case "activate":
            if (!n) break;
            t.preventDefault();
            runMenuItem(n);
            return;
        }
      }
    }
    if (!t.nativeEvent.isComposing && shouldRemoveChip(t.key, slashChip, draft)) {
      t.preventDefault();
      removeChip();
      return;
    }
    if (
      (t.key === "ArrowUp" || t.key === "ArrowDown") &&
      menuItems.length === 0 &&
      !slashChip &&
      !t.nativeEvent.isComposing
    ) {
      const r = timeline
        .filter((e) => e.kind === "user")
        .map((e) => e.text)
        .filter((e) => e.trim().length > 0);
      const i = navigateDraft(t.key, draft, r, draftNavigation.current);
      if (i) {
        t.preventDefault();
        draftNavigation.current = i.state;
        updateDraft(i.value);
        return;
      }
    }
    if (
      shouldSendOnEnter({
        key: t.key,
        shiftKey: t.shiftKey,
        isComposing: t.nativeEvent.isComposing,
        keyCode: t.keyCode,
        which: t.which,
      })
    ) {
      t.preventDefault();
      submitDraft();
    }
  };
  const updateDraft = (e, t, n) => {
    setDraft(e);
    setCaret(t ?? e.length);
    setMentionedTabs(
      n
        ? (e) => {
            const t = n.map((e) => tabById.current.get(e)).filter((e) => e != null);
            return t.length === e.length && t.every((t, n) => t.id === e[n]?.id) ? e : t;
          }
        : (t) => {
            const n = mentionCount(e);
            return t.length > n ? t.slice(0, n) : t;
          }
    );
    dismissSlash(false);
    dismissMentions(false);
    setSlashIndex(0);
    setSelectedMention(null);
  };
  // The + button inserts a temporary command marker. Escape must not
  // remove a slash the user typed or alter a draft edited after opening.
  function dismissAddedSlash() {
    const inserted = pendingAddMenu.current;
    pendingAddMenu.current = null;
    if (!inserted || inserted.chatId !== chatId || inserted.value !== draft) return false;
    updateDraft(inserted.original, inserted.start);
    requestAnimationFrame(() => editor.current?.setCaret(inserted.start));
    return true;
  }
  const toggleCommands = () => {
    if (slashChip) return;
    if (slashMatch) {
      dismissSlash(false);
      requestAnimationFrame(() => editor.current?.focus());
      return;
    }
    const e = editor.current?.getCaret() ?? draft.length;
    const t = draft.slice(0, e);
    const r = t.length > 0 && !/\s$/u.test(t) && !t.endsWith("￼") ? " /" : "/";
    const i = e + r.length;
    const value = t + r + draft.slice(e);
    pendingAddMenu.current = {chatId, start:e, original:draft, value};
    updateDraft(value, i);
    requestAnimationFrame(() => {
      editor.current?.setCaret(i);
      editor.current?.focus();
    });
  };
  React.useEffect(() => {
    const e = slashAt(draft);
    if (!e || e.query !== "") return;
    let t = false;
    const r = activeTabRef.current;
    if (r == null) {
      setSupportedPage(false);
      return;
    }
    chrome.tabs
      .get(r)
      .then((e) => {
        if (!t) {
          setSupportedPage(isWebPage(e?.url) || isBlankPage(e?.url));
        }
      })
      .catch(() => {
        if (!t) {
          setSupportedPage(false);
        }
      });
    return () => {
      t = true;
    };
  }, [draft]);
  React.useEffect(() => {
    let dead = false;
    const check = (cb) => {
      const r = activeTabRef.current;
      if (r == null) {
        if (!dead) {
          setSupportedPage(false);
        }
        cb?.(false);
        return;
      }
      chrome.tabs
        .get(r)
        .then((e) => {
          const ok = !!(isWebPage(e?.url) || isBlankPage(e?.url));
          if (!dead) {
            setSupportedPage(ok);
          }
          cb?.(ok);
        })
        .catch(() => {
          if (!dead) {
            setSupportedPage(false);
          }
          cb?.(false);
        });
    };
    const act = () => setTimeout(() => check(), 50);
    const upd = (id, info) => {
      if (id === activeTabRef.current && (info.url || info.status === "complete")) {
        check();
      }
    };
    const foc = () => check();
    const later = setTimeout(() => check(), 600);
    kiRecCheck = check;
    check();
    chrome.tabs.onActivated.addListener(act);
    chrome.tabs.onUpdated.addListener(upd);
    window.addEventListener("focus", foc);
    return () => {
      dead = true;
      clearTimeout(later);
      if (kiRecCheck === check) {
        kiRecCheck = null;
      }
      chrome.tabs.onActivated.removeListener(act);
      chrome.tabs.onUpdated.removeListener(upd);
      window.removeEventListener("focus", foc);
    };
  }, []);
  const kiDraft = kiUseKeptDraft({
    session: chatId,
    text: draft,
    files: attachments,
    timeline,
    change: updateDraft,
    setFiles: setAttachments,
    ready: !!chatId && ready && !slashChip,
    lang: language,
    pending: kiSubmittedDraft,
  });
  kiNoteSend.current = kiDraft.submitting;
  const kiTray = attachments.filter((item) => item.status !== "error");
  const kiFailed = attachments.filter((item) => item.status === "error");
  const kiPageImage = supportsInput(selectedModel?.capabilities, "image") !== false &&
    (kiTray.length < 6 ? file => addAttachments([file], undefined, true) : null);
  const addAttachments = React.useCallback(
    (files, retryId, pageImage) => {
      if (!files.length) return;
      if (slashChip?.kind === "compact") {
        showComposerNotice(translateMessage(language, "notice.slashNoAttachment"));
        return;
      }
      showComposerNotice(null);
      return kiAddFiles(files, retryId, {
        nativePdf,
        pageImage,
        ready: panelState.current.pending,
        used: kiTray.length,
        session: chatIdRef,
        removed: removedAttachments,
        previews: previewUrls,
        release: releasePreview,
        stage: (id, original) => chat.stageOriginal(id, original),
        update: setAttachments,
      });
    },
    [language, kiTray.length, slashChip, releasePreview, chat, nativePdf]
  );
  const removeAttachment = React.useCallback(
    (e) => {
      releasePreview(e);
      setAttachments(
        (t) => (
          t.some((t) => t.id === e && t.status === "parsing") && removedAttachments.current.add(e),
          t.filter((t) => t.id !== e)
        )
      );
      storedAttachments.current.delete(e);
      const t = chatIdRef.current;
      if (t) {
        deleteAttachment(t, e);
      }
      chat.discardOriginal(e);
    },
    [releasePreview, chat]
  );
  const togglePinned = React.useCallback((e) => {
    const t = selectionRef.current;
    const n = t && t.tabId === activeTabRef.current ? t : null;
    setAttachments((t) => toggleSelection(t, e, n));
  }, []);
  const chooseFiles = React.useCallback(
    (e) => {
      addAttachments(e.target.files ? Array.from(e.target.files) : []);
      e.target.value = "";
    },
    [addAttachments]
  );
  const dropFiles = React.useCallback(
    (e) => {
      const t = e.dataTransfer?.files ? Array.from(e.dataTransfer.files) : [];
      if (t.length !== 0) {
        e.preventDefault();
        addAttachments(t);
      }
    },
    [addAttachments]
  );
  const allowFileDrop = React.useCallback((e) => {
    if (e.dataTransfer?.types?.includes("Files")) {
      e.preventDefault();
    }
  }, []);
  const translate = (e, t) => translateMessage(language, e, t);
  const approvalOptions = approvalModes(language);
  const suggestions = suggestedPrompts(language);
  const activeApproval = approvalOptions.find((e) => e.mode === approvalMode) ?? approvalOptions[0];
  const canExport = !running && canExportTimeline(timeline);
  const recordingControl = recorderAvailability(supportedPage, discoveryReady, models.length);
  const { pinState, dismissPin } = usePinHint(chatId);
  const disableActions = running;
  const busyHint = running ? translate("common.taskRunning") : undefined;
  const activeCommand = hasChat && !slashDismissed && !slashChip ? slashMatch : null;
  const commandActions =
    activeCommand === null
      ? []
      : [
          {
            kind: "action",
            action: "web_skill_creator",
            command: "/web-skill-creator",
            label: translate("slash.webSkillCreatorName"),
            description: translate("slash.webSkillCreator"),
            disabled: disableActions,
            hint: busyHint,
          },
          {
            kind: "action",
            action: "record",
            label: translate("slash.recordNew"),
            description: translate("slash.recordNewDesc"),
            disabled: recordingControl.disabled,
            hint: recordingControl.titleKey ? translate(recordingControl.titleKey) : undefined,
          },
          {
            kind: "action",
            action: "distill",
            label: translate("slash.saveSession"),
            description: translate("slash.saveSessionDesc"),
            disabled: !canExport,
            hint: canExport
              ? undefined
              : translate(running ? "common.taskRunning" : "slash.saveSessionEmpty"),
          },
          {
            kind: "action",
            action: "compact",
            command: "/compact",
            label: translate("slash.compactName"),
            description: translate("slash.compact"),
            disabled: disableActions,
            hint: busyHint,
          },
        ].filter(
          (e) =>
            activeCommand.query === "" ||
            (e.command !== undefined && e.command.startsWith(`/${activeCommand.query.toLowerCase()}`))
        );
  const matchingSkills =
    activeCommand === null
      ? []
      : (() => {
          const e = `/${activeCommand.query.toLowerCase()}`;
          const t = activeCommand.query.toLowerCase();
          const n = workflows.map((e) => ({
            kind: "workflow",
            command: `/${e.command || e.name}`,
            description: skillDescription(e) || translate("slash.savedSkill"),
            workflow: e,
          }));
          const r = new Set(workflows.map((e) => e.name.trim().toLowerCase()));
          const i = skills
            .filter((e) => !shadowsBuiltInSkill(e, r))
            .map((e) => ({
              kind: "skill",
              command: `/${e.name}`,
              description: translate("slash.skillDesc", {
                desc: e.description,
              }),
              skill: e,
            }));
          const a = builtInSkills
            .filter((e) => e.name !== skillCreator.name && e.name !== paperSurvey.name)
            .map((e) => ({
              kind: "builtin",
              command: `/${e.name}`,
              description: `内置 · ${e.description}`,
              skill: e,
            }));
          return [...n, ...i, ...a].filter((n) =>
            n.command.toLowerCase().includes(e)
              ? true
              : n.kind === "workflow"
                ? n.workflow.name.toLowerCase().includes(t)
                : n.kind === "skill"
                  ? n.skill.name.toLowerCase().includes(t)
                  : false
          );
        })();
  const kiAdd =
    activeCommand === null
      ? []
      : kiAddItems({
          model: selectedModel,
          query: activeCommand.query,
          P: translate,
          lang: language,
          tabs: availableTabs.length,
          canRead: !!chatId && timeline.length > 0,
          full: kiTray.length >= 6,
          canKeep:
            chatId &&
            ((replaceSlash(draft, activeCommand)?.next || "").replaceAll("\uFFFC", "").trim() ||
              attachments.some((file) => file.fileName)),
        });
  const menuItems = [...kiAdd, ...matchingSkills, ...commandActions];
  const selectedItemIndex = menuItems.length > 0 ? Math.min(slashIndex, menuItems.length - 1) : 0;
  const slashCandidates = [
    ...workflows.map((e) => ({
      kind: "workflow",
      name: e.command || e.name,
    })),
    ...skills.map((e) => ({
      kind: "skill",
      name: e.name,
    })),
    ...builtInSkills
      .filter((e) => e.name !== skillCreator.name)
      .map((e) => ({
        kind: "skill",
        name: e.name,
      })),
  ];
  const chooseCommand = (e) => {
    const t = commandChip(e);
    if (!t) return;
    if (attachments.length > 0 && t.kind === "compact") {
      showComposerNotice(translate("notice.slashNoAttachment"));
      return;
    }
    const r = replaceSlash(draft, activeCommand, editor.current?.getCaret() ?? caret);
    if (r) {
      setSlashChip(t);
      updateDraft(r.next, r.caret);
      dismissSlash(true);
      requestAnimationFrame(() => {
        editor.current?.setCaret(r.caret);
        editor.current?.focus();
      });
    }
  };
  const removeChip = () => {
    if (slashChip) {
      setSlashChip(null);
      editor.current?.focus();
    }
  };
  const runMenuItem = (e) => {
    if (e.ki) {
      if (e.disabled) return;
      const r = replaceSlash(draft, activeCommand) ?? {
        next: draft,
        caret,
      };
      if (["clip", "keep", "prompts", "dictate", "wide"].includes(e.ki)) {
        const pad = pendingAddMenu.current;
        if (
          pad?.chatId === chatId &&
          r.caret === pad.start + 1 &&
          r.next.slice(0, pad.start) + r.next.slice(r.caret) === pad.original
        ) {
          r.next = pad.original;
          r.caret--;
        }
        pendingAddMenu.current = null;
        updateDraft(r.next, r.caret);
        if (e.ki === "clip") {
          filePicker.current?.click();
        } else if (e.ki === "keep") {
          void kiDraft.keep(r.next);
          editor.current?.focus();
        } else kiExtra.show(e.ki);
        return;
      }
      const t = r.next.slice(0, r.caret);
      const u = t.length > 0 && !/\s$/u.test(t) ? " @" : "@";
      const i = r.caret + u.length;
      updateDraft(`${t}${u}${r.next.slice(r.caret)}`, i);
      requestAnimationFrame(() => {
        editor.current?.setCaret(i);
        editor.current?.focus();
      });
      return;
    }
    if (e.kind === "action") {
      if (e.disabled) return;
      if (e.action === "record") {
        setManualRoute({
          kind: "composer",
        });
        setRecorderPending(true);
        updateDraft("");
        chrome.runtime
          .sendMessage({
            type: "START_RECORDING",
            tabId: activeTabRef.current,
            sessionName: chatId,
          })
          .then((e) => {
            if (!e?.ok) {
              setRecorderPending(false);
              showComposerNotice(e?.error ?? translate("notice.recordStartFailed"));
              return;
            }
          })
          .catch(() => {
            setRecorderPending(false);
            showComposerNotice(translate("notice.recordStartRetry"));
          });
        return;
      }
      if (e.action === "web_skill_creator") {
        chooseCommand({
          kind: "wsc",
        });
        return;
      }
      if (e.action === "compact") {
        chooseCommand({
          kind: "compact",
        });
        return;
      }
      setRecorderPending(true);
      updateDraft("");
      chat.generateAgentSkill();
      return;
    }
    chooseCommand(e);
  };
  const moveMenuSelection = (e) => {
    const t = menuItems.length;
    if (t === 0) return;
    const n = (e - selectedItemIndex + t) % t === 1 ? 1 : -1;
    let r = e;
    for (let e = 0; e < t; e += 1) {
      const e = menuItems[r];
      if (!(e?.kind === "action" && e.disabled)) break;
      r = (r + n + t) % t;
    }
    setSlashIndex(r);
  };
  const renderMenuItem = (e, t) =>
    jsxs(
      "div",
      {
        className: "wb-command-section",
        children: [
          kiCmdHead(e, menuItems[t - 1], translate, language),
          jsxs("div", {
            role: "option",
            "aria-selected": t === selectedItemIndex,
            "aria-disabled": e.kind === "action" ? e.disabled : undefined,
            className: ["wb-command-item", e.kind === "action" ? "wb-command-action" : ""]
              .filter(Boolean)
              .join(" "),
            style:
              e.kind === "action" && e.disabled
                ? {
                    opacity: 0.4,
                    cursor: "not-allowed",
                  }
                : undefined,
            onMouseEnter: () => setSlashIndex(t),
            onMouseDown: (t) => {
              t.preventDefault();
              runMenuItem(e);
            },
            children: [
              jsx("span", {
                className: "wb-command-glyph",
                "aria-hidden": true,
                children:
                  e.ki === "dictate"
                    ? kiSvg("M5 3a2 2 0 0 1 4 0v3a2 2 0 0 1-4 0zM2.5 6a4.5 4.5 0 0 0 9 0M7 10.5V13", 15)
                    : e.ki === "wide"
                      ? kiSvg("M8 1h5v5M13 1 6 8M5 2H1v11h11V9", 15)
                      : e.ki === "keep" || e.ki === "prompts"
                        ? kiSvg("M3 2h8v10L7 9l-4 3z", 15)
                        : e.ki
                          ? jsx("span", {
                              className: "wb-composer-glyph wb-composer-glyph--" + e.ki,
                            })
                          : e.kind === "action"
                            ? e.action === "record"
                              ? jsx(ze, {})
                              : e.action === "web_skill_creator"
                                ? jsx(He, {})
                                : e.action === "compact"
                                  ? jsx(at, {})
                                  : jsx(nt, {})
                            : e.kind === "workflow"
                              ? jsx(ut, {})
                              : jsx("span", {
                                  className: "wb-composer-glyph wb-composer-glyph--skill",
                                }),
              }),
              jsxs("span", {
                className: "wb-command-copy",
                children: [
                  jsx("span", {
                    className: "wb-command-title",
                    children:
                      e.kind === "action"
                        ? e.label
                        : e.kind === "workflow"
                          ? e.workflow.name
                          : e.command.replace(/^\//, ""),
                  }),
                  e.description &&
                    jsx(ComposerHint, {
                      text: e.description,
                      tipText: e.kind === "action" && e.disabled ? e.hint : undefined,
                      portalTarget: panelRoot.current,
                    }),
                ],
              }),
              e.kind === "workflow" &&
                jsx("button", {
                  type: "button",
                  className: "wb-command-edit",
                  title: translate("command.edit"),
                  "aria-label": translate("command.edit"),
                  onMouseDown: (t) => {
                    t.preventDefault();
                    t.stopPropagation();
                    setManualRoute({
                      kind: "workflow",
                      workflowId: e.workflow.id,
                    });
                    updateDraft("");
                  },
                  children: jsx($e, {
                    className: "h-3.5 w-3.5",
                  }),
                }),
              e.kind === "skill" &&
                jsx("button", {
                  type: "button",
                  className: "wb-command-edit",
                  title: translate("command.edit"),
                  "aria-label": translate("command.edit"),
                  onMouseDown: (t) => {
                    t.preventDefault();
                    t.stopPropagation();
                    setActiveSkillId(e.skill.id);
                    updateDraft("");
                  },
                  children: jsx($e, {
                    className: "h-3.5 w-3.5",
                  }),
                }),
            ],
          }),
        ],
      },
      e.kind === "action"
        ? `wrap-action-${e.action}`
        : e.kind === "workflow"
          ? `wrap-${e.workflow.id}`
          : e.kind === "skill"
            ? `wrap-skill-${e.skill.id}`
            : `wrap-${e.command}`
    );
  kiUseReadingComposer(
    chatId,
    timeline,
    draft,
    attachments,
    setAttachments,
    updateDraft,
    removeAttachment,
    editor,
    language
  );
  const kiDialogs = kiUseNativeDialogs(chatId);
  const kiExtra = kiUseChatExtras({
    session: chatId,
    ready: !!chatId && ready && route.kind === "composer",
    items: timeline,
    text: draft,
    change: updateDraft,
    editor,
    lang: language,
    models,
    current: modelSelection,
    connections,
  });
  const contextPreview = useContextPreview({
    chatId,model:modelSelection,revision:kiTaskContext.revision,skills,running,
    draft,mentionedTabs,attachments,nativePdf,
  });
  const { usedPercent, contextTone, contextLabel, contextTooltip, draftEstimate } = contextIndicator(
    modelSelection,
    contextUsage,
    translate,contextPreview,language
  );
  const lastReply = timeline.findLast(row => row.replyUsage)?.replyUsage;
  const usageDetails = replyDetails(lastReply, language);
  const spendDetails = chatSpendDetails(contextUsage.spend, language);
  const panelStyle = {
    // Switching tabs hydrates a different chat. Keep the global settings
    // surface mounted and visible while that chat's view is restored.
    visibility: ready || route.kind === "settings" ? undefined : "hidden",
    "--wb-page-rgb": pageColor,
  };
  const effortFor = model => effortControl(model, savedEfforts, translate);
  const effort = effortFor(selectedModel);
  const expiry = modelExpiry(selectedModel, language);
  const closeModelMenu = () => setModelMenuOpen(false);
  const saveEffort = (model, level) =>
    modelSettings.setThinking(model, level).catch(error => showComposerNotice(error.message));
  const kiSetupLabel =
    !models.length && discoveryReady ? (language === "zh-CN" ? "设置模型" : "Set up models") : null;
  const kiTitle = modelTitle(selectedModel);
  const kiAo = selectedModel
    ? kiSplit(selectedModel, kiTitle, connections.find((e) => e.id === selectedModel.connectionId)?.label)
    : null;
  const modelPicker = jsxs("div", {
    ref: modelMenuAnchor,
    className: "wb-pop-anchor wb-composer-model",
    children: [
      jsxs("button", {
        type: "button",
        className: "wb-mode-toggle",
        "aria-haspopup": models.length ? "menu" : undefined,
        "aria-expanded": models.length ? modelMenuOpen : undefined,
        title: kiTitle || kiSetupLabel || undefined,
        disabled: !discoveryReady && !models.length,
        onClick: () => {
          if (!models.length) return kiOpenSettings("models");
          setModelMenuOpen((e) => !e);
        },
        children: [
          kiAo &&
            jsx(KiGlyph, {
              vendor: kiAo.vendor,
              size: 14,
            }),
          jsx("span", {
            className: "wb-model-name",
            children: kiSetupLabel
              ? kiSettingsTitle("models", language)
              : kiAo
                ? kiAo.name
                : kiMissing?.modelId || translate("model.choose"),
          }),
          jsx(je, {
            className: "h-3.5 w-3.5 wb-model-chevron",
            "aria-hidden": true,
          }),
        ],
      }),
      modelMenuOpen &&
        jsx(KiModelMenu, {
          models,
          connections,
          selected: modelSelection,
          onSelect: selectModel,
          onClose: closeModelMenu,
          titleOf: modelTitle,
          lang: language,
          effortFor,
          onEffort: saveEffort,
          footer: jsxs(Fragment, {
            children: [
              !discoveryReady &&
                jsx("span", {
                  className: "ki-chat-limit",
                  role: "status",
                  children: language === "zh-CN" ? "正在加载更多提供方…" : "Loading more providers…",
                }),
              jsx(KiProviderWindow, {
                model: modelSelection,
                lang: language,
              }),
              jsx(KiDefaultModel, {
                session: chatId,
                state: kiTaskContext,
                busy: running,
                lang: language,
                onClose: closeModelMenu,
              }),
              jsx(KiManageModels, {
                lang: language,
                onOpen: kiOpenSettings,
              }),
            ],
          }),
        }),
    ],
  });
  return jsxs("div", {
    ref: panelRoot,
    className: "wb-stage",
    "data-wb-theme": currentTheme,
    style: panelStyle,
    children: [
      route.kind !== "settings" &&
        route.kind !== "history" &&
        jsxs("header", {
          className: "wb-header",
          children: [
            jsxs("div", {
              className: "wb-pop-anchor wb-topnav-left",
              children: [
                jsxs("button", {
                  type: "button",
                  className: "wb-topnav-circle wb-sk-tip-anchor",
                  onClick: requestNewChat,
                  "aria-disabled": newChatAction === "noop" || undefined,
                  "aria-label": translate("header.newTask"),
                  "aria-describedby": newChatAction === "noop" ? newTaskHintId : undefined,
                  ...(newChatAction === "noop"
                    ? {}
                    : {
                        "aria-haspopup": "dialog",
                        "aria-expanded": newTaskDialog !== null,
                      }),
                  children: [
                    jsx(pt, {
                      className: "h-5 w-5",
                    }),
                    jsx("span", {
                      className: "wb-sk-tip is-down is-start",
                      role: "tooltip",
                      id: newTaskHintId,
                      children: translate(
                        newChatAction === "noop" ? "newTask.nothingToClear" : "header.newTask"
                      ),
                    }),
                  ],
                }),
                jsxs("button", {
                  type: "button",
                  className: "wb-topnav-circle wb-sk-tip-anchor",
                  onClick: () => setHistoryOpen(true),
                  "aria-label": translate("header.history"),
                  children: [
                    jsx(zt, {
                      className: "h-5 w-5",
                    }),
                    jsx("span", {
                      className: "wb-sk-tip is-down is-start",
                      role: "tooltip",
                      children: translate("header.history"),
                    }),
                  ],
                }),
                jsxs("button", {
                  type: "button",
                  className: "wb-topnav-circle wb-sk-tip-anchor ki-topnav-record",
                  onMouseEnter: () => kiRecCheck?.(),
                  onClick: () =>
                    recordingControl.disabled && supportedPage
                      ? undefined
                      : supportedPage
                        ? runMenuItem({
                            kind: "action",
                            action: "record",
                            disabled: false,
                          })
                        : kiRecCheck?.((ok) => {
                            if (ok && !recorderAvailability(true, discoveryReady, models.length).disabled) {
                              runMenuItem({
                                kind: "action",
                                action: "record",
                                disabled: false,
                              });
                            }
                          }),
                  "aria-disabled": recordingControl.disabled || undefined,
                  "aria-label": translate("slash.recordNew"),
                  children: [
                    jsx(ze, {
                      className: "h-5 w-5",
                    }),
                    jsx("span", {
                      className: "wb-sk-tip is-down is-start",
                      role: "tooltip",
                      children:
                        recordingControl.disabled && recordingControl.titleKey
                          ? translate(recordingControl.titleKey)
                          : translate("slash.recordNew"),
                    }),
                  ],
                }),
              ],
            }),
            route.kind === "composer" &&
              !selectedTurns &&
              jsx(KiWorkspaceSelector, {
                session: chatId,
                state: kiTaskContext,
                busy: running,
                lang: language,
                onOpen: kiOpenSettings,
              }),
            jsx("div", {
              className: "wb-pop-anchor wb-topnav-settings",
              children: jsxs("button", {
                type: "button",
                className: "wb-topnav-circle wb-sk-tip-anchor",
                onClick: showSettings,
                "aria-label": translate("header.openSettings"),
                children: [
                  jsx(ft, {
                    className: "h-5 w-5",
                  }),
                  jsx("span", {
                    className: "wb-sk-tip is-down is-end",
                    role: "tooltip",
                    children: translate("header.settings"),
                  }),
                ],
              }),
            }),
          ],
        }),
      jsxs(Fragment, {
        children: [
          timeline.length === 0 &&
            !onboarding.open &&
            showPinHint(pinState) &&
            jsxs("div", {
              className: `wb-pin-guide${pinState.exiting ? " wb-pin-guide--exiting" : ""}`,
              role: "status",
              "aria-live": "polite",
              "aria-label": translate("pinGuide.title"),
              children: [
                jsx("div", {
                  className: "wb-pin-guide-title",
                  children: translate("pinGuide.title"),
                }),
                jsx("div", {
                  className: "wb-pin-guide-body",
                  children: translate("pinGuide.body"),
                }),
                jsx("div", {
                  className: "wb-pin-guide-footer",
                  children: jsx("button", {
                    type: "button",
                    className: "wb-pin-guide-dismiss",
                    onClick: dismissPin,
                    children: translate("pinGuide.dismiss"),
                  }),
                }),
              ],
            }),
          jsx("div", {
            ref: transcriptPane,
            onScroll: onTranscriptScroll,
            className: "wb-scroll",
            children:
              timeline.length === 0
                ? jsxs("div", {
                    className: onboarding.open || hasChat ? "wb-empty wb-empty--welcome" : "wb-empty",
                    children: [
                      jsxs("div", {
                        className: "wb-empty-head",
                        children: [
                          jsx("img", {
                            className: "wb-empty-avatar",
                            src: chrome.runtime.getURL("icon/128.png"),
                            alt: "",
                            "aria-hidden": true,
                          }),
                          jsx("div", {
                            className: "wb-empty-title",
                            children: onboarding.open
                              ? translate("welcome.videoTitle")
                              : translate(hasChat ? "empty.ready" : "empty.connect"),
                          }),
                        ],
                      }),
                      hasChat &&
                        discoveryReady &&
                        !models.length &&
                        jsx(KiSetup, {
                          missing: kiMissing,
                          lang: language,
                          connections,
                          onOpen: kiOpenSettings,
                        }),
                      (onboarding.open || hasChat) &&
                        jsx(KiDemo, {
                          language,
                          active: ready && route.kind === "composer" && !settingsOpen && !historyOpen,
                        }),
                      hasChat
                        ? discoveryReady &&
                          !kiMissing &&
                          models.length > 0 &&
                          jsx("div", {
                            className: "wb-welcome-prompts",
                            children: suggestions.map((e) => {
                              const t = e.icon;
                              return jsxs(
                                "button",
                                {
                                  type: "button",
                                  className: "wb-welcome-prompt",
                                  onClick: () =>
                                    e.skill ? startSkill(e.skill, "", e.prompt) : useSuggestion(e.prompt),
                                  disabled: running,
                                  children: [
                                    jsx(t, {
                                      className: "wb-prompt-chip-icon",
                                      "aria-hidden": true,
                                    }),
                                    jsx("span", {
                                      children: e.label,
                                    }),
                                    jsx(Te, {
                                      className: "wb-welcome-prompt-arrow",
                                      "aria-hidden": true,
                                    }),
                                  ],
                                },
                                e.label
                              );
                            }),
                          })
                        : jsxs(Fragment, {
                            children: [
                              jsxs("div", {
                                className: "wb-empty-card",
                                children: [
                                  jsx("div", {
                                    className: "wb-empty-card-title",
                                    children: translate("empty.unbound"),
                                  }),
                                  jsxs("ol", {
                                    className: "wb-conn-steps wb-empty-steps",
                                    children: [
                                      jsx("li", {
                                        children: translate("empty.stepIcon"),
                                      }),
                                      jsx("li", {
                                        children: translate("empty.stepGroup"),
                                      }),
                                      jsx("li", {
                                        children: translate("empty.stepReturn"),
                                      }),
                                    ],
                                  }),
                                  jsx("button", {
                                    type: "button",
                                    className: "wb-btn wb-btn--primary wb-btn--44",
                                    onClick: () => startNewChat(),
                                    children: translate("empty.createGroup"),
                                  }),
                                ],
                              }),
                              jsxs("div", {
                                className: "wb-empty-mental",
                                children: [
                                  translate("empty.taskModel"),
                                  jsx("br", {}),
                                  translate("empty.closeModel"),
                                ],
                              }),
                            ],
                          }),
                    ],
                  })
                : jsx(ThreadContext.Provider, {
                    value: setOpenToolId,
                    children: jsx(uO, {
                      chat: chatId,
                      items: timeline,
                      running,
                      onResolvePermission: chat.resolvePermission,
                      onResolveHandoff: chat.resolveHandoff,
                      onNoticeAction: handleNotice,
                      onGroupScroll: scheduleViewSave,
                      configuredRetryMode,
                      retryLabel: translate("message.resend"),
                      slashCandidates,
                      language,
                      turnSelect: selectedTurns
                        ? {
                            selected: selectedTurns,
                            onToggle: toggleSelectedTurn,
                          }
                        : null,
                      onStartTurnSelect: startSelectingTurns,
                    }),
                  }),
          }),
          jumpVisible &&
            jsx("button", {
              type: "button",
              className: "wb-jump-bottom",
              onClick: scrollToLatest,
              "aria-label": translate("timeline.jumpToBottom"),
              children: jsx(je, {
                className: "h-4 w-4",
                "aria-hidden": true,
              }),
            }),
          jsxs("div", {
            ref: composerDock,
            className: "wb-dock",
            children: [
              quotaReached &&
                jsxs("div", {
                  className: "wb-global-notice",
                  children: [
                    jsx(Ot, {
                      className: "wb-global-notice-icon",
                      "aria-hidden": true,
                    }),
                    jsx("span", {
                      children: translate("bg.storageQuota"),
                    }),
                  ],
                }),
              composerNotice &&
                jsxs("div", {
                  className: "wb-global-notice",
                  children: [
                    jsx(Ot, {
                      className: "wb-global-notice-icon",
                      "aria-hidden": true,
                    }),
                    jsx("span", {
                      children: composerNotice,
                    }),
                  ],
                }),
              selectedTurns
                ? jsx(TurnSelection, {
                    turns: exportMessages(timeline, running).filter((e) => e.complete),
                    selected: selectedTurns,
                    onSelectedChange: setSelectedTurns,
                    onExit: () => setSelectedTurns(null),
                    onToast: (e, t) =>
                      setToast((n) => ({
                        type: e,
                        message: t,
                        seq: (n?.seq ?? 0) + 1,
                      })),
                    chatId: chatId ?? undefined,
                    language,
                    minHeight: selectionMinHeight,
                  })
                : jsxs("div", {
                    ref: selectionAnchor,
                    className: "wb-composer",
                    children: [
                      expiry && jsx("div", {
                        className:"ki-model-expiry",
                        role:"status",
                        children:[kiAo?.name || selectedModel.modelId, expiry].join(" · "),
                      }),
                      jsx(KiProviderWindow, {
                        model: modelSelection,
                        lang: language,
                        warningsOnly: true,
                      }),
                      jsx(KiRetryModel, {
                        items: timeline,
                        session: chatId,
                        lang: language,
                        models,
                        current: modelSelection,
                        connections,
                        busy: running,
                        enabled: !kiTaskContext.effective?.tools?.groups?.ptk,
                        retry: () => handleNotice("retry", timeline.at(-1)?.id),
                      }),
                      jsx(KiModelNotice, {
                        missing: hasChat && !timeline.length && !models.length ? null : kiMissing,
                        state: kiTaskContext,
                        busy: running,
                        lang: language,
                        models,
                        modelsReady: discoveryReady,
                        onOpen: kiOpenSettings,
                        onChoose: () => {
                          setModelMenuOpen(true);
                        },
                      }),
                      jsx(KiPtkPanel, {
                        session: chatId,
                        state: kiTaskContext,
                        onOpen: kiOpenSettings,
                      }),
                      jsx(KiDastPanel, {
                        session: chatId,
                        state: kiTaskContext,
                      }),
                      jsx(KiDastPanel, {
                        session: chatId,
                        kind: "authz",
                      }),
                      jsx(KiCspIndicator, {
                        session: chatId,
                      }),
                      jsx(KiTaskOutputs, {
                        session: chatId,
                        onAttach: addAttachments,
                        workspaceId: kiTaskContext.chats[chatId]?.workspaceId,
                      }),
                      mentionMatch &&
                        !mentionsDismissed &&
                        !slashChip &&
                        jsx(kiReferenceViews().TabMenu, {
                          rows: matchingTabs,
                          tabs: availableTabs,
                          current: mentionIndex,
                          pick: pickMention,
                          focus: setSelectedMention,
                          selected: mentionedTabs,
                          query: mentionMatch.query,
                          lang: language,
                          menu: mentionList,
                          clear: () => {
                            const caret = mentionMatch.start + 1;
                            updateDraft(draft.slice(0, caret) + draft.slice(mentionMatch.end), caret);
                            requestAnimationFrame(() => {
                              editor.current?.setCaret(caret);
                              editor.current?.focus();
                            });
                          },
                        }),
                      menuItems.length > 0 &&
                        jsxs("div", {
                          ref: slashList,
                          className: "wb-command-menu",
                          role: "listbox",
                          children: [
                            kiAdd.length > 0 &&
                              jsx("div", {
                                className: "wb-command-actions ki-command-add",
                                children: kiAdd.map((e, t) => renderMenuItem(e, t)),
                              }),
                            matchingSkills.length > 0 &&
                              jsx("div", {
                                className: "wb-command-skills",
                                children: matchingSkills.map((e, t) => renderMenuItem(e, kiAdd.length + t)),
                              }),
                            commandActions.length > 0 &&
                              jsx("div", {
                                className: "wb-command-actions",
                                children: commandActions.map((e, t) =>
                                  renderMenuItem(e, kiAdd.length + matchingSkills.length + t)
                                ),
                              }),
                          ],
                        }),
                      queuedMessages.length > 0 &&
                        jsx(QueuedMessages, {
                          translate,
                          queuedMessages,
                          running,
                          chat,
                        }),
                      jsx(
                        KiResponseStatus,
                        {
                          running: running === true,
                          items: timeline,
                          lang: language,
                          dialogs: kiDialogs,
                        },
                        chatId
                      ),
                      kiDialogs?.length
                        ? jsx(KiNativeDialogBanner, {
                            dialogs: kiDialogs,
                            lang: language,
                            running: running === true,
                          })
                        : menuItems.length === 0 &&
                          matchingTabs.length === 0 &&
                          (running === true
                            ? jsx(MessageAttachments, {
                                items: timeline,
                                running: true,
                                language,
                                kiSession: chatId,
                              })
                            : jsx(KiRunSummary, {
                                items: timeline,
                                lang: language,
                              })),
                      jsxs("div", {
                        className: "wb-inputbox",
                        onDragOver: allowFileDrop,
                        onDrop: dropFiles,
                        children: [
                          jsx(KiReadingReturn, {
                            lang: language,
                          }),
                          !!mentionedTabs.length &&
                            jsx(kiReferenceViews().ReferenceReview, {
                              selected: mentionedTabs,
                              tabs: availableTabs,
                              lang: language,
                              useCurrent: (at, tab) => {
                                tabById.current.set(tab.id, tab);
                                setMentionedTabs((old) => old.map((t, j) => (j === at ? tab : t)));
                              },
                              keepLink: (at, tab) => {
                                const next = kiReferenceAsText(draft, at, tab);
                                if (!next) return;
                                tabById.current.delete(tab.id);
                                setMentionedTabs((old) => old.filter((_, j) => j !== at));
                                updateDraft(
                                  next.text,
                                  next.caret,
                                  mentionedTabs.filter((_, j) => j !== at).map((t) => t.id)
                                );
                              },
                            }),
                          attachments
                            .filter((x) => x.kiRevision)
                            .map((x) =>
                              jsx(
                                KiStagedRevision,
                                {
                                  file: x,
                                  lang: language,
                                },
                                x.id
                              )
                            ),
                          kiExtra.dialog,
                          kiDraft.notice,
                          kiQuestion &&
                            draft.trim() &&
                            jsx(
                              KiQuestionComposer,
                              {
                                item: kiQuestion,
                                lang: language,
                                text: draft,
                                change: updateDraft,
                                canAnswer: !mentionedTabs.length && !slashChip && !attachments.length,
                                canQueue:
                                  hasChat &&
                                  !modelMissing && !incompatibleFile &&
                                  !!kiDocuments.filesForSend(attachments, false),
                                queue: () => submitDraft(false, true),
                              },
                              kiQuestion.id
                            ),
                          incompatibleFile && jsx("div", {
                            className: "ki-media-note",
                            role: "status",
                            children: translate("attach.incompatible", {file:incompatibleFile.fileName || translate("attach.fileFallback")}),
                          }),
                          jsx(KiAttachmentFailures, {
                            failed: kiFailed,
                            lang: language,
                            onRemove: removeAttachment,
                            onPageImage: kiPageImage,
                            onRetry: (item) => addAttachments([item.retryFile], item.id, item.pageImage),
                            onSkip:
                              kiFailed.length &&
                              !running &&
                              hasChat &&
                              !modelMissing && !incompatibleFile &&
                              (draft.trim() || kiTray.length) &&
                              kiDocuments.filesForSend(attachments, true)
                                ? () => submitDraft(true)
                                : null,
                          }),
                          kiTray.length > 0 &&
                            jsx(AttachmentCarousel, {
                              attachments,
                              kiTray,
                              togglePinned,
                              translate,
                              panelRoot,
                              removeAttachment,
                              setImagePreview,
                              language,
                              kiPageImage,
                              nativePdf,
                            }),
                          jsxs("div", {
                            className: "wb-input-main",
                            children: [
                              jsx("span", {
                                className: "wb-input-prompt",
                                children: ">",
                              }),
                              jsx(MessageEditor, {
                                ref: editor,
                                value: draft,
                                mentions: mentionedTabs,
                                prefixChip: slashChip
                                  ? {
                                      label: commandLabel(slashChip),
                                      placeholder:
                                        slashChip.kind === "compact"
                                          ? translate("composer.compactPlaceholder")
                                          : undefined,
                                    }
                                  : null,
                                onPrefixChipRemove: removeChip,
                                disabled: !hasChat,
                                placeholder: kiQuestion
                                  ? language === "zh-CN"
                                    ? "回答问题或另行排队"
                                    : "Answer or queue a follow-up"
                                  : translate(running ? "composer.running" :
                                      selectedModel?.capabilities?.tools === false ? "composer.chatOnly" : "composer.placeholder"),
                                removeChipLabel: (e) =>
                                  translate("composer.removeTabMention", {
                                    title: e,
                                  }),
                                onChange: updateDraft,
                                onKeyDown: handleComposerKey,
                                onPasteFiles: (e) => void addAttachments(e),
                              }),
                            ],
                          }),
                          jsxs("div", {
                            className: "wb-input-bar",
                            children: [
                              jsxs("button", {
                                type: "button",
                                className:
                                  menuItems.length > 0
                                    ? "wb-icon-button ki-plus is-active wb-sk-tip-anchor"
                                    : "wb-icon-button ki-plus wb-sk-tip-anchor",
                                onClick: () => {
                                  if (menuItems.length && dismissAddedSlash()) {
                                    editor.current?.focus();
                                    return;
                                  }
                                  const r =
                                    menuItems.length > 0 && slashMatch
                                      ? replaceSlash(draft, slashMatch)
                                      : null;
                                  if (!r) {
                                    toggleCommands();
                                    return;
                                  }
                                  updateDraft(r.next, r.caret);
                                  requestAnimationFrame(() => {
                                    editor.current?.setCaret(r.caret);
                                    editor.current?.focus();
                                  });
                                },
                                "aria-label": (kiAddCopy[language] || kiAddCopy.en).plus,
                                "aria-haspopup": "listbox",
                                "aria-expanded": menuItems.length > 0,
                                disabled: !hasChat || !!slashChip,
                                children: [
                                  kiSvg("M7 2v10M2 7h10", 15),
                                  jsx("span", {
                                    className: "wb-sk-tip is-start",
                                    role: "tooltip",
                                    children: (kiAddCopy[language] || kiAddCopy.en).plus,
                                  }),
                                ],
                              }),
                              jsx("input", {
                                ref: filePicker,
                                type: "file",
                                multiple: true,
                                className: "wb-file-input",
                                onChange: chooseFiles,
                              }),
                              jsx(ApprovalMenu, {
                                approvalMenuAnchor,
                                approvalMenuOpen,
                                setApprovalMenuOpen,
                                approvalMode,
                                activeApproval,
                                language,
                                translate,
                                approvalOptions,
                                chooseApproval,
                              }),
                              jsx("span", {
                                className: "wb-input-grow",
                              }),
                              models.length > 0 &&
                                jsx(ContextMeter, {
                                  usedPercent,
                                  tone: contextTone,
                                  label: [contextLabel, draftEstimate, usageDetails, spendDetails].filter(Boolean).join(". "),
                                  details: contextTooltip,
                                  draftEstimate,
                                  usageDetails,
                                  spendDetails,
                                }),
                              jsx(KiProfileSelector, {
                                session: chatId,
                                state: kiTaskContext,
                                busy: running,
                                lang: language,
                                onOpen: kiOpenSettings,
                              }),
                              modelPicker,
                              effort && jsx(KiEffortPill, {
                                effort,
                                onPick: level => saveEffort(selectedModel, level),
                              }, kiPickerKey(selectedModel)),
                              running
                                ? jsxs("button", {
                                    type: "button",
                                    className: stopping
                                      ? "wb-stop-button wb-stop-button-pending wb-sk-tip-anchor"
                                      : "wb-stop-button wb-sk-tip-anchor",
                                    onClick: stopReply,
                                    disabled: stopping,
                                    "aria-label": translate(
                                      stopping ? "composer.stopping" : "composer.stop"
                                    ),
                                    children: [
                                      jsx("span", {
                                        className: "wb-stop-icon",
                                        "aria-hidden": true,
                                      }),
                                      jsx("span", {
                                        className: "wb-sk-tip is-end",
                                        role: "tooltip",
                                        children: translate(
                                          stopping ? "composer.stopping" : "composer.stop"
                                        ),
                                      }),
                                    ],
                                  })
                                : jsxs("button", {
                                    type: "button",
                                    className: "wb-send wb-sk-tip-anchor",
                                    onClick: () => void submitDraft(),
                                    "aria-label": translate("composer.send"),
                                    disabled:
                                      !hasChat ||
                                      modelMissing || !!incompatibleFile ||
                                      !kiDocuments.filesForSend(attachments, false) ||
                                      (draft.trim().length === 0 && attachments.length === 0 && !slashChip),
                                    children: [
                                      jsx(Ee, {
                                        className: "h-3.5 w-3.5",
                                      }),
                                      jsx("span", {
                                        className: "wb-sk-tip is-end",
                                        role: "tooltip",
                                        children: translate("composer.send"),
                                      }),
                                    ],
                                  }),
                            ],
                          }),
                        ],
                      }),
                    ],
                  }),
            ],
          }),
        ],
      }),
      route.kind === "composer" &&
        openTool !== undefined &&
        jsx(ChildConversation, {
          item: openTool,
          parentItems: timeline,
          language,
          onClose: () => setOpenToolId(null),
          onResolvePermission: chat.resolvePermission,
          onResolveHandoff: chat.resolveHandoff,
        }),
      route.kind === "history" &&
        jsx(Un, {
          language,
          currentChatId: chatId,
          composer: kiDraft,
          onOpen: selectHistoryEntry,
          onClose: () => setHistoryOpen(false),
        }),
      route.kind === "settings" &&
        jsx(KiSettingsPage, {
          session: chatId,
          ...kiSettingsRoute,
          language,
          onLanguageChange: changeLanguage,
          theme,
          onThemeChange: changeTheme,
          zoom,
          onZoomChange: changeZoom,
          onClose: closeSettings,
        }),
      jsx(RecordingDialog, {
        open: route.kind === "recorder",
        mode: route.kind === "recorder" ? route.mode : "loading",
        onClose: closeSettings,
        session: chatId,
        selection: modelSelection,
        busy: running,
        onSaved: refreshWorkflows,
        onCreated: () => {
          showComposerNotice(translate("notice.skillSaved"));
          if (draft.trim().length === 0) {
            updateDraft("/");
            requestAnimationFrame(() => editor.current?.focus());
          }
        },
        language,
        onOpenSettings: showSettings,
        openWorkflow,
        onDetailChange: (e) =>
          setManualRoute(
            e
              ? {
                  kind: "workflow",
                  workflowId: e.id,
                }
              : {
                  kind: "composer",
                }
          ),
        onRunWorkflow: (e, t, n) => {
          closeSettings();
          chat.runWorkflow(e, t, n);
        },
      }),
      jsx(SkillDialog, {
        open: activeSkill !== null,
        skill: activeSkill,
        onClose: () => setActiveSkillId(null),
        language,
      }),
      imagePreview !== null &&
        jsx(ImageViewer, {
          src: imagePreview,
          language,
          onClose: () => setImagePreview(null),
        }),
      newTaskDialog !== null &&
        jsx(ConfirmDialog, {
          portalTarget: panelRoot.current,
          title: translate(pendingHistoryEntry === null ? "newTask.title" : "history.openTitle"),
          description: translate(
            newTaskDialog === "running" ? "newTask.runningBody" : "newTask.discardBody"
          ),
          cancelLabel: translate("newTask.continue"),
          confirmLabel: translate(pendingHistoryEntry === null ? "newTask.start" : "history.openConfirm"),
          onCancel: () => {
            setNewTaskDialog(null);
            setPendingHistoryEntry(null);
          },
          onConfirm: confirmNewTask,
        }),
      pendingModel !== null &&
        jsx(ConfirmDialog, {
          portalTarget: panelRoot.current,
          title: translate("modelSwitch.title"),
          description: translate(
            modelSwitchAction === "confirm-running" ? "modelSwitch.runningBody" : "modelSwitch.discardBody",
            {
              model: pendingModel.label,
            }
          ),
          cancelLabel: translate("newTask.continue"),
          confirmLabel: translate("modelSwitch.confirm"),
          onCancel: () => setPendingModel(null),
          onConfirm: confirmModel,
        }),
      confirmFullAccess &&
        jsx(ConfirmDialog, {
          portalTarget: panelRoot.current,
          title: translate("approval.fullConfirmTitle"),
          description:
            translate("approval.fullConfirmBody") +
            (language === "en"
              ? ` When local computer access is enabled, local commands, file operations and local MCP tools also run without approval prompts. Custom tool rules still apply.`
              : " 启用本机访问后，本机命令、文件操作和本机 MCP 工具也会直接执行，无需逐次批准。"),
          cancelLabel: translate("common.cancel"),
          confirmLabel: translate("approval.fullConfirmEnable"),
          onCancel: () => setConfirmFullAccess(false),
          onConfirm: enableFullAccess,
        }),
      toast !== null &&
        jsx(Toast, {
          type: toast.type,
          message: toast.message,
          restartKey: toast.seq,
          onClosed: () => setToast(null),
        }),
      zoomToast !== null &&
        jsx(Toast, {
          type: "info",
          message: translate("toast.zoom", {
            value: formatZoom(zoomToast.zoom),
          }),
          restartKey: zoomToast.seq,
          onClosed: () => setZoomToast(null),
        }),
      jsx("div", {
        className: "wb-fx-grain",
      }),
      jsx("div", {
        className: "wb-fx-scan",
      }),
    ],
  });
}
