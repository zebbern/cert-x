import { readConnections, sameConnection } from "./model-directory.mjs";
import { updateStorage, sameValue } from "./storage.mjs";

export const defaultModelKey = "sidepanel_last_model_v2";
const sessions = "sidepanel_session_models";
const preferences = "sidepanel_thinking_prefs";
const cache = "sidepanel_catalog_cache";
const levels = new Set(["off","low","medium","high","xhigh","max"]);

function asModel(value) {
  if (typeof value?.connectionId === "string" && value.connectionId &&
      typeof value?.modelId === "string" && value.modelId)
    return {connectionId:value.connectionId,modelId:value.modelId};
}

function asThinking(value) {
  return Object.fromEntries(Object.entries(value ?? {}).filter(([key,effort])=>key && levels.has(effort)));
}

// Choose only a level advertised for this model. Choosing another
// connection does not silently enable reasoning it does not offer.
export function chooseEffort(options,saved,suggested) {
  if (!options?.length) return;
  for (const effort of [saved,suggested,"high"])
    if (effort && options.some(o=>o.effort===effort)) return effort;
  return options[0].effort;
}

export function fallbackModel(models, current) {
  if (!current) return;
  const other = models.filter(m => m.connectionId !== current.connectionId || m.modelId !== current.modelId);
  return other.find(m => m.connectionId === current.connectionId) || other[0];
}

export function modelSelection(model,thinkingLevel) {
  const {connectionId,modelId,route,maxContextTokens,catalogRevision} = model;
  return {connectionId,modelId,route,
    ...(catalogRevision && {catalogRevision}),
    ...(maxContextTokens===undefined ? {} : {maxContextTokens}),
    ...(thinkingLevel===undefined ? {} : {thinkingLevel})};
}

// The editor preserves the connection ID across edits, so an ID alone
// cannot prove that cached rows describe the same provider. Never persist
// a second copy of the API key. The editor changes the revision on save.
function catalogSource(connection) {
  return {
    preset:connection.presetId,
    host:connection.hostOverride || connection.host || "",
    label:connection.label || "",
    modelIds:connection.modelIds ?? [],
    revision:connection.catalogRevision ?? "",
  };
}

export function createModelSettings(storage) {
  const get = async key => (await storage.local.get(key))[key];
  const change = (key,merge,confirm) => updateStorage("local",key,{merge,confirm},storage);
  function observe(key,decode,callback) {
    const handler = (changes,area)=>{
      if (area==="local" && Object.hasOwn(changes,key)) callback(decode(changes[key].newValue));
    };
    storage.onChanged.addListener(handler);
    return ()=>storage.onChanged.removeListener(handler);
  }

  async function thinking() {
    try { return asThinking(await get(preferences)); } catch { return {}; }
  }

  return {
    // A provider may finish before an earlier one in the saved order. Only
    // the first known model can be used when there is no preference.
    async resolve(models,preference,firstKnown=true) {
      const model = preference
        ? models.find(row=>row.connectionId===preference.connectionId && row.modelId===preference.modelId)
        : firstKnown ? models[0] : null;
      if (!model) return null;
      const saved = await thinking();
      const level = chooseEffort(model.reasoningEffortOptions,saved[model.modelId],model.defaultThinkingLevel);
      return modelSelection(model,level);
    },
    preferred:async()=>asModel(await get(defaultModelKey)),
    onDefaultChange:callback=>observe(defaultModelKey,asModel,callback),
    // Only older versions wrote per-chat choices here. Read and clean them
    // until every existing chat has its explicit preference in ki_contexts.
    forget:id=>change(sessions,stored=>{
      if (!stored || !Object.hasOwn(stored,id)) return;
      const next = {...stored};
      delete next[id];
      return next;
    },stored=>!stored || !Object.hasOwn(stored,id)),
    prune:keep=>change(sessions,stored=>{
      const entries=Object.entries(stored ?? {});
      const retained=entries.filter(([id])=>keep.has(id));
      if (retained.length < entries.length) return Object.fromEntries(retained);
    }),
    thinking,
    setThinking(id,effort) {
      if (id && levels.has(effort)) return change(preferences,value=>({...asThinking(value),[id]:effort}));
    },
    onThinkingChange:callback=>observe(preferences,asThinking,callback),
    async cached(connection) {
      const data = (await get(cache))?.[connection.id];
      if (!Array.isArray(data?.models) || !sameValue(data.source,catalogSource(connection))) return;
      const models = [];
      for (const item of data.models) {
        if (!item?.modelId || typeof item.label !== "string" || !["messages","chat-completions"].includes(item.route)) continue;
        const {modelId,label,route,maxContextTokens,reasoningEffortOptions,defaultThinkingLevel} = item;
        const options = Array.isArray(reasoningEffortOptions) ? reasoningEffortOptions.filter(o=>levels.has(o?.effort)) : [];
        models.push({modelId,label,route,
          ...(Number.isFinite(maxContextTokens) ? {maxContextTokens} : {}),
          ...(options.length ? {reasoningEffortOptions:options} : {}),
          ...(levels.has(defaultThinkingLevel) ? {defaultThinkingLevel} : {})});
      }
      if (models.length) return {fetchedAt:data.fetchedAt ?? 0,models};
    },
    store(connection,models) {
      if (!models.length) return Promise.resolve();
      return change(cache,async stored=>{
        // The panel and worker can finish requests in either order. Check
        // against saved settings while holding the shared cache lock.
        const current = (await readConnections(storage.local)).find(item=>item.id===connection.id);
        if (!sameConnection(current,connection)) return;
        const entry = {fetchedAt:Date.now(),models,source:catalogSource(connection)};
        return {...stored,[connection.id]:entry};
      },(stored,next)=>sameValue(stored?.[connection.id],next[connection.id]));
    }
  };
}
