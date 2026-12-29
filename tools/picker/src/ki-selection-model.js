async function kiSelectionNeedsLogin() {
  const [preferred, providers] = await Promise.all([Vl(), jc()]);
  const ownProvider = providers.some(item =>
    item.presetId !== "zebbern-code" && (!preferred || item.id === preferred.connectionId));
  return ownProvider ? false : Xz();
}

// Selection cards have no chat or workspace. Read the app default on each
// action, including a new translation requested from an already open card.
async function kiSelectionModel() {
  const preferred = await Vl();
  if (!preferred) {
    const first = (await mu())[0];
    return first && cu(first);
  }

  const connection = (await fu()).find(item => item.id === preferred.connectionId);
  if (!connection) return null;
  const matches = model => model.modelId === preferred.modelId;
  let model = (await vl(connection.id))?.models.find(matches);
  if (!model) {
    const models = await uu(connection);
    await yl(connection.id, models);
    model = models.find(matches);
  }
  // Never send the selected text to another provider on a catalog miss.
  return model ? cu({ ...model, connectionId: connection.id }) : null;
}
