// agents/scripts/__tests__/vuda-runtime-observe-policy.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { OBSERVATION as O, verifyRuntimeObservation } from '../vuda-runtime-observe-policy.mjs'

const command = JSON.parse(fs.readFileSync(new URL('../../policies/vuda-runtime-observe.json', import.meta.url), 'utf8')).auditCommand
test('every static local dependency of the exact CLI and guard is hash pinned', () => {
  const visited = new Set()
  function visit(file) {
    file = path.resolve(file).replaceAll('\\', '/')
    if (visited.has(file)) return
    visited.add(file)
    assert.ok(O.files.includes(file), 'missing pin: ' + file)
    for (const match of fs.readFileSync(file, 'utf8').matchAll(/(?:from\s*|import\s*)['"](\.[^'"]+)['"]/g)) {
      visit(path.resolve(path.dirname(file), match[1]))
    }
  }
  for (const file of ['scripts/vuda/cli.mjs', 'agents/scripts/guard.mjs', 'agents/scripts/vuda-runtime-observe-policy.mjs']) visit(file)
})
function fixture() {
  const manifest = { enabled: true, requestId: O.requestId, digest: O.digest, packageId: O.packageId,
    notBefore: O.notBefore, expires: O.expires, auditCommand: command,
    independentReview: { passed: true }, securityRegression: { passed: true },
    files: O.files.map(file => ({ file, sha256: createHash('sha256').update('audited').digest('hex') })) }
  const io = { existsSync: () => true, realpathSync: file => file,
    lstatSync: () => ({ isSymbolicLink: () => false }), readFileSync: () => Buffer.from('audited') }
  return { manifest, io, env: {}, at: '2026-11-07T13:00:00.000Z' }
}
test('only the reviewed exact invocation, fixed window and code pins pass', () => {
  const f = fixture()
  assert.equal(verifyRuntimeObservation(command, f.manifest, f), true)
  for (const suffix of [' extra', '; echo changed', ' | more', ' > changed.json']) {
    assert.equal(verifyRuntimeObservation(command + suffix, f.manifest, f), false)
  }
})
test('authorization, evidence and replay controls fail closed', () => {
  for (const change of [
    f => { f.manifest.enabled = false }, f => { f.manifest.requestId = 'wrong' },
    f => { f.manifest.digest = 'wrong' }, f => { f.manifest.packageId = 'wrong' },
    f => { f.manifest.consumed = { pid: 10 } }, f => { f.manifest.independentReview.passed = false },
    f => { f.manifest.securityRegression.passed = false }, f => { f.manifest.expires = '2026-11-08T16:30:15.000Z' },
    f => { f.at = O.expires }, f => { f.at = 'invalid' }, f => { f.at = '2026-11-07T12:00:00Z' },
    f => { f.manifest.files.pop() }, f => { f.manifest.files[0].sha256 = '0'.repeat(64) },
    f => { f.manifest.files.reverse() }, f => { f.io.lstatSync = () => ({ isSymbolicLink: () => true }) },
    f => { f.io.realpathSync = () => 'D:/aliased' },
  ]) {
    const f = fixture(); change(f)
    assert.equal(verifyRuntimeObservation(command, f.manifest, f), false)
  }
})
test('preloads, environment overrides and altered embedded program are denied', () => {
  for (const key of ['NODE_OPTIONS', 'NODE_PATH', 'NODE_V8_COVERAGE', 'NODE_REDIRECT_WARNINGS', 'NODE_COMPILE_CACHE',
    'VUDA_STATE_DIR', 'VUDA_CODEX_BIN', 'VF_DB_APPROVAL_DIR', 'GIT_CONFIG_COUNT']) {
    const f = fixture(); f.env[key] = 'untrusted'
    assert.equal(verifyRuntimeObservation(command, f.manifest, f), false)
  }
  for (const altered of [command.replace('--input-type=module', '--import=bad.mjs --input-type=module'),
    command.replace('maxMessages:0', 'maxMessages:1'), command.replace('/state.json', '/other.json')]) {
    const f = fixture(); f.manifest.auditCommand = altered
    assert.notEqual(altered, command)
    assert.equal(verifyRuntimeObservation(altered, f.manifest, f), false)
  }
})
