// Re-read the panel default for each action, even from an already open card.
async function kiSelectionModel() {
  const preferred = await modelSettings.preferred();
  if (!preferred) {
    const [first] = (await chatModelCatalog({ firstOnly: true })).models;
    return first && modelSelection(first);
  }

  const connection = (await readConnections()).find((item) => item.id === preferred.connectionId);
  if (!connection) return null;
  const matches = (model) => model.modelId === preferred.modelId;
  let model = (await modelSettings.cached(connection))?.models.find(matches);
  if (!model) {
    const models = await discoverModels(connection);
    await modelSettings.store(connection, models);
    model = models.find(matches);
  }
  // Never send the selected text to another provider on a catalog miss.
  return model ? modelSelection({ ...model, connectionId: connection.id, catalogRevision: connection.catalogRevision }) : null;
}
