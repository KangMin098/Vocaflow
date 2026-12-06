// apps/web/src/lib/csat/bundles/__tests__/chart-01.test.ts
//
// 도표 묶음(지시 10) — 함정 도장 없음(noStamp)은 chart-01 에만 켜지고, 다른 묶음의 함정 이름 규칙은 그대로다.
// 장문 빈칸 두 개(X-BLANK2)는 묶음 없이 단독 문항으로 열린다 — blank-01 마침 화면과 목록 화면이 그 문항을 가리킨다.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import chartDef from '../chart-01.json'
import chartLecture from '../chart-01.lecture.json'
import { BUNDLE_IDS, getBundle, itemRevealOf, publicBundleOf, standaloneEntries } from '../load'
import { stampedTraps, type BundleDef, type CalcScene } from '../model'

const def = chartDef as unknown as BundleDef
const prev = process.env.CSAT_BUNDLE_SAMPLES
beforeEach(() => {
  process.env.CSAT_BUNDLE_SAMPLES = '1'
})
afterEach(() => {
  process.env.CSAT_BUNDLE_SAMPLES = prev
})

// 도장 없는 문항(noStamp — 2026 · 2025 의 어법 · 어휘 등)만 학습 문항으로 묶은 묶음도 noStamp 를 켠다(P4 grammar-02 · vocab-02)
const NO_STAMP = new Set(['chart-01', 'grammar-02', 'vocab-02'])

const TRAP_NAMES = ['어휘 함정', '반대 진술', '무관', '부분 사실', '지문 밖 상식', '주체 역전', '범위 과대', '범위 과소', '인과 역전']

describe('noStamp — 도표 묶음에만', () => {
  it('chart-01 과 도장 없는 문항 묶음만 noStamp 를 켠다 — 다른 묶음은 함정 도장 규칙 그대로', () => {
    for (const id of BUNDLE_IDS) {
      const d = getBundle(id)!
      expect(d.noStamp === true, id).toBe(NO_STAMP.has(id))
    }
  })

  it('공개 뒤 자료가 noStamp 를 싣고, 화면에 찍을 함정 이름이 비워진다', () => {
    const r = itemRevealOf(def, 'M2706#25')!
    expect(r.noStamp).toBe(true)
    expect(stampedTraps(r, { '1': '반대 진술' })).toEqual({})
  })

  it('다른 묶음의 공개 뒤 자료는 함정 이름을 원장 오답 갈래로 찍는다(함정 이름 한 벌)', () => {
    for (const id of BUNDLE_IDS.filter((x) => !NO_STAMP.has(x))) {
      const d = getBundle(id)!
      const r = itemRevealOf(d, d.items[0].id)!
      expect(r.noStamp, id).toBeUndefined()
      expect(stampedTraps(r, { '1': '반대 진술' })).toEqual({ '1': '방향·극성 뒤집기' })
    }
  })

  it('도장 없는 묶음의 오답 조각은 함정 이름도 「함정」도 말하지 않는다', () => {
    const lures = Object.values(chartLecture.items).flatMap((it) => Object.values(it.lures))
    expect(lures.length).toBe(8)
    const text = JSON.stringify(lures)
    for (const n of TRAP_NAMES) expect(text).not.toContain(n)
    expect(text).not.toContain('함정')
  })
})

describe('chart-01 계산 장면', () => {
  it('세 문항 모두 평가원 R-CHART 이고, 계산이 어긋난 줄은 문항마다 하나다', () => {
    expect(def.typeId).toBe('R-CHART')
    expect(def.items.map((x) => x.role)).toEqual(['study', 'study', 'transfer'])
    for (const ref of def.items) {
      expect(ref.id).toMatch(/^M\d{4}#\d+$/)
      const scene = def.itemNotes[ref.id].typeScene as CalcScene
      expect(scene.kind).toBe('calc')
      expect(scene.rows.filter((r) => r.off).length).toBe(1)
    }
  })
})

describe('장문 빈칸 두 개 — 단독 문항 길', () => {
  it('blank-01 마침 화면이 2017-42 단독 화면을 가리킨다(정답 없이 주소 · 이름만)', () => {
    const blank = getBundle('blank-01')!
    const pub = publicBundleOf(blank, {}, '빈칸')
    expect(pub.more).toEqual({ href: '/csat/item/2017-42', label: '장문 빈칸 두 개도 해 보기' })
    expect(publicBundleOf(def, {}, '도표').more).toBeUndefined()
  })

  it('목록 화면의 단독 문항 줄은 묶음이 없는 유형(X-BLANK2)만 담는다', () => {
    const rows = standaloneEntries()
    expect(rows.map((r) => r.typeId)).toEqual(['X-BLANK2'])
    expect(rows[0].href).toBe('/csat/item/2017-42')
  })
})
