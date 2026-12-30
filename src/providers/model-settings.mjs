import { isBatchModel, normalizeCapabilities } from "./model-capabilities.mjs";
import { readConnections, sameConnection, connectedModels } from "./model-directory.mjs";
import { isThinkingLevel } from "./model-reasoning.mjs";
import { updateStorage, sameValue } from "./storage.mjs";

export const defaultModelKey = "sidepanel_last_model_v2";
const sessions = "sidepanel_session_models";
const preferences = "sidepanel_thinking_prefs";
const cache = "sidepanel_catalog_cache";

function asModel(value) {
  if (typeof value?.connectionId === "string" && value.connectionId &&
      typeof value?.modelId === "string" && value.modelId)
    return {connectionId:value.connectionId,modelId:value.modelId};
}

function asThinking(value) {
  return Object.fromEntries(Object.entries(value ?? {}).filter(([key,effort])=>key && (effort === "auto" || isThinkingLevel(effort))));
}

function preferenceKey(model) {
  // Older panels shared a model ID across connections. Keep reading that
  // value until the user makes a choice (including Auto) on this connection.
  return JSON.stringify([model.connectionId,model.modelId]);
}

export function chooseEffort(model, saved) {
  const effort = saved[preferenceKey(model)] ?? saved[model.modelId];
  return model.reasoningEffortOptions?.find(option => option.effort === effort)?.effort;
}

export function fallbackModel(models, current) {
  if (!current) return;
  const other = models.filter(m => m.connectionId !== current.connectionId || m.modelId !== current.modelId);
  return other.find(m => m.connectionId === current.connectionId) || other[0];
}

function modelSelection(model, thinkingLevel) {
  const {connectionId, modelId, route, maxContextTokens, catalogRevision, reasoningFormat} = model;
  return {
    connectionId, modelId, route,
    ...(catalogRevision && {catalogRevision}),
    ...(maxContextTokens !== undefined && {maxContextTokens}),
    ...(model.capabilities && {capabilities:model.capabilities}),
    ...(thinkingLevel && {thinkingLevel}),
    ...(thinkingLevel && reasoningFormat && {reasoningFormat}),
  };
}

// The editor preserves the connection ID across edits, so an ID alone
// cannot prove that cached rows describe the same provider. Never persist
// a second copy of the API key. The editor changes the revision on save.
function catalogSource(connection) {
  return {
    preset:connection.presetId,
    // An old public OpenRouter catalog may include entries unavailable to this key.
    ...(connection.presetId === "openrouter" && !connection.hostOverride && !connection.host && {catalog:"user"}),
    host:connection.hostOverride || connection.host || "",
    label:connection.label || "",
    modelIds:connection.modelIds ?? [],
    revision:connection.catalogRevision ?? "",
  };
}

function readCatalog(connection, data) {
  if (!Array.isArray(data?.models) || !sameValue(data.source,catalogSource(connection))) return;
  const models = [];
  for (const item of data.models) {
    if (!item?.modelId || isBatchModel(connection.presetId,item.modelId) || typeof item.label !== "string" || !["messages","chat-completions"].includes(item.route)) continue;
    const {modelId,label,route,maxContextTokens,reasoningEffortOptions,reasoningFormat,defaultThinkingLevel} = item;
    const options = Array.isArray(reasoningEffortOptions) ? reasoningEffortOptions.filter(o=>isThinkingLevel(o?.effort)) : [];
    const capabilities = normalizeCapabilities(item.capabilities);
    models.push({modelId,label,route,
      ...(capabilities && {capabilities}),
      ...(Number.isFinite(maxContextTokens) ? {maxContextTokens} : {}),
      ...(options.length ? {reasoningEffortOptions:options} : {}),
      ...(options.length && reasoningFormat && {reasoningFormat}),
      ...(isThinkingLevel(defaultThinkingLevel) ? {defaultThinkingLevel} : {})});
  }
  if (models.length) return {fetchedAt:data.fetchedAt ?? 0,models};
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

  async function selection(model) {
    return modelSelection(model, chooseEffort(model, await thinking()));
  }

  return {
    selection,
    // A provider may finish before an earlier one in the saved order. Only
    // the first known model can be used when there is no preference.
    async resolve(models,preference,firstKnown=true) {
      const model = preference
        ? models.find(row=>row.connectionId===preference.connectionId && row.modelId===preference.modelId)
        : firstKnown ? models[0] : null;
      return model ? selection(model) : null;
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
    async setThinking(model, effort) {
      if (!asModel(model) || (effort !== "auto" && !model.reasoningEffortOptions?.some(o => o.effort === effort))) return;
      return change(preferences, value => {
        const saved = asThinking(value);
        const key = preferenceKey(model);
        if (effort === "auto" && !Object.hasOwn(saved, model.modelId)) delete saved[key];
        else saved[key] = effort;
        return saved;
      });
    },
    onThinkingChange:callback=>observe(preferences,asThinking,callback),
    async cached(connection) {
      return readCatalog(connection, (await get(cache))?.[connection.id]);
    },
    onCatalogChange(connections, callback) {
      const handler = (changes, area) => {
        const change = changes[cache];
        if (area !== "local" || !change?.newValue) return;
        for (const connection of connections) {
          const entry = change.newValue[connection.id];
          if (sameValue(entry, change.oldValue?.[connection.id])) continue;
          const catalog = readCatalog(connection, entry);
          if (catalog) callback(connection, connectedModels(connection, catalog.models));
          else if (!entry && sameValue(change.oldValue?.[connection.id]?.source,catalogSource(connection)))
            callback(connection, []);
        }
      };
      storage.onChanged.addListener(handler);
      return () => storage.onChanged.removeListener(handler);
    },
    invalidate(connection) {
      return change(cache, async stored => {
        if (!sameValue(stored?.[connection.id]?.source,catalogSource(connection))) return;
        const current = (await readConnections(storage.local)).find(row=>row.id===connection.id);
        if (!sameConnection(current,connection)) return;
        const next = {...stored};
        delete next[connection.id];
        return next;
      });
    },
    store(connection,models) {
      if (!models.length) return Promise.resolve();
      return change(cache,async stored=>{
        // The panel and worker can finish requests in either order. Check
        // against saved settings while holding the shared cache lock.
        const current = (await readConnections(storage.local)).find(item=>item.id===connection.id);
        if (!sameConnection(current,connection)) return;
        // A full catalog can contain hundreds of models. Avoid writing it
        // and notifying every open panel again on each unchanged turn.
        const source = catalogSource(connection);
        const prior = stored?.[connection.id];
        if (sameValue(prior?.source, source) && sameValue(prior.models, models)) return;
        const entry = {fetchedAt:Date.now(),models,source};
        return {...stored,[connection.id]:entry};
      },(stored,next)=>sameValue(stored?.[connection.id],next[connection.id]));
    }
  };
}
