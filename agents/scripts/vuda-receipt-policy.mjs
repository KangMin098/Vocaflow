// agents/scripts/vuda-receipt-policy.mjs
// User-approved 2026-11-06: one existing receipt, inspection only; never a general node allowance.
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { approvedDl0294Exception } from './vuda-dl0294-policy.mjs'
import { approvedT0051UiException } from './vuda-t0051-ui-policy.mjs'
import { approvedRootDecisionException } from './vuda-root-decision-policy.mjs'
import { approvedRuntimeObservationException } from './vuda-runtime-observe-policy.mjs'

import { approvedT0530Exception } from './vuda-t0530-policy.mjs'
import { approvedT0529Exception } from './vuda-t0529-policy.mjs'

export const REQUEST = 'VUDA-PING-20261106-62c1a642-ad0b-482c-9816-faa3b082d72c'
export const LEAD = '01a18b1f-557c-7a83-afb7-27129d09e4ef'
export const RECEIPT = `C:/Users/kille/.vocaflow/vuda/verification/${REQUEST}.json`
export const COMMAND = `& 'C:/Program Files/nodejs/node.exe' --disable-warning=ExperimentalWarning D:/workspace/Vocaflow-main-serving/scripts/vuda/cli.mjs collect-receipt ${RECEIPT} --read-only`
const MANIFEST = 'D:/workspace/Vocaflow-main-serving/agents/policies/vuda-receipt-read-only.json'
export const PIN_PATHS = [
  'C:/Program Files/nodejs/node.exe',
  ...['cli', 'receipt', 'history', 'codex', 'core', 'store', 'evidence', 'binding', 'adapters', 'interpreter', 'integrity'].map(name => `D:/workspace/Vocaflow-main-serving/scripts/vuda/${name}.mjs`),
  'D:/workspace/Vocaflow-main-serving/agents/scripts/db-approval.mjs',
  'D:/workspace/Vocaflow-main-serving/agents/scripts/guard.mjs',
  'D:/workspace/Vocaflow-main-serving/agents/scripts/vuda-receipt-policy.mjs',
  'D:/workspace/Vocaflow-AI-Control/lib/execution-coordinator-transport.mjs',
  'D:/workspace/Vocaflow-AI-Control/lib/execution-coordinator-observation.mjs',
]
const normalize = file => path.resolve(file).replaceAll('\\', '/').toLowerCase()

/** Reject aliases at every ancestor, including junctions and not-yet-existing leaf files. */
export function unaliased(file, io = fs) {
  let current = path.resolve(file)
  for (;;) {
    if (io.existsSync(current)) {
      if (io.lstatSync(current).isSymbolicLink() || normalize(io.realpathSync(current)) !== normalize(current)) return false
    }
    const parent = path.dirname(current)
    if (parent === current) return true
    current = parent
  }
}

export function verifyReceiptException(command, manifest, { io = fs, env = process.env } = {}) {
  try {
    if (command !== COMMAND || manifest.enabled !== true || manifest.requestId !== REQUEST || manifest.lead !== LEAD) return false
    if (['NODE_OPTIONS', 'NODE_PATH', 'VUDA_CODEX_BIN', 'VUDA_CONTROL_ROOT', 'VUDA_LEAD_UUID', 'VUDA_LEAD_OWNER', 'VUDA_CODEX_HOME', 'VUDA_STATE_DIR', 'VF_DB_APPROVAL_DIR'].some(key => env[key])) return false
    if (!Array.isArray(manifest.files) || manifest.files.length !== PIN_PATHS.length || PIN_PATHS.some((file, index) => manifest.files[index].file !== file)) return false
    for (const { file, sha256 } of manifest.files) {
      if (!unaliased(file, io) || !/^[a-f0-9]{64}$/.test(sha256) || createHash('sha256').update(io.readFileSync(file)).digest('hex') !== sha256) return false
    }
    for (const file of [MANIFEST, RECEIPT, 'D:/cx/state_5.sqlite', 'D:/cx/thread_history_1.sqlite', 'C:/Users/kille/.vocaflow/vuda/state.json']) if (!unaliased(file, io)) return false
    const stat = io.lstatSync(RECEIPT)
    if (!stat.isFile() || stat.size > 262144) return false
    const receipt = JSON.parse(io.readFileSync(RECEIPT, 'utf8'))
    return receipt.requestId === REQUEST && receipt.target === LEAD && receipt.expectedAck?.request_id === REQUEST && receipt.expectedAck?.lead_uuid === LEAD &&
      receipt.codeHome === 'D:/cx' && receipt.attempts === 1 && typeof receipt.message === 'string' && receipt.message.includes(REQUEST) && Number.isFinite(Date.parse(receipt.sentAt))
  } catch { return false }
}

export function approvedReceiptException(command) {
  if (approvedRuntimeObservationException(command)) return true
  if (approvedT0530Exception(command)) return true
  if (approvedT0529Exception(command)) return true
  if (approvedRootDecisionException(command)) return true
  if (approvedT0051UiException(command)) return true
  if (approvedDl0294Exception(command)) return true
  if (command !== COMMAND) return false
  try {
    if (!unaliased(MANIFEST)) return false
    return verifyReceiptException(command, JSON.parse(fs.readFileSync(MANIFEST, 'utf8')))
  } catch { return false }
}
