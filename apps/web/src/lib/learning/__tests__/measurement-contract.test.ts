// apps/web/src/lib/learning/__tests__/measurement-contract.test.ts
//
// R0 VG-L3-A2-01 · A2-02 — 4 타입 측정 계약이 따로 정의돼 있고, 실제 집계 코드에서 재생 · 노출이
//   숙달 · 연습 성과로 산입되지 않음을 단언한다.
import { describe, expect, it } from 'vitest'

import { countsTowardMastery, MEASUREMENT_CONTRACTS, signalKind, type ExposureSignal, type SkillType } from '../measurement-contract'
import { Rating } from '@/lib/srs'
import { scriptquizResultToRating, spellforgeResultToRating, studyRatingToFsrs } from '@/lib/srs/rating-mapper'
import { evaluateTargets } from '@/lib/dictation/targets'
import { meaningOfAttempt, meaningOfExposure } from '@/lib/csat/bridge/activity-meaning'
import { INDEPENDENCE_STATUSES } from '@/lib/csat/bridge/exposure-consumer'

const SKILLS: SkillType[] = ['vocabulary', 'sentence', 'reading', 'listening']
const EXPOSURES: ExposureSignal[] = ['card_viewed', 'answer_revealed', 'lecture_viewed', 'explanation_viewed', 'audio_replay', 'results_relisten', 'game_play']

describe('측정 계약 표', () => {
  it('4 타입 각각 별도 계약(입력 · 채점 · 숙달 산입 · 구현 코드)이 있다', () => {
    expect(Object.keys(MEASUREMENT_CONTRACTS).sort()).toEqual([...SKILLS].sort())
    for (const s of SKILLS) {
      const c = MEASUREMENT_CONTRACTS[s]
      expect(c.skill).toBe(s)
      expect(c.input && c.scoring && c.masteryCredit).toBeTruthy()
      expect(c.performance.length).toBeGreaterThan(0)
      expect(c.implementedBy.length).toBeGreaterThan(0)
    }
  })
  it('성과 신호와 노출 신호는 어느 타입에서도 겹치지 않는다', () => {
    for (const s of SKILLS) {
      const c = MEASUREMENT_CONTRACTS[s]
      expect(c.performance.filter((p) => (c.exposure as readonly string[]).includes(p))).toEqual([])
    }
  })
  it('재생 · 노출 신호는 어떤 타입에서도 숙달에 산입되지 않는다', () => {
    for (const s of SKILLS) for (const e of EXPOSURES) expect(countsTowardMastery(s, e)).toBe(false)
    for (const e of EXPOSURES) expect(signalKind(e)).toBe('exposure')
  })
  it('다른 타입의 성과 신호를 빌려 쓰지 않는다', () => {
    expect(countsTowardMastery('reading', 'graded_transcription')).toBe(false)
    expect(countsTowardMastery('listening', 'graded_transcription')).toBe(true)
  })
})

describe('실제 집계 코드가 계약을 지킨다', () => {
  it('어휘 — SpellForge: 오답은 힌트와 무관하게 Again, 힌트·오류는 등급을 올리지 않는다', () => {
    expect(spellforgeResultToRating({ finalCorrect: false, hintsUsed: 0, errors: 0 })).toBe(Rating.Again)
    let prev: number = Rating.Easy
    for (const h of [0, 1, 2, 3, 5]) {
      const r = spellforgeResultToRating({ finalCorrect: true, hintsUsed: h, errors: 0 })
      expect(r).toBeLessThanOrEqual(prev)
      prev = r
    }
    expect(studyRatingToFsrs(1)).toBe(Rating.Again)
  })
  it('문장 — ScriptQuiz: 오답은 응답 시간이 아무리 빨라도 Again', () => {
    for (const t of [0, 100, 9000]) expect(scriptquizResultToRating({ isCorrect: false, timeMs: t, timeLimitMs: 10000 })).toBe(Rating.Again)
  })
  it('읽기 — 강의 시청 · 정답 열람은 수행도 독립 근거도 아니다', () => {
    for (const src of ['lecture_video', 'lecture_clue', 'answer_reveal', 'explanation']) {
      const m = meaningOfExposure(src)
      expect(m.performed).toBe(false)
      expect(m.independent).toBe(false)
    }
  })
  it('읽기 — 해설 노출(X3) · 도움(X2) 뒤 시도는 어떤 독립 판정에서도 독립 근거가 아니다', () => {
    for (const st of [...INDEPENDENCE_STATUSES, null]) for (const lvl of ['X2', 'X3'] as const) expect(meaningOfAttempt(st, lvl).independent).toBe(false)
  })
  it('듣기 — 다시 듣기 횟수가 늘수록 타깃 등급은 오르지 않고, 정답 보기(힌트 4)는 Again', () => {
    const base = { expected: 'The cat sat', targetWords: ['cat'], targetForms: {}, wordResults: [{ expected: 'cat', actual: 'cat', status: 'correct' }], hintsUsed: 0, maxHintLevel: 0, skipped: false } as unknown as Parameters<typeof evaluateTargets>[0]
    let prev = 4
    for (const replayCount of [0, 1, 2, 5, 20]) {
      const [o] = evaluateTargets({ ...base, replayCount })
      expect(o.rating).toBeLessThanOrEqual(prev)
      prev = o.rating
    }
    expect(prev).toBeLessThan(4)
    expect(evaluateTargets({ ...base, replayCount: 0, maxHintLevel: 4 })[0].rating).toBe(1)
  })
})
