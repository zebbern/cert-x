function effortControl(model, saved, translate) {
  const levels = model?.reasoningEffortOptions;
  if (!levels?.length) return;
  const label = level => translate("thinking." + level);
  const current = chooseEffort(model, saved) ?? "auto";
  const toggle = levels.some(option => option.effort === "on");
  const options = ["auto", ...levels.map(option => option.effort)];
  return {
    current,
    options,
    title: translate(toggle ? "thinking.switch" : "thinking.effort"),
    label,
    defaultLabel: model.defaultThinkingLevel && label(model.defaultThinkingLevel),
  };
}
