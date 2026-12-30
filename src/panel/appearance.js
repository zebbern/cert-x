function Sk({ icon: e, label: t, checked: n, disabled: r, onChange: i }) {
  return jsxs("div", {
    className: "wb-set-row wb-set-togglerow",
    children: [
      jsx(e, {
        className: "wb-set-row-icon",
        "aria-hidden": true,
      }),
      jsx("span", {
        className: "wb-set-row-label",
        children: t,
      }),
      jsx(PO, {
        size: "sm",
        checked: n,
        disabled: r,
        onChange: i,
        "aria-label": t,
      }),
    ],
  });
}
function approvalModes(e) {
  return [
    {
      mode: "approve_for_me",
      label: translateMessage(e, "approval.risk"),
      description: translateMessage(e, "approval.riskDesc"),
    },
    {
      mode: "full_access",
      label: translateMessage(e, "approval.full"),
      description:
        translateMessage(e, "approval.fullDesc") +
        (e === "en"
          ? " Also applies to local computer tools when enabled. Tool rules still apply."
          : " 启用本机工具后也适用于本机操作。"),
    },
  ];
}
function ApprovalIcon({ mode: e, className: t }) {
  return jsx(e === "full_access" ? Tt : wt, {
    className: t,
    "aria-hidden": true,
  });
}
function clampRatio(e) {
  return Math.min(1, Math.max(0, e ?? 0));
}
function percentOf(e) {
  return Math.max(0, Math.ceil(e * 100 - 1e-6));
}
function formatTokens(e) {
  if (typeof e != "number" || !Number.isFinite(e) || e <= 0) return "";
  const t = 1e6;
  if (e >= t) {
    const n = e / t;
    const r = Math.round(n * 10) / 10;
    return `${Number.isInteger(r) ? r.toFixed(0) : r}M`;
  }
  return `${Math.max(1, Math.round(e / 1024))}k`;
}
function cssZoom(element) {
  return element.currentCSSZoom || 1;
}
var quotaThreshold = 0.9;
function isQuotaError(e) {
  const t = e instanceof Error ? e.message : String(e);
  return /quota/i.test(t);
}
var storageFull = false;
var quotaListener = null;
function reportQuota() {
  if (!storageFull) {
    storageFull = true;
    quotaListener?.(true);
  }
}
function checkQuota(e) {
  if (isQuotaError(e) && (reportQuota(), !quotaListener))
    try {
      chrome.runtime
        .sendMessage({
          type: "STORAGE_QUOTA_REPORT",
        })
        .catch(() => undefined);
    } catch {}
}
