// The standalone page imports this module. The panel build embeds the same directory.
export const kiSettingsDirectory = {
  sections: [
    { id: "models", panel: "models-panel", group: "agent", en: "Models", zh: "模型",
      icon: "M8 3h8v3h3v12H5V6h3V3ZM8 9h8v6H8V9Z" },
    { id: "profiles", panel: "profiles-section", group: "agent", en: "Profiles", zh: "配置文件",
      icon: "M4 6h16M4 12h16M4 18h16M8 3v6M16 9v6M10 15v6" },
    { id: "workspaces", panel: "workspaces-section", group: "agent", en: "Workspaces", zh: "工作区",
      icon: "M3 6h7l2 2h9v12H3V6Z" },
    { id: "tools", panel: "permissions-section", group: "agent", en: "Tools & permissions", zh: "工具与权限",
      icon: "M12 3l8 3v6c0 5-8 9-8 9S4 17 4 12V6l8-3ZM8 12l3 3 5-6" },
    { id: "security", panel: "security-section", group: "agent", en: "Security testing", zh: "安全测试",
      aliases: ["ptk", "dast", "authz"], icon: "M12 3l8 3v6c0 5-8 9-8 9S4 17 4 12V6l8-3ZM8 12h8M12 8v8" },
    { id: "mcp", panel: "mcp", group: "connections", en: "MCP servers", zh: "MCP 服务器",
      icon: "M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2" },
    { id: "local", panel: "native-section", group: "connections", en: "Local computer", zh: "本机",
      icon: "M3 4h18v13H3V4ZM8 21h8M12 17v4" },
    { id: "browser", panel: "browser-section", group: "connections", en: "Browser control", zh: "浏览器控制",
      icon: "M3 4h18v16H3V4ZM3 9h18M6 6.5h.01M9 6.5h.01M10 12l5 3-3 1-1 3-1-7Z" },
    { id: "health", panel: "health-section", group: "connections", en: "Capability health", zh: "功能状态",
      icon: "M3 12h4l3-7 4 14 3-7h4" },
  ],
  find(id) {
    return this.sections.find(item => item.id === id || item.aliases?.includes(id));
  },
  browserStatus(state, lang) {
    const zh = lang === "zh-CN";
    if (state === undefined) return zh ? "正在检查…" : "Checking…";
    if (typeof state?.connected !== "boolean") return zh ? "状态不可用" : "Status unavailable";
    if (state.connected) return zh ? "已连接" : "Connected";
    if (state.state === "connecting") return zh ? "正在连接…" : "Connecting…";
    return zh ? "未连接" : "Not connected";
  },
  title(id, lang) {
    if (id === "authz") return lang === "zh-CN" ? "比较账号" : "Compare accounts";
    const item = this.find(id);
    return lang === "zh-CN" ? item.zh : item.en;
  },
};
