// Each settings document owns its draft. The outer panel only asks if it can leave.
let current, asking = false;
const zh = () => document.documentElement.lang === "zh-CN";

function askToLeave(valid) {
  const dialog = document.createElement("dialog");
  dialog.className = "draft-confirm";
  const title = document.createElement("h2");
  title.id = "draft-title";
  title.textContent = zh() ? "有未保存的更改" : "Unsaved changes";
  dialog.setAttribute("aria-labelledby", title.id);
  const text = document.createElement("p");
  text.id = "draft-note";
  text.textContent = zh() ? "离开后将丢失此处的更改。" : "Leaving without saving will discard your edits.";
  dialog.setAttribute("aria-describedby", text.id);
  const actions = document.createElement("div");
  actions.className = "form-actions";
  function action(value, label, className = "") {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.className = className;
    button.onclick = () => dialog.close(value);
    actions.append(button);
  }
  action("keep", zh() ? "继续编辑" : "Keep editing");
  action("discard", zh() ? "放弃更改" : "Discard changes", "danger");
  if (valid) action("save", zh() ? "保存" : "Save", "primary");
  dialog.append(title, text, actions);
  document.body.append(dialog);
  return new Promise(resolve => {
    dialog.onclose = () => { dialog.remove(); resolve(dialog.returnValue); };
    dialog.showModal();
  });
}

window.confirmSettingsLeave = async () => {
  const editor = current;
  if (!editor) return true;
  if (asking || editor.saving() || document.querySelector("dialog:modal")) return false;
  if (!editor.dirty()) return true;
  asking = true;
  try {
    const choice = await askToLeave(editor.canSave());
    if (current !== editor) return false;
    if (choice === "save") return editor.submit();
    if (choice !== "discard") return false;
    editor.cancel();
    return true;
  } finally { asking = false; }
};

window.addEventListener("beforeunload", event => {
  if (current?.dirty() || current?.saving()) event.preventDefault();
});

export function confirmRemoval({ actions, add, question, yes, no, remove }) {
  const original = [...actions.children];
  const prompt = document.createElement("span");
  prompt.className = "hint";
  prompt.textContent = question;
  const accept = document.createElement("button"), keep = document.createElement("button");
  accept.type = keep.type = "button";
  accept.className = "danger";
  accept.textContent = yes;
  keep.textContent = no;
  const list = actions.closest(".list");
  keep.onclick = () => {
    actions.replaceChildren(...original);
    actions.querySelector(".danger").focus();
  };
  accept.onclick = async () => {
    add.disabled = accept.disabled = keep.disabled = list.inert = true;
    try {
      await remove();
    } catch (error) {
      prompt.className = "error";
      prompt.setAttribute("role", "alert");
      prompt.textContent = (zh() ? "移除失败。请重试。 " : "Could not remove. Try again. ") + error.message;
    } finally {
      add.disabled = accept.disabled = keep.disabled = list.inert = false;
      (keep.isConnected ? keep : add).focus();
    }
  };
  actions.replaceChildren(prompt, accept, keep);
  keep.focus();
}

export function draftEditor(form, { read, valid, save, cancel, clearFeedback }) {
  let initial, revision = 0;
  // Test results belong to the form that requested them, even after Cancel and reopen.
  function invalidateFeedback() {
    revision++;
    clearFeedback?.();
  }
  const snapshot = () => JSON.stringify(read());
  const submitButton = () => form.querySelector('[type="submit"]');
  const editor = {
    cancel, submit,
    saving: () => form.inert,
    canSave: () => !submitButton().disabled && valid(false),
    dirty: () => initial !== snapshot(),
  };
  function close() {
    if (current === editor) current = null;
    initial = undefined;
    invalidateFeedback();
    form.querySelector(".draft-error")?.remove();
  }
  async function submit() {
    if (current !== editor || form.inert || submitButton().disabled) return false;
    form.querySelector(".draft-error")?.remove();
    if (!valid(true)) return false;
    const button = submitButton();
    const label = button.textContent;
    button.textContent = zh() ? "正在保存…" : "Saving…";
    button.disabled = form.inert = true;
    form.setAttribute("aria-busy", "true");
    try {
      // Successful saves close the editor. A failed validation or write keeps it open.
      await save();
      return current !== editor;
    } catch (error) {
      const alert = document.createElement("p");
      alert.className = "error draft-error";
      alert.setAttribute("role", "alert");
      alert.tabIndex = -1;
      alert.textContent = (zh() ? "保存失败。请重试。 " : "Could not save. Try again. ") + error.message;
      button.parentElement.before(alert);
      return false;
    } finally {
      button.textContent = label;
      button.disabled = form.inert = false;
      form.removeAttribute("aria-busy");
      form.querySelector(".draft-error")?.focus();
    }
  }
  form.addEventListener("submit", event => { event.preventDefault(); void submit(); });
  return {
    open() { close(); initial = snapshot(); current = editor; },
    close, invalidateFeedback,
    get revision() { return revision; },
  };
}
