// agents/scripts/vuda-t0529-policy.mjs
// Newly approved T-0529 initial Root instruction; closed approvals and general path protection stay unchanged.
import fs from 'node:fs'
import { PIN_FILES, commandFor as uiCommand, verifyT0051UiPolicy } from './vuda-t0051-ui-policy.mjs'
export { ROOT_THREAD, REPO, STATE } from './vuda-dl0294-policy.mjs'
export const T0529 = {
  requestId: '447230a2-f56b-49ae-8edd-02687e51524e',
  digest: '6ef0177a2b3f6807d2dce2ea4a6a5d8efde0563c529f9453d996de5b417fe70b',
  messageHash: '1704f3ccd21373c22a54deff45ea27bd78793570e91c6c60bfaea82eab835fcb',
  approvedAt: '2026-11-07T09:45:14.000Z', expires: '2026-11-07T17:45:14.000Z',
  scope: 'T0529_SCOPED_PRODUCT_EXECUTION', stateKey: 't0529ProductExecution', cliMode: 't0529',
  manifest: 'D:/workspace/Vocaflow-main-serving/agents/policies/vuda-t0529.json',
  pinFiles: [...PIN_FILES, 'D:/workspace/Vocaflow-main-serving/agents/scripts/vuda-root-decision-policy.mjs',
    'D:/workspace/Vocaflow-main-serving/agents/scripts/vuda-t0529-policy.mjs',
    'D:/workspace/Vocaflow-main-serving/scripts/vuda/t0529.mjs'],
}
export const commandFor = action => uiCommand(action, T0529)
export const verifyT0529Policy = (command, manifest, options = {}) =>
  verifyT0051UiPolicy(command, manifest, { ...options, profile: T0529 })
export function approvedT0529Exception(command) {
  if (!['activate', 'dispatch', 'collect', 'close'].some(a => command === commandFor(a))) return false
  try { return verifyT0529Policy(command, JSON.parse(fs.readFileSync(T0529.manifest, 'utf8'))) } catch { return false }
}
