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
export const ROOT_RESUME = {
  ...ROOT_DECISION,
  requestId: 'bcbd78b9-970b-4a21-b1e1-cc4c1cfd18c9',
  digest: '51915a2c62939c367a1bb0d3dd2ce3e5e3b115c000d49c950b79bdc32bab7630',
  messageHash: '48abc93b01e09958201569847e6d15df48c0bd19084a92c4c34fc7e84ba0d8c6',
  approvedAt: '2026-11-07T14:33:00.000Z', expires: '2026-11-07T18:30:58.000Z',
  scope: 'READ_ONLY_EXISTING_ROOT_CONTINUATION_AND_ACK_RESULT_COLLECTION',
  stateKey: 'rootMasterPlanResume20261107', cliMode: 'root-resume',
  manifest: 'D:/workspace/Vocaflow-main-serving/agents/policies/vuda-root-resume.json',
  proposalSection: '마스터플랜 기존 Root 재개 — 한정 정책 결속 승인 대기 (2026-11-07)',
  baseCommit: 'e8c333aa2c0c705639a2e5b818db633e4dac697f',
  canon: { 'TASK_QUEUE.json': 'ab1bc8cfc09824d4b557a9ed9d8994935f6beff03d611736dc49dc9f6907c512',
    'OWNERSHIP_REGISTRY.json': '8c9e0c6b6867fc876ecc2d0af83d12447f93de280850a728e3d141f09d3bfe15',
    'DECISION_LOG.json': '1240480851536b995174fba062c7ca90fdf153fdb79cdc8b9a3d0467e63ec2e9' },
  pinFiles: [...new Set([...ROOT_DECISION.pinFiles, ...['vuda-t0529-policy', 'vuda-t0530-policy', 'vuda-runtime-observe-policy']
    .map(n => `D:/workspace/Vocaflow-main-serving/agents/scripts/${n}.mjs`)])],
}
export const ROOT_RECONNECT = {
  ...ROOT_RESUME,
  requestId: 'c7dacb0e-4850-453c-894a-35875c338a76',
  digest: 'dd3833d1028c2036b7752884d593a146e208908831a4a28955d7cda1054b3a2c',
  messageHash: '8b1bfb754bdd481b7dc8ceae69428ea141c89a175f6ccbd2ef5c1e67168ae5a7',
  approvedAt: '2026-11-07T15:52:39.000Z', expires: '2026-11-07T19:45:00.000Z',
  scope: 'ONE_READ_ONLY_R0_WORK_PACKAGE_DECISION_AND_RECEIPT_COLLECTION',
  stateKey: 'rootReconnect20261108', cliMode: 'root-reconnect',
  manifest: 'D:/workspace/Vocaflow-main-serving/agents/policies/vuda-root-reconnect.json',
  proposalSection: '기존 IDE Root 재연결 — 공식 결속 복원 및 한정 정책 승인안 (2026-11-08)',
  baseCommit: 'd1978f01c5cac43d9adbaa0ffd9d9a8b0f1dac6e',
  bindingContract: 'e615ced934f2bbdd55286deb2ff33c3b3b4d7acf14789723bf811207b0f259ea',
  canon: { ...ROOT_RESUME.canon, 'OWNERSHIP_REGISTRY.json': '442d75a2e2457e4167549a0b60eca764aff86f4af66a4d8eeddca24d8ab807f0' },
}
export const commandFor = (action, profile = ROOT_DECISION) => uiCommand(action, profile)
export const verifyRootDecisionPolicy = (command, manifest, options = {}) => {
  const profile = options.profile || ROOT_DECISION
  if (![ROOT_DECISION, ROOT_RESUME, ROOT_RECONNECT].includes(profile)) return false
  if ([ROOT_RESUME, ROOT_RECONNECT].includes(profile) && Object.entries(options.env || process.env).some(([k, v]) => v && /^NODE_/i.test(k))) return false
  return verifyT0051UiPolicy(command, manifest, { ...options, profile })
}
export function approvedRootDecisionException(command) {
  const profile = [ROOT_DECISION, ROOT_RESUME, ROOT_RECONNECT].find(p => ['activate', 'dispatch', 'collect', 'close'].some(a => command === commandFor(a, p)))
  if (!profile) return false
  try { return verifyRootDecisionPolicy(command, JSON.parse(fs.readFileSync(profile.manifest, 'utf8')), { profile }) } catch { return false }
}
