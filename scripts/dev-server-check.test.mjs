// scripts/dev-server-check.test.mjs — a stale owner file must not certify an old worktree's server.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { checkDevServerOrigin } from './dev-server-check.mjs'

const mainWorktree = 'D:/workspace/Vocaflow-main-serving'
const owner = { pid: 123, cwd: 'D:\\workspace\\Vocaflow-main-serving\\apps\\web' }
const check = options => checkDevServerOrigin({ mainWorktree, owner, listenerPids: [123], ...options })

test('canonical cwd and the actual listening PID must both match', () => {
  assert.equal(check({}).ok, true)
  assert.equal(check({ listenerPids: [123, 123] }).ok, true)
  assert.equal(check({ owner: { ...owner, cwd: 'd:/WORKSPACE/Vocaflow-main-serving/apps/web/' } }).ok, true)
})
test('the observed incident: stale canonical owner plus an old worktree listener fails', () => {
  assert.equal(check({ listenerPids: [456] }).reason, 'wrong_listener')
  assert.equal(check({ owner: { pid: 456, cwd: 'D:/workspace/Vocaflow/apps/web' }, listenerPids: [456] }).reason, 'wrong_directory')
})
test('missing owner, no listener, and conflicting IPv4/IPv6 owners cannot pass', () => {
  assert.equal(check({ owner: null }).reason, 'missing_owner')
  assert.equal(check({ owner: { cwd: owner.cwd } }).reason, 'missing_owner')
  assert.equal(check({ listenerPids: [] }).reason, 'wrong_listener')
  assert.equal(check({ listenerPids: [123, 456] }).reason, 'wrong_listener')
})

test('the grouped main and its compatibility junction identify the same server', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vf-main-origin-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const grouped = path.join(root, 'projects', 'vocaflow', 'main')
  fs.mkdirSync(path.join(grouped, 'apps', 'web'), { recursive: true })
  const legacy = path.join(root, 'Vocaflow-main-serving')
  fs.symlinkSync(grouped, legacy, process.platform === 'win32' ? 'junction' : 'dir')
  const movedOwner = { pid: 123, cwd: path.join(legacy, 'apps', 'web') }
  assert.equal(checkDevServerOrigin({ mainWorktree: grouped, owner: movedOwner, listenerPids: [123] }).ok, true)
  assert.equal(checkDevServerOrigin({ mainWorktree: grouped, owner: movedOwner, listenerPids: [456] }).reason, 'wrong_listener')
  const other = path.join(root, 'Vocaflow', 'apps', 'web')
  fs.mkdirSync(other, { recursive: true })
  assert.equal(checkDevServerOrigin({ mainWorktree: grouped, owner: { ...movedOwner, cwd: other }, listenerPids: [123] }).reason, 'wrong_directory')
})
