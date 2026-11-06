// agents/scripts/__tests__/vuda-receipt-policy.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { COMMAND, REQUEST, LEAD, RECEIPT, PIN_PATHS, verifyReceiptException, unaliased } from '../vuda-receipt-policy.mjs'

function fixture() {
  const receipt = { requestId: REQUEST, target: LEAD, expectedAck: { request_id: REQUEST, lead_uuid: LEAD },
    codeHome: 'D:/cx', attempts: 1, message: REQUEST, sentAt: '2026-11-06T06:17:43.526Z' }
  const manifest = { enabled: true, requestId: REQUEST, lead: LEAD,
    files: PIN_PATHS.map(file => ({ file, sha256: createHash('sha256').update('audited').digest('hex') })) }
  const io = { existsSync: () => true, realpathSync: file => file,
    lstatSync: () => ({ isSymbolicLink: () => false, isFile: () => true, size: 100 }),
    readFileSync: file => file === RECEIPT ? JSON.stringify(receipt) : Buffer.from('audited') }
  return { receipt, manifest, io, env: {} }
}
test('only the exact approved command with audited code and identity passes', () => {
  const f = fixture()
  assert.equal(verifyReceiptException(COMMAND, f.manifest, f), true)
  f.manifest.enabled = false
  assert.equal(verifyReceiptException(COMMAND, f.manifest, f), false)
})
for (const mutation of [
  c => c + ' extra', c => c + '; echo changed', c => c + ' | more', c => c + ' > output.json',
  c => c.replace('--read-only', '--record'), c => c.replace(' --read-only', ''), c => c.replace(REQUEST, 'another-request'),
  c => c.replace('C:/Users/', 'C:/Users/../Users/'), c => c.replace('node.exe', 'other.exe'),
  c => c.replace('--disable-warning', '--import=preload.mjs --disable-warning'),
]) test('command mutation remains denied: ' + mutation(COMMAND).slice(-95), () => {
  const f = fixture()
  assert.equal(verifyReceiptException(mutation(COMMAND), f.manifest, f), false)
})
for (const key of ['NODE_OPTIONS', 'NODE_PATH', 'VUDA_CODEX_BIN', 'VUDA_CONTROL_ROOT', 'VUDA_LEAD_UUID', 'VUDA_LEAD_OWNER', 'VUDA_CODEX_HOME', 'VUDA_STATE_DIR', 'VF_DB_APPROVAL_DIR']) {
  test('environment override denied: ' + key, () => {
    const f = fixture(); f.env[key] = 'untrusted'
    assert.equal(verifyReceiptException(COMMAND, f.manifest, f), false)
  })
}
test('modified code, receipt identity, repeated send metadata and oversized input fail closed', () => {
  for (const mutate of [f => { f.manifest.files[0].sha256 = '0'.repeat(64) }, f => { f.receipt.requestId = 'wrong' },
    f => { f.receipt.target = 'wrong' }, f => { f.receipt.expectedAck.lead_uuid = 'wrong' },
    f => { f.receipt.attempts = 2 }, f => { f.receipt.codeHome = 'D:/other' },
    f => { f.io.lstatSync = () => ({ isSymbolicLink: () => false, isFile: () => true, size: 262145 }) }]) {
    const f = fixture(); mutate(f)
    assert.equal(verifyReceiptException(COMMAND, f.manifest, f), false)
  }
})
test('an omitted dependency hash is rejected', () => {
  const f = fixture(); f.manifest.files.pop()
  assert.equal(verifyReceiptException(COMMAND, f.manifest, f), false)
})
test('ancestor junction, leaf symlink and canonical-path mismatch are rejected', () => {
  const f = fixture()
  f.io.lstatSync = file => ({ isSymbolicLink: () => path.basename(file) === 'verification', isFile: () => true, size: 100 })
  assert.equal(verifyReceiptException(COMMAND, f.manifest, f), false)
  assert.equal(unaliased(RECEIPT, { ...f.io, lstatSync: () => ({ isSymbolicLink: () => true }) }), false)
  assert.equal(unaliased(RECEIPT, { ...f.io, realpathSync: () => 'D:/other' }), false)
})
