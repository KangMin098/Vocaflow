// apps/web/src/lib/csat/inquiry/__tests__/scene-availability.test.ts
import { describe, expect, it } from 'vitest'

import { availableScenes, nextAvailableScene, type SceneSupply } from '../scene-availability'

const none: SceneSupply = { blockKinds: ['head'], checks: 0, hasGoal: false, hasMeaning: false, hasDesign: false, hasCompare: false, hasPrinciple: false }

describe('availableScenes', () => {
  it('머리 블록뿐이면 보일 장면이 없다(학습 정리도 서지 않는다)', () => {
    expect(availableScenes(none)).toEqual([])
  })
  it('자료가 다 있으면 일곱 장면 전부, 정의 순서대로', () => {
    expect(availableScenes({ blockKinds: ['head', 'ability', 'vocab', 'answer', 'reject', 'intent', 'procedure'], checks: 2, hasGoal: true, hasMeaning: true, hasDesign: true, hasCompare: true, hasPrinciple: true }))
      .toEqual(['task', 'meaning', 'judgment', 'design', 'compare', 'principle', 'explain'])
  })
  it('학평처럼 탐구 자료가 없는 문항 — 분석 블록이 있는 장면만', () => {
    expect(availableScenes({ ...none, blockKinds: ['head', 'ability', 'answer', 'reject', 'procedure'], hasGoal: true }))
      .toEqual(['task', 'judgment', 'principle', 'explain'])
  })
  it('비교 쌍이 없으면 기출 비교가, 설계 자료가 없으면 설계 재구성이 빠진다', () => {
    const s = availableScenes({ ...none, blockKinds: ['head', 'answer'], hasMeaning: true })
    expect(s).toEqual(['meaning', 'judgment', 'explain'])
  })
  it('확인 과제만 있어도 문항 성립은 선다', () => {
    expect(availableScenes({ ...none, checks: 1 })).toEqual(['judgment', 'explain'])
  })
})

describe('nextAvailableScene', () => {
  it('자료가 있는 다음 장면으로 건너뛴다', () => {
    expect(nextAvailableScene('task', ['task', 'judgment', 'explain'])).toBe('judgment')
    expect(nextAvailableScene('judgment', ['task', 'judgment', 'explain'])).toBe('explain')
    expect(nextAvailableScene('explain', ['task', 'judgment', 'explain'])).toBeNull()
    expect(nextAvailableScene('task', [])).toBeNull()
  })
  it('선택지별 성립 조건(v3 choices)만 있어도 문항 성립 장면이 선다', () => {
    expect(availableScenes({ ...none, hasJudgment: true })).toEqual(['judgment', 'explain'])
  })
})
