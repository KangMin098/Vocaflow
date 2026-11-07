// agents/scripts/vuda-dl0294-policy.mjs
// Exact user-approved, time-limited Root coordination. No general ticket-directory allowance.
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'

export const ROOT_THREAD = '01a1720c-2ed2-70f3-abc2-d4b149c0fbee'
export const REQUEST_ID = '63f9d3f8-9242-4b73-a4e2-60a064984cdc'
export const CONTRACT_DIGEST = 'bbee7609853974fd1157d53a4fd895ca3d799e12a58a5bc638af64243c165bd9'
export const MESSAGE_HASH = 'c7f009abd79f38d9e4f509db29a32991215902f6a1e32fc032a2b14744f2ae17'
export const APPROVED_AT = '2026-11-07T05:45:51.000Z'
export const EXPIRES = '2026-11-07T09:45:51.000Z'
export const REPO = 'D:/workspace/Vocaflow-main-serving'
export const CONTROL = 'D:/workspace/Vocaflow-AI-Control'
export const STATE = 'C:/Users/kille/.vocaflow/vuda/state.json'
export const MANIFEST = `${REPO}/agents/policies/vuda-dl0294.json`
export const HOST_EXE = 'C:/Users/kille/.vscode/extensions/openai.chatgpt-26.1007.21434-win32-x64/bin/windows-x86_64/codex.exe'
export const QUEUE_EXE = 'C:/Users/kille/AppData/Roaming/npm/node_modules/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe'
export const ACTIONS = ['inspect', 'activate', 'send', 'collect', 'revoke']
export const commandFor = action => `& 'C:/Program Files/nodejs/node.exe' --disable-warning=ExperimentalWarning ${REPO}/scripts/vuda/cli.mjs dl0294 ${action} ${STATE}`
export const PIN_FILES = [
  'C:/Program Files/nodejs/node.exe', HOST_EXE, QUEUE_EXE,
  'C:/Program Files/Git/cmd/git.exe',
  'C:/Windows/System32/WindowsPowerShell/v1.0/powershell.exe',
  'C:/Windows/System32/WindowsPowerShell/v1.0/Modules/CimCmdlets/CimCmdlets.psd1',
  'C:/Windows/System32/WindowsPowerShell/v1.0/Modules/Microsoft.PowerShell.Utility/Microsoft.PowerShell.Utility.psd1',
  ...['adapters', 'advice-diagnostics', 'advice-validation', 'adviser', 'binding', 'cli', 'codex', 'conversation', 'core', 'delegate', 'dl0294', 'evidence', 'execution-policy', 'followup', 'history', 'integrity', 'interpreter', 'receipt', 'runtime', 'store', 'work-package'].map(n => `${REPO}/scripts/vuda/${n}.mjs`),
  ...['db-approval', 'guard', 'lib', 'vuda-receipt-policy', 'vuda-dl0294-policy'].map(n => `${REPO}/agents/scripts/${n}.mjs`),
  `${CONTROL}/lib/execution-coordinator-transport.mjs`, `${CONTROL}/lib/execution-coordinator-observation.mjs`,
  `${REPO}/docs/VUDA.md`,
]
const normalized = p => path.resolve(p).replaceAll('\\', '/').toLowerCase()
export function canonical(file, io = fs) {
  for (let p = path.resolve(file);;) {
    if (io.existsSync(p) && (io.lstatSync(p).isSymbolicLink() || normalized(io.realpathSync(p)) !== normalized(p))) return false
    const parent = path.dirname(p)
    if (parent === p) return true
    p = parent
  }
}
export function verifyDl0294Policy(command, manifest, { io = fs, env = process.env, at = new Date().toISOString() } = {}) {
  try {
    if (!ACTIONS.some(a => command === commandFor(a)) || !manifest?.enabled || manifest.digest !== CONTRACT_DIGEST || manifest.root !== ROOT_THREAD ||
        manifest.approvedAt !== APPROVED_AT || manifest.expires !== EXPIRES || !manifest.independentReview?.passed || !manifest.securityRegression?.passed ||
        !Number.isFinite(Date.parse(at)) || Date.parse(at) < Date.parse(APPROVED_AT) || Date.parse(at) >= Date.parse(EXPIRES)) return false
    if (Object.entries(env).some(([key, value]) => value && !(/^GIT_PAGER$/i.test(key) && value === 'cat') &&
      (/^(VUDA_|GIT_)/i.test(key) || /^(NODE_OPTIONS|NODE_PATH|VF_DB_APPROVAL_DIR)$/i.test(key)))) return false
    if (!canonical(MANIFEST, io) || !Array.isArray(manifest.files) || manifest.files.length !== PIN_FILES.length) return false
    for (const [i, file] of PIN_FILES.entries()) {
      const pin = manifest.files[i]
      if (pin?.file !== file || !/^[a-f0-9]{64}$/.test(pin.sha256) || !canonical(file, io) || createHash('sha256').update(io.readFileSync(file)).digest('hex') !== pin.sha256) return false
    }
    // Only this canonical state and its existing store transaction files are used by the audited CLI.
    return [STATE, `${path.dirname(STATE)}/writer.lock`, 'D:/cx', 'D:/cx/state_5.sqlite', 'D:/cx/thread_history_1.sqlite'].every(f => canonical(f, io))
  } catch { return false }
}
export function approvedDl0294Exception(command) {
  if (!ACTIONS.some(a => command === commandFor(a))) return false
  try { return verifyDl0294Policy(command, JSON.parse(fs.readFileSync(MANIFEST, 'utf8'))) } catch { return false }
}
