// apps/web/src/lib/csat/items/__tests__/case-line.test.ts
//
// 단독 문항의 「이번 사례」 한 줄 — item-v1 의 case_line 이 공개 뒤 자료(reveal.cue)까지 이어진다.
// 2026-12-23: 흐름 정의가 case_line 을 넘기지 않아 744문항에서 「이번 사례 —」 뒤가 비어 있었다.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { getBundle, itemRevealOf } from '@/lib/csat/bundles/load'

import { itemFlowId, itemFlowIds, itemV1Of } from '../flow'

const prev = process.env.CSAT_BUNDLE_SAMPLES
beforeEach(() => {
  process.env.CSAT_BUNDLE_SAMPLES = '1'
})
afterEach(() => {
  process.env.CSAT_BUNDLE_SAMPLES = prev
})

describe('이번 사례 한 줄', () => {
  it('모든 단독 문항에서 비어 있지 않고 case_line 과 같다', () => {
    const bad = itemFlowIds().filter((id) => {
      const cue = itemRevealOf(getBundle(itemFlowId(id))!, id)?.cue
      return !cue?.trim() || cue !== itemV1Of(id)?.case_line?.cue.trim()
    })
    expect(bad).toEqual([])
  })
})
