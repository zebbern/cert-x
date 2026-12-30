// Keep short explanations beside their controls. Native popovers escape
// the card's clipping and dismiss on Escape or an outside click.
const topics = {
  rules: {
    en: ["About tool rules", "Default follows your approval mode. Individual rules override their group. Always ask still prompts in Full access. Disabled tools are hidden and blocked. Local access and controller authorization are separate. Allowed commands can still use files."],
    zh: ["工具规则说明", "默认遵循审批模式。单个工具的规则优先于分组默认值。完全访问模式下，“始终询问”仍会提示。已禁用的工具会被隐藏并阻止运行。本机访问和控制器需单独授权。允许的命令仍可操作文件。"],
  },
  csp: {
    en: ["About CSP", "Removes CSP response headers for this tab and origin. Reload after changing it. Page meta policies and service workers may still apply. Resets when you leave this origin or close the browser."],
    zh: ["关于 CSP", "仅移除当前标签页中此来源的 CSP 响应头。更改后请重新加载。页面元数据策略和服务工作线程仍可能生效。离开此来源或关闭浏览器后重置。"],
  },
  local: {
    en: ["About local access", "Local tools use your operating system account. In Full access, they run without asking unless a tool rule requires approval."],
    zh: ["本机访问说明", "本机工具使用你的系统账户权限。完全访问模式下，除非工具规则要求审批，否则会直接运行。"],
  },
  jobs: {
    en: ["About background jobs", "Commands can keep running between messages. Disconnecting the browser or host stops them. Each job retains the latest 1 MiB of output."],
    zh: ["后台任务说明", "消息之间命令可继续运行。浏览器或本机服务断开时任务会停止。每个任务保留最新的 1 MiB 输出。"],
  },
  controller: {
    en: ["About browser control", "Start a WebBridge companion to connect an external app. cert-x works without one. Authorization trusts the address. Tool rules still apply. Disconnecting revokes access, but a running action may finish."],
    zh: ["浏览器控制说明", "如需连接外部应用，请先启动 WebBridge。cert-x 也可独立运行。授权针对地址，工具规则仍然生效。断开后将撤销访问，已开始的操作可能继续完成。"],
  },
};

let nextId = 0;
export function helpButton(topic) {
  return infoButton(...topics[topic][document.documentElement.lang === "zh-CN" ? "zh" : "en"]);
}

export function infoButton(label, text) {
  const wrapper = document.createElement("span");
  const button = document.createElement("button");
  const tip = document.createElement("span");
  wrapper.className = "setting-help";
  button.type = "button";
  button.className = "info-button";
  button.setAttribute("aria-label", label);
  tip.id = "setting-tip-" + ++nextId;
  tip.className = "setting-tip";
  tip.popover = "auto";
  tip.setAttribute("role", "tooltip");
  tip.textContent = text;
  button.setAttribute("aria-describedby", tip.id);
  wrapper.append(button, tip);

  let pinned = false;
  const visible = () => tip.matches(":popover-open");
  function position() {
    const rect = button.getBoundingClientRect();
    if (rect.bottom <= 0 || rect.top >= innerHeight) {
      if (visible()) tip.hidePopover();
      return;
    }
    const margin = 8;
    const above = rect.top - margin;
    const below = innerHeight - rect.bottom - margin;
    tip.style.maxHeight = Math.max(above, below) + "px";
    const left = rect.left + (rect.width - tip.offsetWidth) / 2;
    tip.style.left = Math.max(margin, Math.min(left, document.documentElement.clientWidth - tip.offsetWidth - margin)) + "px";
    tip.style.top = (below >= tip.offsetHeight || below >= above ? rect.bottom : rect.top - tip.offsetHeight) + "px";
  }
  function show() {
    if (!visible()) {
      pinned = false;
      tip.showPopover();
      position();
    }
  }
  button.onfocus = () => { if (button.matches(":focus-visible")) show(); };
  button.onpointerenter = event => { if (event.pointerType !== "touch") show(); };
  wrapper.onpointerleave = () => {
    if (visible() && !pinned && !button.matches(":focus-visible")) tip.hidePopover();
  };
  button.onclick = () => {
    if (visible() && pinned) tip.hidePopover();
    else { show(); pinned = true; }
  };
  const dismiss = () => { if (visible()) tip.hidePopover(); };
  const dismissOutside = event => { if (!wrapper.contains(event.target)) dismiss(); };
  button.onblur = dismiss;
  tip.onbeforetoggle = event => {
    const listen = event.newState === "open" ? "addEventListener" : "removeEventListener";
    window[listen]("focusin", dismissOutside);
    window[listen]("input", dismissOutside);
    window[listen]("resize", position);
    window[listen]("scroll", position, true);
  };
  return wrapper;
}
