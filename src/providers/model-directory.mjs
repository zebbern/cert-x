import { untilAborted, sharedRequest } from "./cancellation.mjs";
import { isBatchModel } from "./model-capabilities.mjs";
import { presetById, baseHost, modelsUrl, normalizeDiscoveredModels, parseModelIds } from "./providers-catalog.mjs";
import { sameValue } from "./storage.mjs";

const key = "sidepanel_connections";

// Only the retired gateway connection should be removed. Preserve unknown
// records and fields written by another version of the provider editor.
export async function removeObsoleteProvider(local = chrome.storage.local) {
  const rows = (await local.get(key))[key];
  if (!Array.isArray(rows) || !rows.some(row => row?.presetId === "zebbern-code")) return;
  await local.set({[key]:rows.filter(row => row?.presetId !== "zebbern-code")});
}

export function connectionHost(connection) {
  const preset = presetById(connection.presetId);
  if (!preset) throw new Error("Unknown provider preset: " + connection.presetId);
  const host = baseHost(preset, connection.hostOverride || connection.host);
  if (!host) throw new Error(preset.label + " needs a base URL");
  return host;
}

export async function readConnections(local = chrome.storage.local) {
  const rows = (await local.get(key))[key];
  if (!Array.isArray(rows)) return [];
  const connections = [];
  for (const row of rows) {
    if (!row?.id || typeof row.id !== "string" || typeof row.apiKey !== "string") continue;
    const preset = presetById(row.presetId);
    if (!preset || (!row.apiKey && !preset.keyOptional)) continue;
    const host = row.hostOverride || row.host;
    const ids = Array.isArray(row.modelIds) ? parseModelIds(row.modelIds.filter(id => typeof id === "string").join("\n"), preset) : [];
    connections.push({
      id:row.id,
      label:typeof row.label === "string" && row.label || preset.label,
      presetId:preset.id,
      ...(typeof row.catalogRevision==="string" ? {catalogRevision:row.catalogRevision} : {}),
      ...(host && typeof host === "string" && host !== preset.defaultHost ? {hostOverride:host} : {}),
      apiKey:row.apiKey,
      ...(ids.length ? {modelIds:ids} : {}),
    });
  }
  return connections;
}

export function onConnectionsChange(changed) {
  const listener = (changes, area) => {
    if (area === "local" && Object.hasOwn(changes,key)) changed();
  };
  chrome.storage.onChanged.addListener(listener);
  return () => chrome.storage.onChanged.removeListener(listener);
}

function failure(kind, status, detail) {
  return Object.assign(new Error(detail), { name:"DiscoveryError",kind,status });
}

function classify(error) {
  return error?.name === "DiscoveryError" ? error : failure("network",undefined,"Could not reach the provider");
}

async function fetchCatalog(connection, request = fetch, signal) {
  const preset = presetById(connection.presetId);
  const {apiKey,label,modelIds=[]} = connection;
  if (modelIds.length && modelIds.every(id => isBatchModel(preset.id,id)))
    throw failure("http",undefined,"Batch models cannot run live chat. Choose a model without :batch.");
  // Z.ai's Coding Plan answers other model names with one of its three, so
  // that preset names its models instead of listing what /models reports.
  if (preset.modelIds && !modelIds.length)
    return normalizeDiscoveredModels({data:preset.modelIds.map(id=>({id}))},preset,label,[]);
  const url = modelsUrl(preset,connectionHost(connection));
  const headers = {};
  if (preset.route === "messages") {
    headers["anthropic-version"] = "2023-06-01";
    if (apiKey) headers["x-api-key"] = apiKey;
  } else if (apiKey) headers.Authorization = "Bearer " + apiKey;

  let payload;
  try {
    signal?.throwIfAborted();
    const response = await request(url,{headers,signal});
    if (!response.ok) {
      const status = response.status;
      const kind = status === 401 || status === 403 ? "auth" :
        status === 429 || status >= 500 ? "server" : "http";
      throw failure(kind,status,label + " model discovery failed (HTTP " + status + ").");
    }
    payload = await response.json();
    // Z.ai lists its oldest model first; lead the picker with the newest.
    if (preset.id === "zai-standard" && Array.isArray(payload.data)) payload.data.sort((a,b)=>(b.created??0)-(a.created??0));
  } catch(error) {
    signal?.throwIfAborted();
    const problem = classify(error);
    if (modelIds.length && problem.kind !== "auth")
      problem.manualModels = normalizeDiscoveredModels(null, preset, label, modelIds);
    throw problem;
  }
  const models = normalizeDiscoveredModels(payload,preset,label,modelIds);
  if (!models.length) throw failure("http",undefined,label + " returned no chat models. Enter a model ID.");
  return models;
}

// Standalone discovery also works on servers without a models endpoint.
export async function discoverModels(connection, request = fetch, signal) {
  try {
    return await fetchCatalog(connection, request, signal);
  } catch (error) {
    if (error.manualModels) return error.manualModels;
    throw error;
  }
}

export function sameConnection(left, right) {
  return sameValue(left, right);
}

export function connectedModels({id, catalogRevision}, rows) {
  return rows.map(model => ({...model, connectionId:id, ...(catalogRevision && {catalogRevision})}));
}

// Shared by the model picker and worker. A request is reusable only while
// running and only for the exact same connection configuration.
export function createModelDiscovery({read=(connection, signal)=>fetchCatalog(connection,fetch,signal), store, cached, invalidate, classify:describe=classify}) {
  const pending=new Map();
  async function lookup(connection,entry,signal) {
    const {id,label,presetId}=connection;
    let rows;
    try {
      rows=await read(connection,signal);
      signal.throwIfAborted();
      // A cache write should never turn a successful response into an
      // unavailable provider. A replaced lookup must not overwrite its cache.
      if (pending.get(id)===entry) await store(connection,rows).catch(()=>{});
    } catch (error) {
      signal.throwIfAborted();
      const {kind,status,requestId}=describe(error,label);
      const failure={connectionId:id,label,presetId,kind,status,requestId};
      if ((kind === "auth" || (kind === "http" && !status)) && pending.get(id)===entry)
        await invalidate?.(connection).catch(()=>{});
      // A fallback isn't a new fetch. Never publish it over another
      // extension context's more recent catalog, even for manual IDs.
      if (kind === "network" || kind === "server") {
        const saved=await cached(connection).catch(()=>null);
        rows=saved?.models;
      }
      rows ??= error.manualModels;
      if (!rows) return {models:[],failures:[failure]};
    }
    return {models:connectedModels(connection, rows),failures:[]};
  }
  async function fetchOne(connection,signal) {
    signal?.throwIfAborted();
    const id = connection.id;
    let entry = pending.get(id);
    if (!entry || entry.request.signal.aborted || !sameConnection(entry.connection,connection)) {
      entry = {connection};
      pending.set(id,entry);
      entry.request = sharedRequest(transport => lookup(connection,entry,transport).finally(()=>{
        if (pending.get(id) === entry) pending.delete(id);
      }));
    }
    return entry.request.wait(signal);
  }
  return async function catalog(connections,{
    connectionId, modelId, firstOnly=false, progress, signal, preferCache=false, previewCache=false,
  }={}) {
    signal?.throwIfAborted();
    const list=connectionId==null?connections:connections.filter(c=>c.id===connectionId);
    const slots=new Array(list.length);
    let left=list.length;
    function snapshot(){
      const first=slots.findIndex(s=>s?.models.length);
      const firstKnown=!left || (first>=0 && !slots.slice(0,first).includes(undefined));
      return {models:slots.flatMap(s=>s.models),failures:slots.flatMap(s=>s.failures),firstKnown,done:left===0};
    }
    // A sender only needs the preferred provider (or the first one in saved
    // order). The panel can paint known rows before refreshing every source.
    if (cached && (previewCache || preferCache)) {
      const initial = firstOnly ? list.slice(0,1) : list;
      await untilAborted(Promise.all(initial.map(async (connection,i) => {
        const saved = await cached(connection).catch(()=>null);
        if (saved?.models.length && (!modelId || saved.models.some(row=>row.modelId===modelId)))
          slots[i]={models:connectedModels(connection,saved.models),failures:[]};
      })), signal);
      if (preferCache && firstOnly && slots[0]) return {...snapshot(),done:true};
      if (progress && slots.some(Boolean)) progress(snapshot());
    }
    const jobs=list.map(async (connection,i)=>{
      slots[i]=await fetchOne(connection,signal);
      left--;
      if(progress)progress(snapshot());
      return slots[i];
    });
    if(!jobs.length && progress)progress(snapshot());
    if(firstOnly) {
      // A later provider may be cancelled after we have already returned.
      // Observe its rejection even when no caller needs that result.
      for (const job of jobs) job.catch(()=>{});
      // Launch together but never choose a winner by network speed.
      for (const job of jobs) if ((await job).models.length) break;
    } else await Promise.all(jobs);
    return snapshot();
  };
}
