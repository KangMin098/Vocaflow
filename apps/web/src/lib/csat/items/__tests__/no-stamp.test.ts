// apps/web/src/lib/csat/items/__tests__/no-stamp.test.ts
//
// 도장 없는 단독 문항(item-v1 noStamp) — 분석본 오답에 함정 이름이 없는 2026#25 · 26 · 27 · 29 · 30 에만 켜지고,
// 흐름 정의 → 공개 뒤 자료로 이어져 화면(stampedTraps)이 함정 이름을 찍지 않는다. 다른 단독 문항은 그대로다.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { getBundle, itemRevealOf } from '@/lib/csat/bundles/load'
import { stampedTraps } from '@/lib/csat/bundles/model'

import { itemFlowDef, itemFlowId, itemFlowIds, itemV1Of } from '../flow'

const NO_STAMP = ['2026#25', '2026#26', '2026#27', '2026#29', '2026#30']
const TRAP_NAMES = ['어휘 함정', '반대 진술', '무관', '부분 사실', '지문 밖 상식', '주체 역전', '범위 과대', '범위 과소', '인과 역전']

const prev = process.env.CSAT_BUNDLE_SAMPLES
beforeEach(() => {
  process.env.CSAT_BUNDLE_SAMPLES = '1'
})
afterEach(() => {
  process.env.CSAT_BUNDLE_SAMPLES = prev
})

describe('item-v1 noStamp', () => {
  // 다른 회차도 분석본 오답에 함정 이름이 빈 문항은 noStamp 를 켠다(8a38aace4 · 화법 회차) — 정본 2026 안에서만 정확히 다섯
  it('2026 에서는 함정 이름이 빈 다섯 문항에만 켜진다', () => {
    for (const id of itemFlowIds().filter((x) => x.startsWith('2026#'))) expect(itemV1Of(id)?.noStamp === true, id).toBe(NO_STAMP.includes(id))
  })

  it('흐름 정의 · 공개 뒤 자료가 noStamp 를 싣고 화면에 찍을 함정 이름이 비워진다', () => {
    for (const id of NO_STAMP) {
      const flow = itemFlowId(id)
      expect(itemFlowDef(flow)?.noStamp, id).toBe(true)
      const r = itemRevealOf(getBundle(flow)!, id)!
      expect(r.noStamp, id).toBe(true)
      expect(stampedTraps(r, { '1': '반대 진술' })).toEqual({})
    }
  })

  it('다른 단독 문항은 함정 이름을 그대로 찍는다', () => {
    const other = itemFlowIds().find((id) => !NO_STAMP.includes(id))!
    const flow = itemFlowId(other)
    expect(itemFlowDef(flow)?.noStamp).toBeUndefined()
    const r = itemRevealOf(getBundle(flow)!, other)!
    expect(r.noStamp).toBeUndefined()
    // 도장 이름은 원장 오답 갈래 한 벌로 찍힌다
    expect(stampedTraps(r, { '1': '반대 진술' })).toEqual({ '1': '방향 뒤집기' })
  })

  it('도장 없는 문항의 오답 조각은 함정 이름도 「함정」도 말하지 않는다', () => {
    for (const id of NO_STAMP) {
      const text = JSON.stringify(itemV1Of(id)!.lecture!.lures)
      for (const n of TRAP_NAMES) expect(text, `${id} ${n}`).not.toContain(n)
      expect(text, id).not.toContain('함정')
    }
  })
})

describe('갈래가 「기타」인 오답', () => {
  it('도장을 찍지 않는다 — 강의가 이름 없이 풀어 말하는 오답이다', () => {
    const other = itemFlowIds().find((id) => !NO_STAMP.includes(id))!
    const r = itemRevealOf(getBundle(itemFlowId(other))!, other)!
    expect(stampedTraps(r, { '1': '반대 진술', '2': '세상에 없는 함정 이름' })).toEqual({ '1': '방향 뒤집기' })
  })
})
