import { securityBrowser as browser, securityChrome as chrome } from "../../../engine/platform.mjs";
const OFFSCREEN_URL = "security/ptk/offscreen/runtime_offscreen.html"
// The document loads jsPDF and its module graph before it registers its
// listener, and a message sent before that comes back as nothing. Ten seconds
// covers that load on a slow machine; past it the document is stuck.
const READY_TIMEOUT_MS = 10000

export class OffscreenRuntimeManager {
  constructor({ chromeApi = chrome, readyTimeoutMs = READY_TIMEOUT_MS } = {}) {
    this.chromeApi = chromeApi
    this.readyTimeoutMs = readyTimeoutMs
    this.ensurePromise = null
  }

  async hasRuntimeDocument() {
    const runtime = this.chromeApi?.runtime
    if (runtime?.getContexts) {
      const url = runtime.getURL(OFFSCREEN_URL)
      const contexts = await runtime.getContexts({
        contextTypes: ["OFFSCREEN_DOCUMENT"],
        documentUrls: [url]
      })
      return Array.isArray(contexts) && contexts.length > 0
    }
    return await this.chromeApi?.offscreen?.hasDocument?.() === true
  }

  // The document answers a ping once its listener is registered. A ping sent
  // before that has no listener and comes back as nothing.
  async answersPing() {
    try {
      const reply = await this.chromeApi.runtime.sendMessage({ channel: 'CERT_X_SECURITY_DOM', action: 'ping' })
      return reply?.pong === true
    } catch {
      return false
    }
  }

  async awaitReady() {
    const end = Date.now() + this.readyTimeoutMs
    while (Date.now() < end) {
      if (await this.answersPing()) return true
      await new Promise(resolve => setTimeout(resolve, 50))
    }
    throw Error('The security analysis document did not become ready.')
  }

  async ensureDocument() {
    if (!this.chromeApi?.offscreen?.createDocument) return false
    if (!this.ensurePromise) {
      this.ensurePromise = (async () => {
        if (!await this.hasRuntimeDocument()) {
          try {
            await this.chromeApi.offscreen.createDocument({
              url: OFFSCREEN_URL,
              reasons: ["WORKERS"],
              justification: "Run PTK analysis workers independently of the MV3 service worker"
            })
          } catch (error) {
            // Another caller or replacement worker may have won the one-document race.
            if (!await this.hasRuntimeDocument()) throw error
          }
        }
        await this.awaitReady()
        return true
      })().finally(() => {
        // Serialize creation, but re-check the real context on later calls so an
        // offscreen document lost by the browser can be recreated.
        this.ensurePromise = null
      })
    }
    return this.ensurePromise
  }
}

export default OffscreenRuntimeManager
