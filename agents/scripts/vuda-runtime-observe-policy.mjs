// agents/scripts/vuda-runtime-observe-policy.mjs
// One reviewed tool invocation of existing APIs; no general shell/Node/state allowance.
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { PIN_FILES as BASE_PINS, canonical, REPO, STATE } from './vuda-dl0294-policy.mjs'
export const OBSERVATION = {
  requestId: '83c8526e-1afb-4348-aaa2-980ff1000fe3',
  digest: '569866cae3c97134c203591616afe00276c933eb6c2b28a46b1446aa54647ec3',
  packageId: 'VUDA-RUNTIME-OBSERVE-20261107-01',
  notBefore: '2026-11-07T12:30:15.000Z', expires: '2026-11-07T16:30:15.000Z',
  commandSha256: 'dc18a5e9b6c7406bef3759c878af5ede3e35d2e366303499b7c25d7aae90c945',
  manifest: `${REPO}/agents/policies/vuda-runtime-observe.json`,
  state: STATE,
  files: [...BASE_PINS, ...['vuda-t0051-ui-policy', 'vuda-root-decision-policy', 'vuda-t0529-policy', 'vuda-t0530-policy',
    'vuda-runtime-observe-policy'].map(n => `${REPO}/agents/scripts/${n}.mjs`)],
}
const digest = text => createHash('sha256').update(text).digest('hex')
export function verifyRuntimeObservation(command, manifest, { io = fs, env = process.env, at = new Date().toISOString() } = {}) {
  try {
    if (manifest?.enabled !== true || manifest.requestId !== OBSERVATION.requestId || manifest.digest !== OBSERVATION.digest ||
      command !== manifest.auditCommand || digest(command) !== OBSERVATION.commandSha256 || manifest.packageId !== OBSERVATION.packageId || manifest.consumed ||
      manifest.notBefore !== OBSERVATION.notBefore || manifest.expires !== OBSERVATION.expires ||
      manifest.independentReview?.passed !== true || manifest.securityRegression?.passed !== true ||
      !Number.isFinite(Date.parse(at)) || Date.parse(at) < Date.parse(manifest.notBefore) || Date.parse(at) >= Date.parse(manifest.expires) ||
      Date.parse(manifest.expires) - Date.parse(manifest.notBefore) !== 4 * 3600000) return false
    if (Object.entries(env).some(([key, value]) => value && !(/^GIT_PAGER$/i.test(key) && value === 'cat') &&
      (/^(VUDA_|GIT_|NODE_)/i.test(key) || /^VF_DB_APPROVAL_DIR$/i.test(key)))) return false
    if (!canonical(OBSERVATION.manifest, io) || !Array.isArray(manifest.files) || manifest.files.length !== OBSERVATION.files.length) return false
    for (const [i, file] of OBSERVATION.files.entries()) if (manifest.files[i]?.file !== file || !canonical(file, io) ||
      !/^[a-f0-9]{64}$/.test(manifest.files[i]?.sha256 || '') || digest(io.readFileSync(file)) !== manifest.files[i].sha256) return false
    return [STATE, STATE.replace(/state\.json$/, 'writer.lock')].every(p => canonical(p, io))
  } catch { return false }
}
export function approvedRuntimeObservationException(command) {
  if (digest(command) !== OBSERVATION.commandSha256) return false
  try { return verifyRuntimeObservation(command, JSON.parse(fs.readFileSync(OBSERVATION.manifest, 'utf8'))) } catch { return false }
}
