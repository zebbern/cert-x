const previewEfforts = [
  { effort: "low" },
  { effort: "medium" },
  { effort: "high", description: "Thinks longer on hard steps" },
  { effort: "max" },
];
function effortsForModel(model) {
  return model ? previewEfforts : undefined;
}
