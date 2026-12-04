// apps/web/src/lib/csat/bundles/__tests__/insert-01.test.ts
//
// 세 번째 묶음(insert-01 · R-INSERT) — 등록부로 읽히고, 기준이 문항 사실 없이 다섯 칸이며,
// 판단 전 응답에 근거 · 비튼 자리 · 역할 · 틀(frame) · 기준이 없다. 강의 자료는 작성 중일 수 있어 없거나 깨졌으면 건너뛴다.
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { fragmentParts, getBundle, getBundleLecture, itemRevealOf, publicBundleOf } from '../load'
import { criterionIssues, type BundleDef } from '../model'

const def = getBundle('insert-01') as BundleDef

const info = Object.fromEntries(
  (def?.items ?? []).map((r) => [r.id, { label: r.id, analysisVersion: r.analysisVersion, sentences: (def.itemNotes[r.id]?.roles ?? []).map(() => 60), judgeable: true }]),
)

describe('insert-01 등록', () => {
  it('등록부에서 읽히고 공부 둘 · 전이 하나다', () => {
    expect(def).toBeTruthy()
    expect(def.id).toBe('insert-01')
    expect(def.items.filter((i) => i.role === 'study')).toHaveLength(2)
    expect(def.items.filter((i) => i.role === 'transfer')).toHaveLength(1)
  })
  it('역할 키는 모두 묶음의 roleLabels 에 이름이 있다', () => {
    for (const n of Object.values(def.itemNotes)) for (const r of n.roles ?? []) expect(def.roleLabels[r]).toBeTruthy()
  })
  it('기준은 criterionIssues 를 통과한다', () => {
    expect(criterionIssues(def.criterion)).toEqual([])
  })
  it('공개 뒤 자료는 frame 을 유형 중립 칸으로 낸다', () => {
    const id = def.items[0].id
    expect(itemRevealOf(def, id)).toMatchObject({ itemId: id, frame: def.itemNotes[id].frame, roleLabels: def.roleLabels })
  })
})

describe('insert-01 판단 전 응답', () => {
  const pub = publicBundleOf(def, info, '빈칸 추론')
  const text = JSON.stringify(pub)
  it('정답 칸이 없다', () => {
    for (const key of ['itemNotes', 'evidence', 'lureSpots', 'lureHow', 'roles', 'roleLabels', 'frame', 'criterion', 'contrast', 'accept', 'why', 'cue']) {
      expect(text).not.toContain(`"${key}"`)
    }
  })
  it('정답 성분 문장도 새지 않는다', () => {
    expect(text).not.toContain(def.criterion.rule)
    expect(text).not.toContain(def.task.why)
    for (const n of Object.values(def.itemNotes)) {
      for (const how of Object.values(n.lureHow ?? {})) expect(text).not.toContain(how)
      if (n.cue) expect(text).not.toContain(n.cue)
    }
    for (const label of new Set(Object.values(def.roleLabels))) expect(pub.items.every((i) => !JSON.stringify(i).includes(`"${label}"`))).toBe(true)
  })
})

const lecture = (() => {
  try {
    return getBundleLecture('insert-01')
  } catch {
    return null
  }
})()

describe.skipIf(!lecture)('insert-01 강의(작성 중이면 건너뜀)', () => {
  it('공개 전 open 조각은 멈춤 accept 를 지운다', () => {
    for (const it of Object.values(lecture!.items)) {
      if (!it.open) continue
      for (const part of fragmentParts(it.open, false)) expect(part.pause && 'accept' in part.pause ? part.pause.accept : undefined).toBeUndefined()
    }
  })
})
