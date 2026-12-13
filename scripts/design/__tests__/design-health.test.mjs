// scripts/design/__tests__/design-health.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { areaOf, measure, regressions } from '../design-health.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const BASELINE = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/design/design-health.baseline.json'), 'utf8'))

test('main platform does not add hex colours, off-scale font sizes or !important beyond the baseline', () => {
  const worse = regressions(measure(ROOT), BASELINE)
  assert.deepEqual(worse, [], `디자인 체계가 기준선보다 나빠졌다 — 토큰·타입 스케일을 쓰거나, 줄였다면 기준선을 낮춘다:\n${worse.join('\n')}`)
})

test('areas split play, admin, csat and learner by path', () => {
  assert.equal(areaOf('apps/web/src/components/kids/play-home.css'), 'play')
  assert.equal(areaOf('apps/web/src/app/admin/page.tsx'), 'admin')
  assert.equal(areaOf('apps/web/src/app/(app)/csat/page.tsx'), 'csat')
  assert.equal(areaOf('apps/web/src/components/library/books/BookCard.tsx'), 'learner')
})

test('regressions only report ratcheted areas and keys that grew', () => {
  const base = { byArea: { learner: { hexLiterals: 5, arbitraryFontSize: 3, importantRules: 1 }, play: { hexLiterals: 1, arbitraryFontSize: 1, importantRules: 0 } } }
  const now = { byArea: { learner: { hexLiterals: 4, arbitraryFontSize: 4, importantRules: 1 }, play: { hexLiterals: 99, arbitraryFontSize: 9, importantRules: 9 } } }
  assert.deepEqual(regressions(now, base), ['learner.arbitraryFontSize 3 → 4'])
})
