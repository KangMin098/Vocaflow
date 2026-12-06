// scripts/textbook/__tests__/cover-art-checks.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Jimp } from 'jimp'
import { runChecks, parseYesNo, hamming, hueDiff, CONTRAST_MIN } from '../cover-art-checks.mjs'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cover-checks-'))
const no = () => ({ answer: 'no' })
// 무늬 있는 그림(무작위 잡음 + 위쪽 흰 띠) — 단색이면 PNG 가 작아 바이트 검사에 걸린다.
async function make(name, w, h, [r, g, b], { topWhite = false, seed = 1 } = {}) {
  const img = new Jimp({ width: w, height: h, color: 0xffffffff })
  let s = seed
  const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
  const d = img.bitmap.data
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, white = topWhite && y < h * 0.2, k = 0.75 + rnd() * 0.25
    d[i] = white ? 250 : r * k; d[i + 1] = white ? 250 : g * k; d[i + 2] = white ? 250 : b * k; d[i + 3] = 255
  }
  const p = path.join(dir, name)
  await img.write(p)
  return p
}

test('주황 2:3 그림 — 통과 · 위 흰 띠는 잉크 대비 충분', async () => {
  const p = await make('ok.png', 640, 960, [230, 120, 30], { topWhite: true })
  const r = await runChecks(p, { brandHue: 28, textZones: [{ x: 0.1, y: 0.02, w: 0.8, h: 0.15 }], siblingsPhash: [], askText: no })
  assert.equal(r.passed, true, r.reasons.join())
  assert.equal(r.checks.contrast.needsScrim, false)
  assert.ok(r.checks.hue.diff < 10)
})

test('비율 어긋남 · 작은 크기는 탈락', async () => {
  const p = await make('sq.png', 400, 400, [230, 120, 30])
  const r = await runChecks(p, { askText: no })
  assert.ok(r.reasons.includes('file:aspect') && r.reasons.includes('file:small'))
  assert.equal(r.passed, false)
})

test('열리지 않는 파일은 탈락', async () => {
  const p = path.join(dir, 'bad.png'); fs.writeFileSync(p, 'not png')
  const r = await runChecks(p, { askText: no })
  assert.deepEqual(r.reasons, ['file:unreadable'])
})

test('글자 YES 탈락 · 판정 불가는 통과 아님', async () => {
  const p = await make('t.png', 640, 960, [230, 120, 30])
  assert.ok((await runChecks(p, { askText: () => ({ answer: 'yes' }) })).reasons.includes('text:found'))
  const u = await runChecks(p, { askText: () => { throw new Error('codex down') } })
  assert.equal(u.passed, false); assert.ok(u.reasons.includes('text:unknown'))
})

test('중간 휘도 글자 자리는 needsScrim 만 표시(탈락 아님)', async () => {
  const p = await make('mid.png', 640, 960, [150, 150, 150].map(() => 140))
  const r = await runChecks(p, { textZones: [{ x: 0, y: 0, w: 1, h: 0.2 }], askText: no })
  assert.equal(r.checks.contrast.needsScrim, true)
  assert.ok(Math.max(r.checks.contrast.zones[0].paper, r.checks.contrast.zones[0].ink) < CONTRAST_MIN)
  assert.ok(!r.reasons.some((x) => x.startsWith('contrast')))
})

test('파랑 그림 + 주황 브랜드 → 색 이탈 탈락', async () => {
  const p = await make('blue.png', 640, 960, [30, 80, 220])
  const r = await runChecks(p, { brandHue: 28, askText: no })
  assert.ok(r.reasons.includes('hue:off-brand'))
})

test('같은 그림은 닮음 경고, 다른 그림은 아님', async () => {
  const a = await make('a.png', 640, 960, [230, 120, 30], { topWhite: true })
  const base = await runChecks(a, { askText: no })
  const same = await runChecks(a, { siblingsPhash: [base.checks.similarity.phash], askText: no })
  assert.equal(same.checks.similarity.nearest, 0); assert.equal(same.checks.similarity.warn, true)
  const inv = (BigInt('0x' + base.checks.similarity.phash) ^ 0xffffffffffffffffn).toString(16).padStart(16, '0')
  assert.equal((await runChecks(a, { siblingsPhash: [inv], askText: no })).checks.similarity.warn, false)
})

test('보조 함수', () => {
  assert.equal(parseYesNo('blah\nNO\n'), 'no')
  assert.equal(parseYesNo('YES'), 'yes')
  assert.equal(parseYesNo('YES or NO'), 'unknown')
  assert.equal(parseYesNo(''), 'unknown')
  assert.equal(hamming('ff', '0f'), 4)
  assert.equal(hueDiff(350, 10), 20)
})

test('실제 글자색(zone.inks)이 있으면 그 색과의 대비로 판정 — 짙은 그림 위 짙은 글자는 needsScrim', async () => {
  const p = await make('dark.png', 640, 960, [30, 40, 90], { seed: 7 })
  const zone = { x: 0.1, y: 0.1, w: 0.8, h: 0.2 }
  const loose = await runChecks(p, { textZones: [zone], askText: no })
  assert.equal(loose.checks.contrast.needsScrim, false) // 종이색 글자를 가정하면 통과로 보인다
  const real = await runChecks(p, { textZones: [{ ...zone, inks: ['#1F2A5C', '#4A443E'] }], askText: no })
  assert.equal(real.checks.contrast.needsScrim, true)
  assert.ok(real.checks.contrast.zones[0].actual < CONTRAST_MIN)
})
