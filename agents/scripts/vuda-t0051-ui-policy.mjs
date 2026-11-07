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
export const UI_SCOPE = { requestId: REQUEST_ID, digest: DIGEST, messageHash: MESSAGE_HASH, approvedAt: APPROVED_AT, expires: EXPIRES,
  scope: SCOPE, stateKey: STATE_KEY, manifest: MANIFEST, cliMode: 't0051-ui', proposalSection: 'T-0051 최종 PC UI 수용 — 새 한정 승인안 (2026-11-07)', holdDecision: 'DL-0295' }
export const UI_RECHECK = { requestId: '4a545fbf-a921-4469-8875-568332624597',
  digest: '886615b09cd82829e6bf4f5cf73feff8933af2952bc103f2c66b5afe5298611f',
  messageHash: '3c73094e55ec1dc3be21c5e229dccd34e632f56a15b448798c80de65a51a733b',
  approvedAt: '2026-11-07T07:47:12.000Z', expires: '2026-11-07T11:47:12.000Z', scope: 'T0051_UI_RECHECK', stateKey: 't0051UiRecheck',
  manifest: `${REPO}/agents/policies/vuda-t0051-recheck.json`, cliMode: 't0051-ui-recheck',
  proposalSection: 'T-0051 재실행 사전 검증 및 단일 승인 패키지 (2026-11-07)', holdDecision: 'DL-0297' }
export const UI_RECHECK_FOLLOWUP = { ...UI_RECHECK, requestId: '7460fe5c-d12c-41c7-8b49-f62b8f43027a',
  messageHash: 'a09ea09bbdfd9d591705b684e8e29c495f3202fa596ade350952d990fedc0c54', grantRequestId: UI_RECHECK.requestId,
  followupSection: 'T-0051 공식 writer 상태 정합화 후 한정 후속 요청 (2026-11-07)' }
export const actionsFor = profile => profile.stateKey === UI_RECHECK.stateKey ? [...ACTIONS, 'continue'] : ACTIONS
export const commandFor = (action, profile = UI_SCOPE) => `& 'C:/Program Files/nodejs/node.exe' --disable-warning=ExperimentalWarning ${REPO}/scripts/vuda/cli.mjs ${profile.cliMode} ${action} ${STATE}`
export const PIN_FILES = [...EXISTING_PINS, `${REPO}/scripts/vuda/t0051-ui.mjs`, `${REPO}/agents/scripts/vuda-t0051-ui-policy.mjs`]
export const scopeTime = (at, profile = UI_SCOPE) => Number.isFinite(Date.parse(at)) && Date.parse(at) >= Date.parse(profile.approvedAt) && Date.parse(at) < Date.parse(profile.expires)
export function verifyT0051UiPolicy(command, manifest, { io = fs, env = process.env, at = new Date().toISOString(), profile = UI_SCOPE } = {}) {
  try {
    if (!actionsFor(profile).some(a => command === commandFor(a, profile)) || manifest?.enabled !== true || manifest.digest !== profile.digest || manifest.root !== ROOT_THREAD ||
      manifest.approvedAt !== profile.approvedAt || manifest.expires !== profile.expires || manifest.requestId !== profile.requestId || manifest.scope !== profile.scope ||
      manifest.independentReview?.passed !== true || manifest.securityRegression?.passed !== true || !scopeTime(at, profile)) return false
    if (command === commandFor('continue', profile) && (manifest.followup?.requestId !== UI_RECHECK_FOLLOWUP.requestId ||
      manifest.followup?.messageHash !== UI_RECHECK_FOLLOWUP.messageHash)) return false
    if (Object.entries(env).some(([key, value]) => value && !(/^GIT_PAGER$/i.test(key) && value === 'cat') &&
      (/^(VUDA_|GIT_)/i.test(key) || /^(NODE_OPTIONS|NODE_PATH|VF_DB_APPROVAL_DIR)$/i.test(key)))) return false
    const pins = profile.pinFiles || PIN_FILES // Profiles are trusted, fixed imports, never CLI/user input.
    if (!canonical(profile.manifest, io) || !Array.isArray(manifest.files) || manifest.files.length !== pins.length) return false
    for (const [i, file] of pins.entries()) {
      const pin = manifest.files[i]
      if (pin?.file !== file || !/^[a-f0-9]{64}$/.test(pin.sha256) || !canonical(file, io) || createHash('sha256').update(io.readFileSync(file)).digest('hex') !== pin.sha256) return false
    }
    return [STATE, `${path.dirname(STATE)}/writer.lock`, 'D:/cx/state_5.sqlite', 'D:/cx/thread_history_1.sqlite'].every(f => canonical(f, io))
  } catch { return false }
}
export function approvedT0051UiException(command) {
  const profile = [UI_SCOPE, UI_RECHECK].find(p => actionsFor(p).some(a => command === commandFor(a, p)))
  if (!profile) return false
  try { return verifyT0051UiPolicy(command, JSON.parse(fs.readFileSync(profile.manifest, 'utf8')), { profile }) } catch { return false }
}
