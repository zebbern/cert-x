import { mediaTokens, textTokens, requestBudget, contextSource } from "../background/chat/context.mjs";
import { supportsInput, compatibleAttachment, mediaType } from "../providers/model-capabilities.mjs";
import { finishReply, insertCompaction } from "../background/chat/replies.mjs";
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
import {
  React, ReactDOM, jsxRuntime as A, createPortal, flushSync, mergeClasses,
  Markdown, githubMarkdown, hardBreaks, mathPlugin, renderMath, visit,
} from "./ui.mjs";
import { syntaxLanguage, cachedTokens, highlightTokens } from "../pages/panel/highlighting.mjs";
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
import { titleFromMessage } from "../background/chat/title.mjs";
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
  readConnections,
  onConnectionsChange,
  createModelDiscovery,
  sameConnection,
} from "../providers/model-directory.mjs";
import {
  createModelSettings,
  chooseEffort,
  fallbackModel,
} from "../providers/model-settings.mjs";
import { createChatTabs, createChatId } from "../background/chat/tabs.mjs";
import { updateStorage } from "../providers/storage.mjs";
