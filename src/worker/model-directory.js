const modelSettings = createModelSettings(chrome.storage);
const {
  preferred: Vl,
  selected: selectedChatModel,
  forget: forgetChatModel,
  thinking: iu,
  store: yl,
  cached: vl,
  pin: pinChatModel,
} = modelSettings;
const kiWorkerModels = createModelDiscovery({
  store: yl,
  cached: vl,
  report: recordProviderFailure,
});
function preferredLocale(lang) {
  return lang === "zh-CN" ? lang : "en-US";
}
async function pu(options) {
  return kiWorkerModels(await fu(), options);
}
async function mu() {
  return (await pu()).models;
}
function containsModel(choice, models) {
  return models.some((t) => t.connectionId === choice.connectionId && t.modelId === choice.modelId);
}
async function resolveChatModel(chatId, models, options = {}) {
  const [r, i] = await Promise.all([selectedChatModel(chatId), Vl()]);
  let a = null;
  let o = false;
  let s;
  if (r && containsModel(r, models)) {
    a = r;
  } else {
    if (models.length > 0) {
      o = true;
      a =
        i && containsModel(i, models)
          ? i
          : {
              connectionId: models[0].connectionId,
              modelId: models[0].modelId,
            };
      if (r) {
        s = r.modelId;
      }
      if (options.pin) {
        await rememberChatModel(chatId, a, r);
      }
    }
  }
  if (!a) return null;
  const c = models.find((e) => e.connectionId === a.connectionId && e.modelId === a.modelId);
  return c
    ? {
        selection: await cu(c, ou(c, await iu())),
        wasFallback: o,
        ...(s === undefined
          ? {}
          : {
              staleModelId: s,
            }),
      }
    : null;
}
async function rememberChatModel(chatId, selection, previous) {
  try {
    await pinChatModel(chatId, selection, previous);
  } catch (e) {
    console.warn("[storage] session model pin failed", e);
  }
}
async function chooseChatModel(chatId, models) {
  return (await resolveChatModel(chatId, models))?.selection ?? null;
}
