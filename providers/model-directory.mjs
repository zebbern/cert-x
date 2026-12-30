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
    const ids = Array.isArray(row.modelIds) ? parseModelIds(row.modelIds.filter(id => typeof id === "string").join("\n")) : [];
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

export async function discoverModels(connection, request = fetch) {
  const preset = presetById(connection.presetId);
  const {apiKey,label,modelIds=[]} = connection;
  const url = modelsUrl(preset,connectionHost(connection));
  const headers = {};
  if (preset.route === "messages") {
    headers["anthropic-version"] = "2023-06-01";
    if (apiKey) headers["x-api-key"] = apiKey;
  } else if (apiKey) headers.Authorization = "Bearer " + apiKey;

  let payload;
  try {
    const response = await request(url,{headers});
    if (!response.ok) {
      const status = response.status;
      const kind = status === 401 || status === 403 ? "auth" :
        status === 429 || status >= 500 ? "server" : "http";
      throw failure(kind,status,label + " model discovery failed (HTTP " + status + ").");
    }
    payload = await response.json();
  } catch(error) {
    if (!modelIds.length) throw classify(error);
  }
  const models = normalizeDiscoveredModels(payload,preset,label,modelIds);
  if (!models.length) throw failure("http",undefined,label + " returned no chat models. Enter a model ID.");
  return models;
}

export function sameConnection(left, right) {
  return sameValue(left, right);
}

// Shared by the model picker and worker. A request is reusable only while
// running and only for the exact same connection configuration.
export function createModelDiscovery({read=discoverModels, store, cached, classify:describe=classify}) {
  const pending=new Map();
  async function lookup(connection,entry) {
    const {id,label,presetId}=connection;
    let rows;
    try {
      rows=await read(connection);
      // A cache write should never turn a successful response into an
      // unavailable provider. A replaced lookup must not overwrite its cache.
      if (pending.get(id)===entry) await store(connection,rows).catch(()=>{});
    } catch (error) {
      const {kind,status,requestId}=describe(error,label);
      const failure={connectionId:id,label,presetId,kind,status,requestId};
      if (kind==="network" || kind==="server") {
        const saved=await cached(connection).catch(()=>null);
        if (saved) rows=saved.models;
      }
      if (!rows) return {models:[],failures:[failure]};
    }
    const {catalogRevision} = connection;
    return {models:rows.map(model=>({...model,connectionId:id,...(catalogRevision && {catalogRevision})})),failures:[]};
  }
  function fetchOne(connection) {
    const prior=pending.get(connection.id);
    if (prior && sameConnection(prior.connection,connection)) return prior.promise;
    const entry={connection};
    pending.set(connection.id,entry);
    entry.promise=lookup(connection,entry).finally(()=>{
      if (pending.get(connection.id)===entry) pending.delete(connection.id);
    });
    return entry.promise;
  }
  return async function catalog(connections,{connectionId,firstOnly=false,progress}={}) {
    const list=connectionId==null?connections:connections.filter(c=>c.id===connectionId);
    const slots=new Array(list.length);
    let left=list.length;
    function snapshot(){
      const first=slots.findIndex(s=>s?.models.length);
      const firstKnown=!left || (first>=0 && !slots.slice(0,first).includes(undefined));
      return {models:slots.flatMap(s=>s.models),failures:slots.flatMap(s=>s.failures),firstKnown,done:left===0};
    }
    const jobs=list.map(async (connection,i)=>{
      slots[i]=await fetchOne(connection);
      left--;
      if(progress)progress(snapshot());
      return slots[i];
    });
    if(!jobs.length && progress)progress(snapshot());
    if(firstOnly) {
      // Launch together but never choose a winner by network speed.
      for (const job of jobs) if ((await job).models.length) break;
    } else await Promise.all(jobs);
    return snapshot();
  };
}
