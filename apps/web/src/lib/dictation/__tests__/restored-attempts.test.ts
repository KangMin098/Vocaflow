// apps/web/src/lib/dictation/__tests__/restored-attempts.test.ts
// T-0429 — 저장된 시도 투영: 못 믿을 행은 전체를 거부하고(조용히 빼거나 0 으로 세지 않는다), 순서만 다른 응답은 정렬한다.
import { describe, expect, it } from 'vitest'

import { projectRestoredAttempts, unknownHintTargets } from '../restored-attempts'
import type { DictationItem } from '../types'

const items: DictationItem[] = ['One two three.', 'Four five.'].map((t, i) => ({
  index: i, expectedText: t, targetWords: i === 0 ? ['two'] : ['five'], targetForms: {}, attemptCount: 0, hintsUsed: 0, maxHintLevel: 0, replayCount: 0,
}))
const row = (i: number, o: Record<string, unknown> = {}) => ({
  session_id: 's', user_id: 'u', item_idx: i, expected: items[i]!.expectedText, user_input: 'x', accuracy: 50, hints_used: 0, replay_count: 1,
  skipped: false, word_results: items[i]!.expectedText.split(' ').map((w) => ({ expected: w, actual: w, status: 'correct', similarity: 1 })), error_tags: [], target_words: items[i]!.targetWords, target_hits: [], ...o,
})
const project = (rows: unknown[]) => projectRestoredAttempts(rows, items, 's', 'u')

describe('projectRestoredAttempts', () => {
  it('유효한 행 → 저장된 값만 담는다 · 번호순 정렬', () => {
    const r = project([row(1, { hints_used: 2 }), row(0)])
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.attempts.map((a) => a.itemIdx)).toEqual([0, 1])
    expect(r.attempts[1]).toMatchObject({ hintsUsed: 2, accuracy: 50, skipped: false, replayCount: 1 })
    // 지어낸 값(피드백 · 오류 패턴 · 최대 힌트 단계)이 없다
    expect(Object.keys(r.attempts[0]!).sort()).toEqual(['accuracy', 'errorTags', 'hintsUsed', 'itemIdx', 'replayCount', 'skipped', 'targetHits', 'targetWords', 'userInput', 'wordResults'])
  })

  it('빈 배열 → ok · 시도 0', () => {
    expect(project([])).toEqual({ ok: true, attempts: [] })
  })

  const cases: Array<[string, unknown[], string]> = [
    ['행이 객체가 아님', [null], 'malformed'],
    ['번호가 수가 아님', [row(0, { item_idx: '0' })], 'malformed'],
    ['음수 번호', [row(0, { item_idx: -1 })], 'malformed'],
    ['범위 밖 번호', [row(0), row(0, { item_idx: 2 })], 'out-of-range'],
    ['중복 번호', [row(0), row(0)], 'duplicate'],
    ['정확도 NaN', [row(0, { accuracy: Number.NaN })], 'malformed'],
    ['정확도 문자열', [row(0, { accuracy: '50' })], 'malformed'],
    ['skipped 누락', [row(0, { skipped: undefined })], 'malformed'],
    ['hints_used 소수', [row(0, { hints_used: 0.5 })], 'malformed'],
    ['낱말 결과 상태 불명', [row(0, { word_results: [{ expected: 'a', actual: 'a', status: '?', similarity: 1 }] })], 'malformed'],
    ['target_hits 누락', [row(0, { target_hits: null })], 'malformed'],
    ['정답 문장 불일치', [row(0, { expected: 'Other.' })], 'mismatch'],
    ['타깃 불일치', [row(0, { target_words: ['three'] })], 'mismatch'],
    ['다른 세션 행', [row(0, { session_id: 'z' })], 'mismatch'],
    ['다른 주인 행', [row(0, { user_id: 'v' })], 'mismatch'],
    ['앞 문항 빈칸', [row(1)], 'gap'],
    // T-0429 F01 — 채점한 시도의 정렬이 타깃을 덮지 못하면(비었음 · 타깃 토큰 없음) 그 타깃의 등급을 모른다
    ['채점 시도 · 정렬 비었음', [row(0, { word_results: [] })], 'mismatch'],
    ['채점 시도 · 정렬에 타깃 토큰 없음', [row(0, { word_results: [{ expected: 'One', actual: 'One', status: 'correct', similarity: 1 }] })], 'mismatch'],
  ]
  for (const [name, rows, reason] of cases) {
    it(`${name} → 거부(${reason})`, () => {
      expect(project(rows)).toEqual({ ok: false, reason })
    })
  }
})

describe('projectRestoredAttempts — 정렬 요구의 경계(T-0429 F01)', () => {
  it('건너뛴 시도는 정렬이 비어도 받는다(기존 Again 의미)', () => {
    expect(project([row(0, { skipped: true, accuracy: 0, word_results: [] })]).ok).toBe(true)
  })
  it('틀리게 쓴 정렬도 타깃 토큰이 있으면 받는다(채점 사실이 있다)', () => {
    const wr = items[0]!.expectedText.split(' ').map((w) => ({ expected: w, actual: 'x', status: 'wrong', similarity: 0 }))
    expect(project([row(0, { word_results: wr, accuracy: 0 })]).ok).toBe(true)
  })
  it('문장에 없는 타깃(원래도 채점 안 함)은 정렬을 요구하지 않는다', () => {
    const odd: DictationItem[] = [{ ...items[0]!, targetWords: ['zebra'] }, items[1]!]
    expect(projectRestoredAttempts([row(0, { target_words: ['zebra'], word_results: [] })], odd, 's', 'u').ok).toBe(true)
  })
})

describe('unknownHintTargets', () => {
  it('힌트를 쓴 · 건너뛰지 않은 시도의 타깃만', () => {
    const r = project([row(0, { hints_used: 1 }), row(1, { hints_used: 3, skipped: true })])
    expect(r.ok && [...unknownHintTargets(r.attempts)]).toEqual(['two'])
    expect(unknownHintTargets(undefined).size).toBe(0)
  })
})
