function commandChip(e) {
  switch (e.kind) {
    case "action":
      return null;
    case "workflow":
      return {
        kind: "workflow",
        id: e.workflow.id,
        name: e.workflow.command || e.workflow.name,
      };
    case "skill":
      return {
        kind: "skill",
        id: e.skill.id,
        name: e.skill.name,
      };
    case "builtin":
      return {
        kind: "builtin",
        name: e.skill.name,
      };
    case "wsc":
      return {
        kind: "wsc",
      };
    case "compact":
      return {
        kind: "compact",
      };
  }
}
function commandLabel(e) {
  switch (e.kind) {
    case "skill":
    case "workflow":
    case "builtin":
      return e.name;
    case "wsc":
      return "web-skill-creator";
    case "compact":
      return "compact";
  }
}
function shouldRemoveChip(e, t, n) {
  return t !== null && e === "Backspace" && n === "";
}
function matchSlashCandidate(e, t) {
  if (!e.startsWith("/")) return null;
  const n = e.slice(1);
  const r = [
    ...t,
    {
      kind: "compact",
      name: "compact",
    },
    {
      kind: "wsc",
      name: "web-skill-creator",
    },
  ];
  r.sort((e, t) => t.name.length - e.name.length);
  for (let e of r) {
    if (n === e.name)
      return {
        kind: e.kind,
        name: e.name,
        rest: "",
      };
    if (n.startsWith(`${e.name} `))
      return {
        kind: e.kind,
        name: e.name,
        rest: n.slice(e.name.length + 1),
      };
  }
  return null;
}
