import { untilAborted, sharedRequest } from "../providers/cancellation.mjs";
import { kiDialogNote } from "./documents/card-contract.mjs";
import { createPresentationTools, kiCardDefinitions } from "./documents/presentation-tools.mjs";
import { kiClearWriting } from "./documents/store.mjs";
import { createChatArchive } from "./documents/archive.mjs";
import {
  createDialogLifecycle,
  kiDialogError,
  kiDialogTabState,
  kiDialogStep,
  kiRecordInterruption,
  kiRepeatedClick,
  respondToDialog,
  kiDialogPageResult,
  kiDialogOutcome,
  kiDialogReminder,
} from "./browser/dialogs.mjs";
import {
  kiChatReaderContract,
  kiReadFailure,
  kiTabIssue,
  kiPageConflict,
  kiPlanChatReads,
  kiCheckPageRead,
  kiReadingStatus,
} from "./browser/reading.mjs";
import * as kiJobRecords from "./local/jobs.mjs";
import { createBrowserResultFormatter } from "./browser/results.mjs";
import { kiNativeSpecs } from "./local/catalog.mjs";
import * as kiLocalRecords from "./local/records.mjs";
import { kiMcpSlug, kiMcpSchema, kiMcpFail, kiMcpRead, kiMcpText } from "./mcp/protocol.mjs";
import {
  getLanguage,
  initializeLanguage,
  onLanguageChange,
  translate as k,
  currentLanguage as A,
} from "../pages/i18n/language.mjs";
import { createModel } from "./models/client.mjs";
import {
  ChatProviderError,
  APIConnectionError,
  APITimeoutError,
  APIStatusError,
  APIContextOverflowError,
  APIRequestTooLargeError,
  APIContentFilterError,
  APIEmptyResponseError,
  APIModelUnavailableError,
  APIQuotaExhaustedError,
  isMediaError,
  unsupportedMediaType,
  invalidTranscript,
} from "./models/errors.mjs";
import { totalTokens, emptyUsage, mergeUsage, addChatSpend } from "./models/usage.mjs";
import { finishReply, insertCompaction } from "./chat/replies.mjs";
import { supportsInput, mediaType } from "../providers/model-capabilities.mjs";
import { requestReply } from "./models/retry.mjs";
import { ChatCompactor, compactChat } from "./chat/compaction.mjs";
import {
  ChatError,
  ErrorCode,
  TurnSetupError,
  providerMessage,
  stepLimitError,
  isStepLimit,
  isAbort,
  errorMessage,
} from "./chat/errors.mjs";
import {
  requestOverhead,
  requestBudget,
  contextSource,
  textTokens,
  transcriptTokens,
  keepUserMessage,
  userMessages,
  fitUserMessages,
  contextSummary,
  omissionNotice,
  elisionMarker,
} from "./chat/context.mjs";
import { Transcript, resumeMarker, isResumeMarker, omittedPart } from "./chat/transcript.mjs";
import { mistypedValues } from "./chat/values.mjs";
import { repeatedTail } from "./chat/repetition.mjs";
import { transcripts } from "./chat/store.mjs";
import { createJournal, browserSession } from "./chat/journal.mjs";
import { rateSnapshot } from "./models/usage.mjs";
import { formatTabReference, menuReference, referenceText, withoutMentions } from "../pages/panel/mentions.mjs";
import { createHistory } from "./chat/history.mjs";
import { kiDocumentIndex } from "./documents/store.mjs";
import {
  readConnections,
  connectionHost,
  discoverModels,
  createModelDiscovery,
  removeObsoleteProvider,
} from "../providers/model-directory.mjs";
import { presetById } from "../providers/providers-catalog.mjs";
import {
  createModelSettings,
  defaultModelKey,
} from "../providers/model-settings.mjs";
import { createChatTabs, createChatId, chatFromGroupTitle } from "./chat/tabs.mjs";
import { updateStorage } from "../providers/storage.mjs";
