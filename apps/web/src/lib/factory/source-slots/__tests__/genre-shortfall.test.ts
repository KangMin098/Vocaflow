// apps/web/src/lib/factory/source-slots/__tests__/genre-shortfall.test.ts
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
// 스크립트 쪽 정본(_shortfall.mjs)과 같은 결과인지 대 본다.
import * as Mjs from '../../../../../../../scripts/source-genre/_shortfall.mjs'
import {
  baselineRatios, BUNDLE_CONFUSION, BUNDLE_CONFUSION_SAMPLE, bundleOf, genreCell, genreCountsBySlot, haveByBundle, slotShortfall,
} from '../genre-shortfall'

// .mjs 는 타입이 없어 추론이 좁다 — 대조에 쓰는 꼴만 적는다.
type Fn = (...a: unknown[]) => unknown
const M = Mjs as unknown as {
  bundleOf: Fn; haveByBundle: Fn; slotShortfall: Fn
  baselineRatios: (rows: unknown) => Record<string, { ratio: Record<string, number> }>
}

const rows = [
  { type_id: 'R-CLAIM', mode: 'argument', register: 'essay' }, { type_id: 'R-CLAIM', mode: 'argument', register: 'academic' },
  { type_id: 'R-CLAIM', mode: 'argument', register: 'essay' }, { type_id: 'R-CLAIM', mode: null, register: null },
  { type_id: 'R-CHART', mode: 'chart', register: 'news' },
]

// 혼동표 파일은 work/(gitignore) 산출물이라 저장소에 없을 수 있다 — 있으면 상수와 대 보고, 없으면 그 대조만 건너뛴다(건너뜀은 통과가 아니다).
const CONFUSION_FILE = path.resolve(__dirname, '../../../../../../../scripts/source-genre/work/ledger-300-bundle-confusion.json')
const confusionJson: Record<string, Record<string, number>> | null = fs.existsSync(CONFUSION_FILE) ? JSON.parse(fs.readFileSync(CONFUSION_FILE, 'utf8')) : null

describe('스크립트(_shortfall.mjs)와 같은 셈', () => {
  it.runIf(confusionJson)('보정 계수 상수 = 혼동표 파일', () => {
    expect(BUNDLE_CONFUSION).toEqual(confusionJson)
  })
  it('보정 계수 상수 · 표본 299', () => {
    const total = Object.values(BUNDLE_CONFUSION as Record<string, Record<string, number>>).flatMap((r) => Object.values(r)).reduce((a, b) => a + b, 0)
    expect(total).toBe(BUNDLE_CONFUSION_SAMPLE)
  })
  it('bundleOf · baselineRatios · haveByBundle · slotShortfall', () => {
    for (const [m, r] of [['argument', 'essay'], ['exposition', null], ['practical', null], ['narrative', 'academic'], [null, 'news'], ['exposition', 'news']] as const) {
      expect(bundleOf(m, r)).toBe(M.bundleOf(m, r))
    }
    const ts = baselineRatios(rows)
    const js = M.baselineRatios(rows)
    expect(ts['R-CLAIM'].ratio).toEqual(js['R-CLAIM'].ratio)
    expect(ts['R-CLAIM'].judged).toBe(3)
    const have = { expository: 100, argumentative: 30, other: 5, weird: 7 }
    expect(haveByBundle(have)).toEqual(M.haveByBundle(have, BUNDLE_CONFUSION))
    expect(haveByBundle(have, null)).toEqual(M.haveByBundle(have, null))
    const h = haveByBundle(have)
    expect(slotShortfall({ needed: 90, ratio: ts['R-CLAIM'].ratio, have: h })).toEqual(M.slotShortfall({ needed: 90, ratio: js['R-CLAIM'].ratio, have: h }))
  })
  it('묶음 행(n)은 가중', () => {
    expect(baselineRatios([{ type_id: 'T', mode: 'argument', register: 'essay', n: 3 }, { type_id: 'T', mode: 'exposition', register: 'academic', n: 1 }]).T.ratio.essay).toBe(0.75)
  })
})

describe('genreCell — 갈래 기준 판정', () => {
  const ratio = baselineRatios(rows)['R-CLAIM'].ratio // 에세이 2/3 · 학술 1/3
  it('보유 합이 넉넉해도 갈래 하나라도 모자라면 충분이 아님 · 모자람 글', () => {
    const g = genreCell({ type: 'claim', needed: 30, verdict: 'enough' }, { research_report: 1000 }, ratio)
    expect(g.verdict).toBe('read')
    expect(g.gapText).toMatch(/^에세이 20/)
    expect(g.matchedHave).toBeLessThan(30)
  })
  it('설계 글 유형은 write 로 · 갈래가 다 차면 그대로', () => {
    expect(genreCell({ type: 'order_choice', needed: 3, verdict: 'enough' }, {}, ratio).verdict).toBe('write')
    const full = genreCell({ type: 'claim', needed: 3, verdict: 'enough' }, { argumentative: 1000, expository: 1000 }, ratio)
    expect(full.verdict).toBe('enough')
    expect(full.gapText).toBeNull()
    expect(full.matchedHave).toBe(3)
  })
  it('기출 비율이 없으면 판정 그대로', () => {
    expect(genreCell({ type: 'purpose', needed: 10, verdict: 'enough' }, {}, null).verdict).toBe('enough')
  })
  it('RPC 행 → 자리별 genre 수', () => {
    const m = genreCountsBySlot([{ band: 'top', type: 'claim', genre: 'expository', n: 3 }, { band: 'top', type: 'claim', genre: null, n: 2 }, { band: 'top', type: '*', genre: 'expository', n: 9 }])
    expect(m.get('top:claim')).toEqual({ expository: 3, other: 2 })
    expect(m.get('top:*')).toEqual({ expository: 9 })
  })
})
