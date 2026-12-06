// scripts/csat/method/pilot/__tests__/reasons.test.mjs
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { REASON_BRANCHES, REASON_TO_BRANCH } from '../reasons.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../../../../..')
const forms = fs.readFileSync(path.join(ROOT, 'apps/web/src/lib/csat/pilot/forms.ts'), 'utf8')
const branches = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/web/src/lib/csat/method/ledger/lure-names.json'), 'utf8')).branches

test('대응표 키 = 화면 이유 7개(같은 순서)', () => {
  const line = forms.match(/PILOT_REASONS[^=]*=\s*\[([^\]]+)\]/)[1]
  const screen = [...line.matchAll(/'([^']+)'/g)].map((m) => m[1])
  assert.deepEqual(Object.keys(REASON_TO_BRANCH), screen)
  assert.equal(screen.length, 7)
})

test('값은 원장 갈래 이름이거나 null(느낌상)', () => {
  for (const [r, b] of Object.entries(REASON_TO_BRANCH)) {
    if (b === null) assert.match(r, /느낌상/)
    else assert.ok(branches.includes(b), `${b}`)
  }
  assert.equal(REASON_BRANCHES.size, 6)
})

test('tally — 쉬운 말 이유를 원장 갈래로 대어 센다', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pilot-tally-'))
  const rec = {
    schema: 'csat-pilot-v1', code: 'T-1', form: 'pre', started_at: 'a', finished_at: 'b',
    items: [{ item_id: '2024#36', branch: 'B', seen_before: false, evidence_picks: [{ sentence: 4, order: 1 }], answer: 4, eliminated: [{ option: 1, reason: '지문과 방향이 반대' }, { option: 2, reason: '느낌상 아닌 것 같아서' }], seconds: 10 },
      { item_id: '2016#33', branch: 'A', seen_before: false, evidence_picks: [{ sentence: 5, order: 1 }], answer: 1, eliminated: [{ option: 2, reason: '지문 밖 이야기' }, { option: 4, reason: '지문과 방향이 반대' }], seconds: 10 }],
  }
  const f = path.join(dir, 'r.json')
  fs.writeFileSync(f, JSON.stringify(rec))
  const out = JSON.parse(execFileSync(process.execPath, [path.join(HERE, '../tally.mjs'), f, '--json'], { encoding: 'utf8' }))
  const a = out.table.find((t) => t.갈래.startsWith('A'))
  assert.equal(a['첫 짚음=열쇠'], '1/1 (100%)')
  assert.equal(a['거른 이유=원장 갈래'], '1/2 (50%)') // 2: 지문 밖 = 원장 지문 밖 · 4: 원장 없는 서술 얹기
  const b = out.table.find((t) => t.갈래.startsWith('B'))
  assert.equal(b['느낌상 고름'], 1)
  assert.equal(b['목록 밖 갈래'], 2) // 순서 문항 오답 갈래(받을 말 없이 잇기 · 차례 거꾸로 놓기)는 7개 밖
  fs.writeFileSync(f, JSON.stringify({ ...rec, items: [{ ...rec.items[0], eliminated: [{ option: 1, reason: '방향·극성 뒤집기' }, { option: 2, reason: '느낌상 아닌 것 같아서' }] }] }))
  assert.throws(() => execFileSync(process.execPath, [path.join(HERE, '../tally.mjs'), f], { stdio: 'pipe' }))
})
