// A renderer may throw before producing any DOM. Keep the rest of the chat,
// including the composer and turn selector, mounted while this row retries.
const KiReplyStreaming = _.createContext(false);

class KiReplyBoundary extends _.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    const { item, lang, children } = this.props;
    if (!this.state.failed) return item.kind === "assistant"
      ? A.jsx(KiReplyStreaming.Provider, { value: !!item.streaming, children }) : children;
    const raw = item.text ?? JSON.stringify(item.args, null, 2) ?? "";
    const zh = lang === "zh-CN";
    return A.jsxs("div", { className: "ki-render-fallback", children: [
      A.jsx("span", { role: "alert", children: zh ? "无法显示格式，已保留原文。" : "Formatting failed. Showing the original text." }),
      A.jsx("button", { type: "button", onClick: () => this.setState({ failed: false }),
        children: zh ? "重试" : "Try again" }),
      A.jsx("pre", { dir: "auto", children: raw }),
    ] });
  }
}
