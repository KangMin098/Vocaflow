// agents/scripts/vuda-t0051-ui-policy.mjs
// Fresh user-approved T-0051 UI scope; the closed DL-0294 allowance stays disabled.
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { canonical, PIN_FILES as EXISTING_PINS, ROOT_THREAD, REPO, STATE } from './vuda-dl0294-policy.mjs'

export { ROOT_THREAD, REPO, STATE }
export const REQUEST_ID = '6911cc26-c073-4dd2-ba70-a5637a9d76c2'
export const DIGEST = 'f4b7cc2bacec2ef3526f18f880e8ee029b6d61483f5b5777575824c61c252240'
export const MESSAGE_HASH = '22965046970cb0af10f548d98908179a4c9e65170e99d9503544999052fe6e37'
export const APPROVED_AT = '2026-11-07T07:07:59.000Z'
export const EXPIRES = '2026-11-07T11:07:59.000Z'
export const SCOPE = 'T0051_UI_ACCEPTANCE'
export const STATE_KEY = 't0051UiAcceptance'
export const MANIFEST = `${REPO}/agents/policies/vuda-t0051-ui.json`
export const ACTIONS = ['activate', 'dispatch', 'collect', 'close']
export const commandFor = action => `& 'C:/Program Files/nodejs/node.exe' --disable-warning=ExperimentalWarning ${REPO}/scripts/vuda/cli.mjs t0051-ui ${action} ${STATE}`
export const PIN_FILES = [...EXISTING_PINS, `${REPO}/scripts/vuda/t0051-ui.mjs`, `${REPO}/agents/scripts/vuda-t0051-ui-policy.mjs`]
export const scopeTime = at => Number.isFinite(Date.parse(at)) && Date.parse(at) >= Date.parse(APPROVED_AT) && Date.parse(at) < Date.parse(EXPIRES)
export function verifyT0051UiPolicy(command, manifest, { io = fs, env = process.env, at = new Date().toISOString() } = {}) {
  try {
    if (!ACTIONS.some(a => command === commandFor(a)) || manifest?.enabled !== true || manifest.digest !== DIGEST || manifest.root !== ROOT_THREAD ||
      manifest.approvedAt !== APPROVED_AT || manifest.expires !== EXPIRES || manifest.independentReview?.passed !== true || manifest.securityRegression?.passed !== true || !scopeTime(at)) return false
    if (Object.entries(env).some(([key, value]) => value && !(/^GIT_PAGER$/i.test(key) && value === 'cat') &&
      (/^(VUDA_|GIT_)/i.test(key) || /^(NODE_OPTIONS|NODE_PATH|VF_DB_APPROVAL_DIR)$/i.test(key)))) return false
    if (!canonical(MANIFEST, io) || !Array.isArray(manifest.files) || manifest.files.length !== PIN_FILES.length) return false
    for (const [i, file] of PIN_FILES.entries()) {
      const pin = manifest.files[i]
      if (pin?.file !== file || !/^[a-f0-9]{64}$/.test(pin.sha256) || !canonical(file, io) || createHash('sha256').update(io.readFileSync(file)).digest('hex') !== pin.sha256) return false
    }
    return [STATE, `${path.dirname(STATE)}/writer.lock`, 'D:/cx/state_5.sqlite', 'D:/cx/thread_history_1.sqlite'].every(f => canonical(f, io))
  } catch { return false }
}
export function approvedT0051UiException(command) {
  if (!ACTIONS.some(a => command === commandFor(a))) return false
  try { return verifyT0051UiPolicy(command, JSON.parse(fs.readFileSync(MANIFEST, 'utf8'))) } catch { return false }
}
