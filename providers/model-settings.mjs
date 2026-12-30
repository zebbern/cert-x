import { updateStorage, sameValue } from "./storage.mjs";

const defaults = "sidepanel_last_model_v2";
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

export function modelEffort(model,settings) {
  return chooseEffort(model.reasoningEffortOptions,settings[model.modelId],model.defaultThinkingLevel);
}

export function modelSelection(model,thinkingLevel) {
  const {connectionId,modelId,route,maxContextTokens} = model;
  return {connectionId,modelId,route,
    ...(maxContextTokens===undefined ? {} : {maxContextTokens}),
    ...(thinkingLevel===undefined ? {} : {thinkingLevel})};
}

export function createModelSettings(storage) {
  const get = async key => (await storage.local.get(key))[key];
  const change = (key,merge,confirm) => updateStorage("local",key,{merge,confirm},storage);
  const updateEntry = (key,id,merge) => change(key,values=>{
    const result = merge(values?.[id]);
    return result===undefined ? undefined : {...values,[id]:result};
  },(stored,updated)=>sameValue(stored?.[id],updated[id]));
  function observe(key,decode,callback) {
    const handler = (changes,area)=>{
      if (area==="local" && Object.hasOwn(changes,key)) callback(decode(changes[key].newValue));
    };
    storage.onChanged.addListener(handler);
    return ()=>storage.onChanged.removeListener(handler);
  }

  return {
    preferred:async()=>asModel(await get(defaults)),
    onDefaultChange:callback=>observe(defaults,asModel,callback),
    selected:async id=>asModel((await get(sessions))?.[id]),
    async choose(id,model) {
      await updateEntry(sessions,id,()=>model);
      await change(defaults,()=>model);
    },
    pin:(id,model,previous)=>updateEntry(sessions,id,value=>{
      const selected = asModel(value);
      if (!selected || sameValue(selected,previous)) return model;
    }),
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
    async thinking() {
      try { return asThinking(await get(preferences)); } catch { return {}; }
    },
    setThinking(id,effort) {
      if (id && levels.has(effort)) return change(preferences,value=>({...asThinking(value),[id]:effort}));
    },
    onThinkingChange:callback=>observe(preferences,asThinking,callback),
    async cached(id) {
      const data = (await get(cache))?.[id];
      if (!Array.isArray(data?.models)) return;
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
    store(id,models) {
      if (!models.length) return Promise.resolve();
      return updateEntry(cache,id,()=>({fetchedAt:Date.now(),models}));
    }
  };
}
