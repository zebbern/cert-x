// Only the panel adapter knows the host composer’s file and translation hooks.
function kiAddFiles(files, retryId, state) {
  return kiDocuments.addFiles(files, retryId, state, {
    newId: OF, isImage: wF, original: AF, describe: mI,
    parse: (file, read) => MF(file, undefined, read),
    overLimit: (lang, max) => f(lang, "notice.maxAttachments", { max }),
  });
}

function KiAttachmentFailures({ failed, onRemove, onRetry, onSkip, lang, onPageImage }) {
  if (!failed.length) return null;
  const zh = lang === "zh-CN", retry = f(lang, "common.retry"), remove = f(lang, "composer.removeAttachment");
  return (0, A.jsxs)("div", { className: "ki-attachment-failures", children: [
    (0, A.jsx)("ul", { "aria-live": "polite", children: failed.map(item => {
      const name = item.fileName;
      const saved = typeof item.error === "string" ? item.error : item.error?.[lang];
      const reason = saved || (zh ? "无法恢复文件内容，请重新添加文件。" : "Couldn’t restore the file. Add it again.");
      return (0, A.jsxs)("li", { children: [
        (0, A.jsxs)("span", { children: [
          !reason.includes(name) && (0, A.jsx)("strong", { children: name }), reason,
          item.kiPdf && A.jsx(KiPdfReview, { item, lang, onPageImage }),
        ] }),
        item.retryFile && (0, A.jsx)("button", { type: "button", "aria-label": retry + " " + name, onClick: () => onRetry(item), children: retry }),
        (0, A.jsx)("button", { type: "button", "aria-label": remove + " " + name, onClick: () => onRemove(item.id), children: zh ? "移除" : "Remove" }),
      ] }, item.id);
    }) }),
    onSkip && (0, A.jsx)("button", { type: "button", onClick: onSkip, children: zh ? "跳过失败的文件并发送" : "Send without failed files" }),
  ] });
}
