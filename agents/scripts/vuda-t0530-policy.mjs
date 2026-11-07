// agents/scripts/vuda-t0530-policy.mjs
// Newly approved T-0529 initial Root instruction; closed approvals and general path protection stay unchanged.
import fs from 'node:fs'
import { PIN_FILES, commandFor as uiCommand, verifyT0051UiPolicy } from './vuda-t0051-ui-policy.mjs'
export { ROOT_THREAD, REPO, STATE } from './vuda-dl0294-policy.mjs'
export const T0530 = {
  requestId: '2942c9e7-d238-4cda-a667-552ad5d21ed3',
  digest: '6bbf2a78019e16a2325194b8cfdfcdcc184f81121ab7ce36f92e5abe2638bc13',
  messageHash: '38eb08899211ad3f758c7b8652ad7c2c9e1ee4dd6fba906dc9879a71f9fa9c2d',
  approvedAt: '2026-11-07T10:34:43.000Z', expires: '2026-11-07T14:34:43.000Z',
  scope: 'T0530_SCOPED_INTEGRATION_PREREQUISITE', stateKey: 't0530IntegrationPrerequisite', cliMode: 't0530',
  manifest: 'D:/workspace/Vocaflow-main-serving/agents/policies/vuda-t0530.json',
  pinFiles: [...PIN_FILES, 'D:/workspace/Vocaflow-main-serving/agents/scripts/vuda-t0529-policy.mjs', 'D:/workspace/Vocaflow-main-serving/agents/scripts/vuda-root-decision-policy.mjs',
    'D:/workspace/Vocaflow-main-serving/agents/scripts/vuda-t0530-policy.mjs',
    'D:/workspace/Vocaflow-main-serving/scripts/vuda/t0530.mjs'],
}
export const commandFor = action => uiCommand(action, T0530)
export const verifyT0530Policy = (command, manifest, options = {}) =>
  verifyT0051UiPolicy(command, manifest, { ...options, profile: T0530 })
export function approvedT0530Exception(command) {
  if (!['activate', 'dispatch', 'collect', 'close'].some(a => command === commandFor(a))) return false
  try { return verifyT0530Policy(command, JSON.parse(fs.readFileSync(T0530.manifest, 'utf8'))) } catch { return false }
}
