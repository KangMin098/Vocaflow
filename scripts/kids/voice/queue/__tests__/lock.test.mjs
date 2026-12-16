// scripts/kids/voice/queue/__tests__/lock.test.mjs
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

import { acquireLock, releaseLock } from '../lock.mjs'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'voice-lock-'))
test.after(() => fs.rmSync(dir, { recursive: true, force: true }))
const T0 = new Date('2026-12-16T08:07:00Z')

test('두 번째 run 은 잠금을 못 잡는다 · 풀면 다시 잡힌다', () => {
  const file = path.join(dir, 'a.lock')
  const a = acquireLock({ file, now: () => T0, pid: 111 })
  assert.equal(a.ok, true)
  const b = acquireLock({ file, now: () => new Date(T0.getTime() + 60e3), pid: 222 })
  assert.equal(b.ok, false); assert.equal(b.holder.pid, 111)
  releaseLock({ file, pid: 222 }) // 남의 잠금은 풀지 않는다
  assert.ok(fs.existsSync(file))
  a.release()
  assert.equal(fs.existsSync(file), false)
  assert.equal(acquireLock({ file, now: () => T0, pid: 222 }).ok, true)
})

test('2시간 넘은 잠금·깨진 잠금은 넘겨받는다', () => {
  const file = path.join(dir, 'b.lock')
  assert.equal(acquireLock({ file, now: () => T0, pid: 1 }).ok, true)
  assert.equal(acquireLock({ file, now: () => new Date(T0.getTime() + 2 * 3600e3 - 1000), pid: 2 }).ok, false)
  const c = acquireLock({ file, now: () => new Date(T0.getTime() + 2 * 3600e3 + 1000), pid: 3 })
  assert.equal(c.ok, true); assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).pid, 3)
  fs.writeFileSync(file, 'garbage')
  assert.equal(acquireLock({ file, now: () => T0, pid: 4 }).ok, true)
})
