import { kiDialogNote, kiCardLabels, kiCardIssue } from "../background/documents/card-contract.mjs";
import {
  kiWritingPrefix,
  kiWritingMetaPrefix,
  kiWritingRecord,
  kiWritingRead,
  kiWritingCommit,
  kiWritingMoveMarks,
} from "../background/documents/store.mjs";
import {
  kiWritingWords,
  kiWritingDiff,
  kiWritingMerge,
  kiWritingExpected,
  kiWritingProposalText,
  kiWritingFind,
} from "../background/documents/revisions.mjs";
import {
  kiArticleUrl,
  kiReadingTimeline,
  kiPassageHref,
  kiPassageMatch,
  kiQuotedSource,
  kiReadingMatches,
  kiReferenceIndex,
  kiReferencePath,
  kiReferenceLabel,
  clearTemporary,
  stageSelection,
  pinSelection,
  clearSelection,
  toggleSelection,
  kiReferenceAsText,
  kiChipReview,
  kiCreateReferenceViews,
} from "../pages/documents/references.mjs";
import * as kiDocuments from "../pages/documents/attachments.mjs";
import * as kiPdfReader from "../pages/documents/pdf.mjs";
import { kiSettingsDirectory } from "../providers/settings-directory.js";
import { o as interopDefault } from "./chunk-vqPEJQhX.js";
import "./virtual-wxt-html-plugins-BIj0fXWt.js";
import {
  a as loadPortals,
  i as loadReactDOM,
  n as mergeClasses,
  o as loadReact,
  t as loadJSX,
} from "./globals-Ckd05O8u.js";
import { t as preloadModules } from "./preload-helper-BQFdpyiu.js";
import {
  initializeLanguage,
  onLanguageChange,
  translate as translateMessage,
  translate as f,
  setLanguage as saveLanguage,
  currentLanguage,
  currentLanguage as m,
} from "../pages/i18n/language.mjs";
import {
  initialZoom,
  applyZoom,
  formatZoom,
  zoomLevels,
  nextZoom,
  zoomShortcut,
  saveTheme,
  saveZoom,
  observeAppearance,
} from "../pages/panel/appearance.mjs";
import {
  withoutMentions,
  mentionCount,
  mentionAt,
  insertMention,
  removeMention,
  matchingReferences,
  referenceText,
} from "../pages/panel/mentions.mjs";
import {
  commaSeparated as sr,
  isWhiteSpace as pr,
  propertyInfo as Ur,
  html as Kr,
  svg as qr,
  spaceSeparated as Yr,
  visit as Uc,
  Markdown,
  count as Jl,
  gfm as githubMarkdown,
  breaks as hardBreaks,
  math as mathPlugin,
  renderMath,
} from "../pages/libraries/markup.mjs";
import {
  readConnections as Ij,
  onConnectionsChange as CE,
  createModelDiscovery,
  sameConnection as kiSameConnection,
} from "../providers/model-directory.mjs";
import {
  createModelSettings,
  modelSelection as Mj,
  modelEffort as Aj,
  chooseEffort,
} from "../providers/model-settings.mjs";
import { updateStorage as ne, sameValue as O } from "../providers/storage.mjs";
import { recordProviderFailure } from "../providers/diagnostics.mjs";
