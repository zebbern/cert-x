function draftFileBudget(files, nativePdf) {
  let draft = 0, media = 0;
  for (const file of files) {
    if (file.status !== "ready") continue;
    const mime = file.kind === "file" && mediaType(file.fileName,file.mimeType);
    if (file.kind === "image") media += mediaTokens("image",file.media);
    else if (mime) media += mediaTokens(mime.split("/")[0],file.media);
    else if (nativePdf && (file.kiPdf || file.nativePdf)) media += mediaTokens("file",file.media,file.text);
    else {
      draft += textTokens(file.text ?? "");
      if (file.context && file.context.trim() !== file.text?.trim()) draft += textTokens(file.context);
    }
  }
  return {draft,media};
}

function useContextPreview({chatId, model, revision, skills, running, draft, mentionedTabs, attachments, nativePdf}) {
  const [overhead,setOverhead] = React.useState(null);
  const textOnly = model?.capabilities?.tools === false;
  const files = React.useMemo(()=>draftFileBudget(attachments,nativePdf),[attachments,nativePdf]);
  const text = React.useMemo(()=>textTokens(referenceText(withoutMentions(draft.trim()),mentionedTabs)),[draft,mentionedTabs]);
  const pending = !!(text || files.draft || files.media);
  // File parsing and keystrokes never fetch a catalog or estimate remotely.
  React.useEffect(()=>{
    if (!chatId || !pending || running) return;
    let live = true;
    function refresh() {
      KiContextRequest("estimate",{session:chatId,textOnly}).then(value=>{
        if (live) setOverhead({chatId,textOnly,revision,value});
      }).catch(()=>{ if (live) setOverhead(null); });
    }
    function changed(changes, area) {
      if (area === "local" && (changes.ki_tool_permissions || changes.ki_native_settings || changes.ki_mcp_servers)) refresh();
    }
    refresh();
    chrome.storage.onChanged.addListener(changed);
    return ()=>{live=false;chrome.storage.onChanged.removeListener(changed);};
  },[chatId,pending,running,revision,skills,textOnly]);
  if (!pending) return null;
  const current = overhead?.chatId === chatId && overhead.textOnly === textOnly && overhead.revision === revision;
  return {...(current && overhead.value),draft:files.draft + text,media:files.media};
}

function reportedCost(amount, priced, requests, language) {
  const currency = amount.toLocaleString(language,{style:"currency",currency:"USD",maximumFractionDigits:10});
  return currency + (priced < requests ? ` (${priced}/${requests})` : "");
}

function chatSpendDetails(spend, language) {
  if (!spend?.priced) return "";
  const zh = language === "zh-CN";
  const lines = [(zh ? "会话合计" : "Conversation") + " · " +
    reportedCost(spend.cost, spend.priced, spend.requests, language)];
  if (spend.summariesPriced) lines.push((zh ? "其中摘要" : "Summaries") + " · " +
    reportedCost(spend.summaryCost, spend.summariesPriced, spend.summaries, language));
  return lines.join("\n");
}

function replyDetails(receipt, language) {
  if (!receipt) return "";
  const {counts, model, requests, priced} = receipt;
  const zh = language === "zh-CN";
  const format = number => number.toLocaleString(language);
  const lines = [zh ? `上次回复 · ${requests} 次请求` : `Last reply · ${requests} request${requests > 1 ? "s" : ""}`, model];
  if (counts.inputCacheRead) lines.push(format(counts.inputCacheRead) + (zh ? " 个缓存令牌" : " cached tokens"));
  if (counts.inputCacheCreation) lines.push(format(counts.inputCacheCreation) + (zh ? " 个写入缓存的令牌" : " tokens written to cache"));
  if (counts.reasoningTokens !== undefined) lines.push(format(counts.reasoningTokens) + (zh ? " 个推理令牌" : " reasoning tokens"));
  if (priced) {
    lines.push((zh ? "已报告费用 " : "Reported cost ") + reportedCost(counts.cost, priced, requests, language));
  }
  return lines.filter(Boolean).join("\n");
}

function contextIndicator(modelSelection, contextUsage, translate, preview, language) {
  const contextSize =
    modelSelection?.maxContextTokens && modelSelection.maxContextTokens > 0
      ? modelSelection.maxContextTokens
      : modelSelection ? 0 : contextUsage.maxTokens;
  const measured = modelSelection && contextUsage.receiptSource === contextSource(modelSelection);
  const usedTokens = Math.max(0, measured ? contextUsage.tokens : contextUsage.historyTokens ?? contextUsage.tokens);
  const current = contextSize > 0 ? percentOf(clampRatio(usedTokens / contextSize)) : null;
  const inputs = measured ? {history:usedTokens,draft:preview?.draft,media:preview?.media}
    : {history:contextUsage.historyTokens ?? usedTokens,...preview};
  const budget = requestBudget(inputs,
    contextSize,modelSelection?.capabilities?.maxOutputTokens);
  const usedPercent = preview && contextSize > 0 ? percentOf(clampRatio(budget.input / contextSize)) : current;
  const format = value => value.toLocaleString(language);
  const contextTooltip =
    current === null
      ? translate("composer.contextUnknownTitle")
      : usedTokens > 0
        ? translate(measured ? "composer.contextDetail" : "composer.estimatedHistory", {
            percent: current,
            used: format(usedTokens),
            total: format(contextSize),
          })
        : translate("composer.contextTitle", {
            percent: current,
          });
  const contextTone =
    usedPercent === null
      ? "unknown"
      : budget.nearLimit || usedPercent === 100
        ? "critical"
        : usedPercent >= 70
          ? "warn"
          : "ok";
  const lines = [];
  if (preview) {
    const count = format(budget.input);
    lines.push(contextSize > 0
      ? translate("composer.projected",{percent:percentOf(budget.input/contextSize),count,total:format(contextSize)})
      : translate("composer.projectedUnknown",{count}));
    if (contextSize && budget.input > contextSize)
      lines.push(translate("composer.overWindow",{count:format(budget.input-contextSize)}));
    else if (budget.nearLimit) lines.push(translate("composer.lowRoom"));
    if (preview.media) lines.push(translate("composer.draftMedia",{count:format(preview.media)}));
    if (!measured && preview.instructions) lines.push(translate("composer.overhead",{count:format(preview.instructions+preview.tools)}));
  }
  const contextLabel = current === null ? translate("composer.contextUnknown") : contextTooltip;
  return {
    usedPercent,
    contextTone,
    contextLabel,
    contextTooltip,
    draftEstimate:lines.join("\n"),
  };
}
function AttachmentCarousel({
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
}) {
  const attachmentStrip = React.useRef(null);
  const lastAttachmentCount = React.useRef(0);
  const [scrollEdges, setScrollEdges] = React.useState({
    left: false,
    right: false,
  });
  const updateScrollEdges = React.useCallback(() => {
    const e = attachmentStrip.current;
    const t = e ? e.scrollLeft > 1 : false;
    const n = e ? e.scrollLeft < e.scrollWidth - e.clientWidth - 1 : false;
    setScrollEdges((e) =>
      e.left === t && e.right === n
        ? e
        : {
            left: t,
            right: n,
          }
    );
  }, []);
  React.useEffect(() => {
    const e = attachmentStrip.current;
    if (e && attachments.length > lastAttachmentCount.current) {
      e.scrollLeft = e.scrollWidth;
    }
    lastAttachmentCount.current = attachments.length;
    updateScrollEdges();
    if (!e) return;
    const t = new ResizeObserver(updateScrollEdges);
    t.observe(e);
    return () => t.disconnect();
  }, [attachments.length, updateScrollEdges]);
  const scrollAttachments = React.useCallback((e) => {
    const t = attachmentStrip.current;
    if (t) {
      t.scrollBy({
        left: e * Math.max(t.clientWidth - 72, 72),
        behavior: "smooth",
      });
    }
  }, []);
  return jsxs("div", {
    className: "wb-att-carousel",
    children: [
      jsx("div", {
        className: "wb-att-tray",
        ref: attachmentStrip,
        onScroll: updateScrollEdges,
        children: kiTray.map((e) =>
          e.kind === "selection" && e.status !== "parsing"
            ? jsx(
                TextPreview,
                {
                  text: e.text ?? "",
                  sourceLabel: kiReferencePath(e.source) || referenceDomain(e.source),
                  favIconUrl: e.source?.favIconUrl,
                  pinned: e.pinned === true,
                  onTogglePin: () => togglePinned(e.id),
                  pinLabel: translate("composer.pinSelection"),
                  tipTarget: panelRoot.current,
                  onRemove: () => removeAttachment(e.id),
                  removeLabel: translate("composer.removeAttachment"),
                },
                e.id
              )
            : e.kind === "image" && e.imageUrl
              ? jsx(
                  AttachmentImage,
                  {
                    imageUrl: e.imageUrl,
                    fileName: e.fileName,
                    parsing: e.status === "parsing",
                    onPreview: () => setImagePreview(e.imageUrl ?? null),
                    previewLabel: translate("composer.preview", {
                      file: e.fileName ?? translate("composer.previewImage"),
                    }),
                    onRemove: () => removeAttachment(e.id),
                    removeLabel: translate("composer.removeAttachment"),
                  },
                  e.id
                )
              : jsx(
                  AttachmentFile,
                  {
                    fileName: e.fileName ?? translate("attach.fileFallback"),
                    fileSize: e.fileSize,
                    parsing: e.status === "parsing",
                    kiReview:
                      e.kiPdf &&
                      jsx(KiPdfReview, {
                        item: e,
                        lang: language,
                        nativePdf,
                        onPageImage: kiPageImage,
                      }),
                    parsingText: e.kiProgress
                      ? kiPdfProgress(e.kiProgress, language)
                      : translate("attach.parsing"),
                    onRemove: () => removeAttachment(e.id),
                    removeLabel: translate("composer.removeAttachment"),
                  },
                  e.id
                )
        ),
      }),
      scrollEdges.left &&
        jsx("div", {
          className: "wb-att-nav is-left",
          children: jsx("button", {
            type: "button",
            className: "wb-att-nav-btn",
            onClick: () => scrollAttachments(-1),
            "aria-label": translate("composer.trayScrollLeft"),
            children: jsx(Me, {
              className: "h-4 w-4",
              "aria-hidden": true,
            }),
          }),
        }),
      scrollEdges.right &&
        jsx("div", {
          className: "wb-att-nav is-right",
          children: jsx("button", {
            type: "button",
            className: "wb-att-nav-btn",
            onClick: () => scrollAttachments(1),
            "aria-label": translate("composer.trayScrollRight"),
            children: jsx(Ne, {
              className: "h-4 w-4",
              "aria-hidden": true,
            }),
          }),
        }),
    ],
  });
}
function QueuedMessages({ translate, queuedMessages, running, chat }) {
  return jsxs("div", {
    className: "wb-queue",
    "aria-label": translate("queue.aria"),
    children: [
      jsxs("div", {
        className: "wb-queue-head",
        children: [
          running && translate("queue.label"),
          running && " · ",
          jsx("b", {
            children: translate("queue.pending", {
              count: queuedMessages.length,
            }),
          }),
          !running && jsx("button",{
            type:"button",className:"wb-btn wb-btn--secondary wb-btn--26",
            onClick:()=>chat.resumeQueue(queuedMessages[0].id),
            children:translate("queue.resume"),
          }),
        ],
      }),
      jsx("div", {
        className: "wb-queue-list",
        children: queuedMessages.map((e, t) =>
          jsx(
            "div",
            {
              className: "wb-queue-row",
              style: {
                "--wb-queue-depth": t,
              },
              children: jsxs("span", {
                className: "wb-queue-bubble",
                children: [
                  jsxs("span", {
                    className: "wb-queue-body",
                    children: [
                      jsx("span", {
                        className: "wb-queue-text",
                        title: e.text,
                        children: e.text,
                      }),
                      (e.attachments?.length ?? 0) > 0 &&
                        jsx("span", {
                          className: "wb-queue-att",
                          children: translate("queue.attachments", {
                            count: e.attachments?.length ?? 0,
                          }),
                        }),
                    ],
                  }),
                  jsx("button", {
                    type: "button",
                    className: "wb-queue-icon wb-queue-icon--delete",
                    "aria-label": translate("queue.delete"),
                    onClick: () => chat.queueRemove(e.id),
                    children: jsx(dt, {
                      size: 13,
                      "aria-hidden": true,
                    }),
                  }),
                ],
              }),
            },
            e.id
          )
        ),
      }),
    ],
  });
}
function ApprovalMenu({
  approvalMenuAnchor,
  approvalMenuOpen,
  setApprovalMenuOpen,
  approvalMode,
  activeApproval,
  language,
  translate,
  approvalOptions,
  chooseApproval,
}) {
  return jsxs("div", {
    ref: approvalMenuAnchor,
    className: "wb-pop-anchor",
    children: [
      jsxs("button", {
        type: "button",
        "aria-haspopup": "menu",
        "aria-expanded": approvalMenuOpen,
        onClick: () => setApprovalMenuOpen((e) => !e),
        className:
          approvalMode === "full_access"
            ? "wb-mode-toggle wb-mode-toggle-hot wb-approval-toggle wb-sk-tip-anchor"
            : "wb-mode-toggle wb-approval-toggle wb-sk-tip-anchor",
        children: [
          jsx("span", {
            className:
              approvalMode === "full_access"
                ? "wb-composer-glyph wb-composer-glyph--authority"
                : "wb-composer-glyph wb-composer-glyph--safe",
            "aria-hidden": true,
          }),
          jsx("span", {
            className: "wb-approval-label",
            children: jsxs(Fragment, {
              children: [
                activeApproval.label,
                jsx(KiPolicyIndicator, {
                  lang: language,
                }),
              ],
            }),
          }),
          jsx(je, {
            className: "h-3.5 w-3.5 wb-approval-chevron",
            "aria-hidden": true,
          }),
          jsx("span", {
            className: "wb-sk-tip is-start wb-approval-tip",
            "aria-hidden": true,
            children: translate("approval.tip", {
              mode: activeApproval.label,
            }),
          }),
        ],
      }),
      approvalMenuOpen &&
        jsx("div", {
          role: "menu",
          className: "wb-popover wb-approval-popover",
          children: approvalOptions.map((e) => {
            const t = e.mode === approvalMode;
            return jsxs(
              "button",
              {
                type: "button",
                role: "menuitemradio",
                "aria-checked": t,
                onClick: () => chooseApproval(e.mode),
                className: t ? "wb-pop-item selected" : "wb-pop-item",
                children: [
                  jsx(ApprovalIcon, {
                    mode: e.mode,
                    className: "mt-0.5 h-4 w-4 shrink-0",
                  }),
                  jsxs("span", {
                    className: "wb-pop-copy",
                    children: [
                      jsx("span", {
                        className: "wb-pop-title",
                        children: e.label,
                      }),
                      jsx("span", {
                        className: "wb-pop-desc",
                        children: e.description,
                      }),
                    ],
                  }),
                  t &&
                    jsx(Nt, {
                      className: "mt-1 h-4 w-4 shrink-0 wb-pop-check",
                      "aria-hidden": true,
                    }),
                ],
              },
              e.mode
            );
          }),
        }),
    ],
  });
}
