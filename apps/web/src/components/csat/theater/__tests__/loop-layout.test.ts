// apps/web/src/components/csat/theater/__tests__/loop-layout.test.ts
// 한 바퀴 배치 — 넓은 화면은 지문이 늘 보여 지도 칸을 빼고, 마치기 · 다음 문항은 「얻은 것」 에서만
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { contrastOnPaperFor, loopHoldsNavFor, paperVisible } from '../loop-layout'

describe('contrastOnPaperFor', () => {
  const base = { v2: true, contrastOn: true, paperReady: true, mapSentences: 8 }
  it('넓은 화면은 지문을 접어 둔 상태값과 무관하게 지문 위 대조(지도 칸 없음)', () => {
    expect(contrastOnPaperFor({ ...base, paperShown: paperVisible(false, false) })).toBe(true)
  })
  it('좁은 화면에서 지문을 접었거나 지문이 없으면 막대 지도', () => {
    expect(contrastOnPaperFor({ ...base, paperShown: paperVisible(false, true) })).toBe(false)
    expect(contrastOnPaperFor({ ...base, paperShown: true, paperReady: false })).toBe(false)
    expect(contrastOnPaperFor({ ...base, paperShown: true, mapSentences: 0 })).toBe(false)
    expect(contrastOnPaperFor({ ...base, paperShown: true, v2: false })).toBe(false)
  })
})

describe('loopHoldsNavFor', () => {
  const base = { v2: true, hasLoop: true, finished: false, contrastOn: true, loopDone: false }
  it('대조 · 기준 · 적용 동안은 감추고 얻은 것에서만 낸다', () => {
    for (const step of ['contrast', 'criterion', 'apply'] as const) expect(loopHoldsNavFor({ ...base, step })).toBe(true)
    expect(loopHoldsNavFor({ ...base, step: 'summary' })).toBe(false)
  })
  it('얻은 것에 닿은 뒤 앞 단계로 돌아가면 다시 감춘다', () => {
    expect(loopHoldsNavFor({ ...base, step: 'criterion', loopDone: true })).toBe(true)
  })
  it('대조를 나간 뒤 · 마친 문항 · v2 아님은 그대로', () => {
    expect(loopHoldsNavFor({ ...base, contrastOn: false, step: 'contrast', loopDone: true })).toBe(false)
    expect(loopHoldsNavFor({ ...base, contrastOn: false, step: 'contrast' })).toBe(true)
    expect(loopHoldsNavFor({ ...base, finished: true, step: 'contrast' })).toBe(false)
    expect(loopHoldsNavFor({ ...base, v2: false, step: 'contrast' })).toBe(false)
  })
})

describe('hidden 이 display 규칙에 지지 않는다', () => {
  it('itemActionRow · frameHead · frameCrumb · toolBtn 의 [hidden] 은 display:none', () => {
    const css = readFileSync(join(__dirname, '..', 'theater.module.css'), 'utf8')
    const rule = css.split(/\r?\n/).find((l) => l.startsWith('.itemActionRow[hidden]')) ?? ''
    expect(rule).toContain('display: none')
    for (const c of ['frameHead', 'frameCrumb', 'toolBtn']) expect(rule).toContain(`.${c}[hidden]`)
  })
})
