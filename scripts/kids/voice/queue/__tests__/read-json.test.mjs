// scripts/kids/voice/queue/__tests__/read-json.test.mjs
// 21차: 있는 파일을 못 읽으면 fallback(옛 값) 대신 멈춘다 — 옛 장부로 덮어 다른 run 의 변경을 지우지 않게.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { readJsonFile } from '../queue.mjs'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rjf-'))
test('없는 파일 = fallback', () => { assert.deepEqual(readJsonFile(path.join(dir, 'none.json'), { a: 1 }), { a: 1 }) })
test('있는 파일 = 그 값', () => { const f = path.join(dir, 'ok.json'); fs.writeFileSync(f, '{"b":2}'); assert.deepEqual(readJsonFile(f, { a: 1 }), { b: 2 }) })
test('깨진 파일 = 다시 읽다 멈춤(fallback 아님)', () => { const f = path.join(dir, 'bad.json'); fs.writeFileSync(f, '{"b":'); assert.throws(() => readJsonFile(f, { a: 1 }, { tries: 2, waitMs: 1 }), /옛 값으로 덮지 않으려 멈춤/) })
