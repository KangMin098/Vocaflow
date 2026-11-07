// agents/scripts/vuda-root-decision-policy.mjs
// One newly approved Root decision; closed approvals and general path protection stay unchanged.
import fs from 'node:fs'
import { PIN_FILES, commandFor as uiCommand, verifyT0051UiPolicy } from './vuda-t0051-ui-policy.mjs'
export { ROOT_THREAD, REPO, STATE } from './vuda-dl0294-policy.mjs'
export const ROOT_DECISION = {
  requestId: '9dc67bd6-6307-4952-a7c9-7acee9798f2b',
  digest: '4c1bfe2587415558956b82612975da4ba56c9cc326b5ca1f859811c76cd90a5d',
  messageHash: 'e43ae0dab336b92a8be95d9303760fb7567fec8809a978ca1dc33e5e53b23409',
  approvedAt: '2026-11-07T08:49:20.000Z', expires: '2026-11-07T12:49:20.000Z',
  scope: 'EXISTING_ROOT_PRODUCT_WORK_PACKAGE_DECISION_ONLY', stateKey: 'rootProductDecision', cliMode: 'root-decision',
  manifest: 'D:/workspace/Vocaflow-main-serving/agents/policies/vuda-root-decision.json',
  pinFiles: [...PIN_FILES, 'D:/workspace/Vocaflow-main-serving/agents/scripts/vuda-root-decision-policy.mjs',
    'D:/workspace/Vocaflow-main-serving/scripts/vuda/root-decision.mjs'],
}
export const commandFor = action => uiCommand(action, ROOT_DECISION)
export const verifyRootDecisionPolicy = (command, manifest, options = {}) =>
  verifyT0051UiPolicy(command, manifest, { ...options, profile: ROOT_DECISION })
export function approvedRootDecisionException(command) {
  if (!['activate', 'dispatch', 'collect', 'close'].some(a => command === commandFor(a))) return false
  try { return verifyRootDecisionPolicy(command, JSON.parse(fs.readFileSync(ROOT_DECISION.manifest, 'utf8'))) } catch { return false }
}
