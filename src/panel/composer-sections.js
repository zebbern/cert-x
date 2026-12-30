function contextIndicator(modelSelection, contextUsage, translate) {
  const contextSize =
    modelSelection?.maxContextTokens && modelSelection.maxContextTokens > 0
      ? modelSelection.maxContextTokens
      : contextUsage.maxTokens;
  const usedTokens = Math.max(0, contextUsage.tokens);
  const usedPercent = contextSize > 0 ? percentOf(clampRatio(usedTokens / contextSize)) : null;
  const remainingPercent = usedPercent === null ? null : 100 - usedPercent;
  const usedLabel = formatTokens(usedTokens);
  const limitLabel = formatTokens(contextSize);
  const contextTooltip =
    usedPercent === null
      ? translate("composer.contextUnknownTitle")
      : usedLabel && limitLabel
        ? translate("composer.contextDetail", {
            percent: usedPercent,
            used: usedLabel,
            total: limitLabel,
          })
        : translate("composer.contextTitle", {
            percent: usedPercent,
          });
  const contextTone =
    remainingPercent === null
      ? "unknown"
      : remainingPercent <= 15
        ? "critical"
        : remainingPercent <= 30
          ? "warn"
          : "ok";
  const contextLabel = usedPercent === null ? translate("composer.contextUnknown") : contextTooltip;
  return {
    usedPercent,
    contextTone,
    contextLabel,
    contextTooltip,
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
function QueuedMessages({ translate, queuedMessages, chat }) {
  return jsxs("div", {
    className: "wb-queue",
    "aria-label": translate("queue.aria"),
    children: [
      jsxs("div", {
        className: "wb-queue-head",
        children: [
          translate("queue.label"),
          " · ",
          jsx("b", {
            children: translate("queue.pending", {
              count: queuedMessages.length,
            }),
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
