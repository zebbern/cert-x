const modelSettings = createModelSettings(chrome.storage);
const workerCatalog = createModelDiscovery(modelSettings);

async function chatModelCatalog(options) {
  return workerCatalog(await readConnections(), options);
}

function preferredLocale(lang) {
  return lang === "zh-CN" ? lang : "en-US";
}
