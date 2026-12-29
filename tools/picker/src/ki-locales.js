// The original worker embedded the same dictionaries and language helpers
// as the panel. Publish one module for the worker, panel, options and welcome.
module.exports = function buildLocales(source) {
  const retired = /^(?:onboarding|drift|reconnect|feedback|wall|guideA|status|library|settings\.(?:connectHelp|daemonOutdated|dev))\./;
  const unused = new Set([
    "turnSelect.exported",
    "settings.connection", "settings.interface", "settings.theme", "settings.notConnected",
    "settings.cancel", "settings.diagnostics", "settings.myQuota", "settings.diagnosticsHeader",
    "settings.groupDaemon", "settings.feedback", "settings.connectionState", "settings.connectionStateSub",
    "settings.groupQuickActions", "settings.groupAbout", "model.none",
    "settings.goConnect", "settings.signInPrompt", "settings.signOut", "settings.officialSite",
    "settings.updateAvailable", "header.openSettingsUpdate", "history.limit", "msg.chatIdReported",
    "toast.saveFailed", "signin.authorize", "signin.reauthorize", "signin.succeeded", "signin.upgradePlan",
    "empty.try", "model.thinkingLabel", "composer.previewTitle", "composer.pendingImage",
    "composer.removeSlashChip", "composer.addSlashCommand", "composer.noTabMention",
    "composer.contextRemainingAria", "working.working", "prompt.tag.extract", "bg.unknownError",
    "bg.flowFailed", "rec.sectionStepsDesc", "rec.sectionParamsDescDetail",
  ]);
  // Keep account names in provider and subscription messages.
  const product = /^(?:welcome\.|pinGuide\.|approval\.fullConfirmBody|empty\.stepIcon|perm\.title|options\.pageTitle|rec\.(?:agentSkillNote|sectionStepsDesc|sectionNotesDesc)|slash\.(?:recordNewDesc|webSkillCreator)|skills\.(?:bodyTip|notesDesc))/;
  const localized = source.replace(/"([\w.-]+)":`[^`]*`,?/g, (entry, key) => {
    if (retired.test(key) || unused.has(key)) return "";
    return product.test(key) ? entry.replaceAll("zebbern", "cert-x") : entry;
  });
  return localized + '\nasync function setLanguage(lang){await chrome.storage.local.set({[Va]:lang})}\n' +
    'export { Wa as a, Ua as i, Za as n, Ga as o, k as r, setLanguage as s, A as t };\n';
};
