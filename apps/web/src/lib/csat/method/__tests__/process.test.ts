// apps/web/src/lib/csat/method/__tests__/process.test.ts
import { describe, expect, it } from 'vitest'

import { ACTIVE_LEDGER, getCriteria, type TypeCriteria } from '../ledger'
import { countsTowardMastery, resolveEntry, scaffoldModeOf, scaffoldReceived, togglePick } from '../process'

const C: TypeCriteria = {
  typeId: 'T', essence: 'e', entry: '들머리',
  method: [{ step: 'a' }, { step: 'b' }, { step: 'c' }],
  conditions: [], lure_questions: [], myths: [],
  branches: [{ ask: 'q1', then: [0, 1] }, { ask: 'q2', then: [2, 9] }],
  otherwise: [1, 2],
  provisional: false,
}

describe('PROCESS_V2 과정 규칙', () => {
  it('갈래 물음을 위에서부터 묻고 처음 「예」의 걸음을 따른다', () => {
    expect(resolveEntry(C, [])).toEqual({ nextAsk: 0, methodIdx: null, branch: null })
    expect(resolveEntry(C, ['yes'])).toEqual({ nextAsk: null, methodIdx: [0, 1], branch: 0 })
    expect(resolveEntry(C, ['no'])).toEqual({ nextAsk: 1, methodIdx: null, branch: null })
    // 원장 밖 순번(9)은 버린다
    expect(resolveEntry(C, ['no', 'yes'])).toEqual({ nextAsk: null, methodIdx: [2], branch: 1 })
    expect(resolveEntry(C, ['no', 'no'])).toEqual({ nextAsk: null, methodIdx: [1, 2], branch: null })
  })

  it('갈래 · otherwise 가 없으면 method 전부', () => {
    expect(resolveEntry({ ...C, branches: [], otherwise: [] }, []).methodIdx).toEqual([0, 1, 2])
  })

  it('비계 §6 ①②③ 과 숙달 산입 — 걸음을 받은 시도는 넣지 않는다', () => {
    expect(scaffoldModeOf({ role: 'study', studyIndex: 0 })).toBe('full')
    expect(scaffoldModeOf({ role: 'study', studyIndex: 1 })).toBe('full')
    expect(scaffoldModeOf({ role: 'study', studyIndex: 2 })).toBe('folded')
    expect(scaffoldModeOf({ role: 'transfer', studyIndex: 0 })).toBe('none')
    expect(countsTowardMastery('full', false)).toBe(false)
    expect(countsTowardMastery('folded', false)).toBe(true)
    expect(countsTowardMastery('folded', true)).toBe(false)
    expect(countsTowardMastery('none', false)).toBe(true)
    expect(scaffoldReceived('none', true)).toBe(false)
  })

  it('짚기는 1~2문장 — 다시 누르면 풀고 셋째는 가장 먼저 짚은 것을 밀어낸다', () => {
    expect(togglePick([], 3)).toEqual([3])
    expect(togglePick([3], 3)).toEqual([])
    expect(togglePick([1, 2], 4)).toEqual([2, 4])
  })

  it('활성 원장 v2.2 의 갈래 걸음 순번은 모두 그 유형 method 안이다', () => {
    for (const id of Object.keys(ACTIVE_LEDGER!.types)) {
      const c = getCriteria(id)
      if (!c) continue
      const all = [...c.branches.flatMap((b) => b.then), ...c.otherwise]
      expect(all.every((i) => i < c.method.length), id).toBe(true)
      expect(resolveEntry(c, c.branches.map(() => 'no')).methodIdx!.length, id).toBeGreaterThan(0)
    }
  })
})
