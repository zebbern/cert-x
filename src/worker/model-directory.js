const modelSettings = createModelSettings(chrome.storage);
const workerCatalog = createModelDiscovery(modelSettings);

async function chatModelCatalog(options) {
  const connections = await untilAborted(readConnections(), options?.signal);
  return workerCatalog(connections, {preferCache:options?.firstOnly, ...options});
}

function preferredLocale(lang) {
  return lang === "zh-CN" ? lang : "en-US";
}
