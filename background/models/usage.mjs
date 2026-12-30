export function inputTokens({inputOther, inputCacheRead, inputCacheCreation}) {
  return inputOther + inputCacheRead + inputCacheCreation;
}

export function totalTokens(usage) {
  return inputTokens(usage) + usage.output;
}

export function emptyUsage() {
  return {inputOther: 0, output: 0, inputCacheRead: 0, inputCacheCreation: 0};
}

export function mergeUsage(previous, next) {
  return {
    inputOther: previous.inputOther + next.inputOther,
    output: previous.output + next.output,
    inputCacheRead: previous.inputCacheRead + next.inputCacheRead,
    inputCacheCreation: previous.inputCacheCreation + next.inputCacheCreation,
  };
}
