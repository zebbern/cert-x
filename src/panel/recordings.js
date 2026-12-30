var workflowKey = "recordings";
function validateWorkflow(e) {
  if (!e || typeof e != "object") return false;
  const t = e;
  return (
    typeof t.id == "string" &&
    typeof t.prompt == "string" &&
    Array.isArray(t.inputs) &&
    Array.isArray(t.steps)
  );
}
function validateWorkflows(e) {
  return Array.isArray(e)
    ? e
        .filter(validateWorkflow)
        .slice()
        .sort((e, t) => t.createdAt - e.createdAt)
    : [];
}
async function readWorkflows() {
  try {
    return validateWorkflows((await chrome.storage.local.get(workflowKey))[workflowKey]);
  } catch (e) {
    console.warn("[storage] recordings load failed", e);
    return [];
  }
}
async function TN(e) {
  try {
    const t = (await readWorkflows()).filter((t) => t.id !== e.id);
    t.push(e);
    await chrome.storage.local.set({
      [workflowKey]: t,
    });
    return true;
  } catch (e) {
    console.warn("[recordings] save failed:", e);
    return false;
  }
}
async function EN(e) {
  try {
    const t = await readWorkflows();
    await chrome.storage.local.set({
      [workflowKey]: t.filter((t) => t.id !== e),
    });
    return true;
  } catch (e) {
    console.warn("[recordings] delete failed:", e);
    return false;
  }
}
function onWorkflowsChange(e) {
  const t = (t, n) => {
    if (!(n !== "local" || !(workflowKey in t))) {
      e(validateWorkflows(t[workflowKey].newValue));
    }
  };
  chrome.storage.onChanged.addListener(t);
  return () => chrome.storage.onChanged.removeListener(t);
}
var skillsKey = "agent_skills";
function validateSkills(e) {
  return Array.isArray(e) ? e.slice().sort((e, t) => t.createdAt - e.createdAt) : [];
}
async function readSkills() {
  try {
    return validateSkills((await chrome.storage.local.get(skillsKey))[skillsKey]);
  } catch (e) {
    console.warn("[storage] saved-skills load failed", e);
    return [];
  }
}
async function addSkill(e) {
  const t = await readSkills();
  const n = e.name.trim().toLowerCase();
  const r = t.find((e) => e.name.trim().toLowerCase() === n);
  const i = {
    id: e.id ?? r?.id ?? crypto.randomUUID(),
    name: e.name.trim(),
    description: e.description.trim(),
    whenToUse: e.whenToUse?.trim() || undefined,
    body: e.body,
    recipe: e.recipe,
    notes: e.notes?.trim() || r?.notes,
    origin: e.origin ?? r?.origin,
    createdAt: e.createdAt ?? r?.createdAt ?? Date.now(),
  };
  const a = t.filter((e) => e.name.trim().toLowerCase() !== n);
  a.push(i);
  try {
    await chrome.storage.local.set({
      [skillsKey]: a,
    });
  } catch (e) {
    console.warn("[storage] saved-skill save failed", i.name, e);
  }
  return i;
}
async function editSkill(e, t) {
  const n = await readSkills();
  const r = n.findIndex((t) => t.id === e);
  if (r === -1) return null;
  const i = t.name.trim();
  const a = i.toLowerCase();
  if (n.some((t) => t.id !== e && t.name.trim().toLowerCase() === a))
    throw Error(
      translateMessage(currentLanguage(), "storage.skillNameExists", {
        name: i,
      })
    );
  const o = {
    ...n[r],
    name: i,
    description: t.description.trim(),
    whenToUse: t.whenToUse?.trim() || undefined,
    body: t.body,
    notes: t.notes?.trim() || undefined,
  };
  const s = n.slice();
  s[r] = o;
  try {
    await chrome.storage.local.set({
      [skillsKey]: s,
    });
  } catch (t) {
    console.warn("[storage] saved-skill update failed", e, t);
  }
  return o;
}
async function deleteSkill(e) {
  try {
    const t = await readSkills();
    await chrome.storage.local.set({
      [skillsKey]: t.filter((t) => t.id !== e),
    });
  } catch (t) {
    console.warn("[storage] saved-skill delete failed", e, t);
  }
}
function onSkillsChange(e) {
  const t = (t, n) => {
    if (!(n !== "local" || !(skillsKey in t))) {
      e(validateSkills(t[skillsKey].newValue));
    }
  };
  chrome.storage.onChanged.addListener(t);
  return () => chrome.storage.onChanged.removeListener(t);
}
function FN(e) {
  switch (e.type) {
    case "navigate":
      return `Open ${e.url || "the page"}`;
    case "create_tab":
      return `Open ${e.url || "a new page"} in a new tab`;
    case "click":
      return `Click "${e.label || e.selector || "element"}"`;
    case "input":
      return `Type "${e.value ?? ""}" into ${e.label || e.selector || "field"}`;
    case "key":
      return `Press ${e.key || "key"}`;
    default:
      return "Step";
  }
}
