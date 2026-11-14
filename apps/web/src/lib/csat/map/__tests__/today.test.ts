// apps/web/src/lib/csat/map/__tests__/today.test.ts
import { describe, expect, it } from 'vitest'

import type { ItemAnswer } from '../../attempts/item-answer'
import type { ExposureRow } from '../../bridge/exposure-consumer'
import { toItemSlug } from '../../item-slug'
import { goalGapOf, todayList, unseenPicker, type TodayInput } from '../today'

const NOW = new Date('2026-11-14T03:00:00.000Z')
const answer = (itemRef: string, isCorrect: boolean, answeredAt: string, over: Partial<ItemAnswer> = {}): ItemAnswer =>
  ({ attemptId: `${itemRef}@${answeredAt}`, itemRef, phase: 'practice', isCorrect, choice: 1, evidenceSentence: null, evidenceMatch: null, origin: 'app', src: null, answeredAt, ...over })
const seenExplanation = (itemRef: string, receivedAt: string): ExposureRow => ({ itemRef, kind: 'answer_direct', source: 'theater', receivedAt, clockSuspect: false, analysisVersion: null })
const base = (over: Partial<TodayInput>): TodayInput => ({ now: NOW, answers: [], exposures: [], unseenFor: () => null, steps: [], ...over })
const NEXT: Record<string, string> = { '2024#31': '2023#31', '2024#32': '2023#32', '2024#33': '2023#33' }

describe('오늘 할 일', () => {
  it('순서 — 재확인 기한 → 틀림·대조 전 → 적용 → 기존 단계', () => {
    const r = todayList(base({
      answers: [
        answer('2024#31', false, '2026-11-10T01:00:00Z'), // 틀림 · 1일 뒤 재확인 기한 지남 · 대조함
        answer('2024#32', false, '2026-11-13T23:00:00Z'), // 틀림 · 대조 전 · 기한 전
        answer('2024#33', false, '2026-11-13T22:00:00Z'), // 틀림 · 대조함 · 기한 전 → 적용
      ],
      exposures: [seenExplanation('2024#31', '2026-11-10T01:05:00Z'), seenExplanation('2024#33', '2026-11-13T22:05:00Z')],
      unseenFor: (ref) => NEXT[ref] ?? null,
      steps: [{ task: 'r.central_meaning', href: '/csat/diagnosis?tab=map', label: '바로잡기' }],
    }))
    expect(r.entries.map((e) => e.kind)).toEqual(['review', 'contrast', 'apply', 'step'])
    expect(r.entries[0]).toMatchObject({ itemRef: '2024#31', targetRef: '2023#31', href: `/csat/item/${toItemSlug('2023#31')}?phase=delayed&src=${toItemSlug('2024#31')}` })
    expect(r.entries[1]).toMatchObject({ itemRef: '2024#32', href: `/csat/item/${toItemSlug('2024#32')}` })
    expect(r.entries[2]).toMatchObject({ itemRef: '2024#33', href: `/csat/item/${toItemSlug('2023#33')}?phase=transfer&src=${toItemSlug('2024#33')}` })
    expect(r.counts).toEqual({ review: 1, contrast: 1, apply: 1, step: 1 })
    expect(r.nextReviewAt).toBe('2026-11-14T22:00:00.000Z')
  })
  it('틀림·대조 전 문항은 주어진 먼저 볼 순서를 따른다', () => {
    const r = todayList(base({
      answers: [answer('2024#31', false, '2026-11-13T20:00:00Z'), answer('2024#32', false, '2026-11-13T21:00:00Z'), answer('2024#33', false, '2026-11-13T22:00:00Z')],
      priority: { '2024#33': 0, '2024#31': 1 },
    }))
    expect(r.entries.map((e) => e.itemRef)).toEqual(['2024#33', '2024#31', '2024#32'])
  })
  it('맞힌 문항도 기한이 되면 재확인(근거 일치 7일 · 아니면 3일)', () => {
    const r = todayList(base({
      answers: [answer('2024#31', true, '2026-11-06T01:00:00Z', { evidenceMatch: true }), answer('2024#32', true, '2026-11-10T01:00:00Z')],
      unseenFor: (ref) => NEXT[ref] ?? null,
    }))
    expect(r.entries.map((e) => [e.kind, e.itemRef])).toEqual([['review', '2024#31'], ['review', '2024#32']])
  })
  it('열 문항이 없는 재확인 · 적용은 목록에 넣지 않고 수만 남긴다', () => {
    const r = todayList(base({
      answers: [answer('2024#31', false, '2026-11-10T01:00:00Z'), answer('2024#33', false, '2026-11-13T22:00:00Z')],
      exposures: [seenExplanation('2024#33', '2026-11-13T22:05:00Z')],
    }))
    expect(r.entries).toEqual([{ kind: 'contrast', href: `/csat/item/${toItemSlug('2024#31')}`, itemRef: '2024#31' }])
    expect(r.waiting).toEqual({ review: 1, apply: 1 })
  })
  it('재확인을 맞히면 그 문항은 끝 · 적용을 냈으면 적용을 다시 내밀지 않는다 · 건너뛴 열람은 할 일이 아니다', () => {
    const r = todayList(base({
      answers: [
        answer('2024#31', false, '2026-11-01T01:00:00Z'), answer('2023#31', true, '2026-11-05T01:00:00Z', { phase: 'delayed', src: '2024#31' }),
        answer('2024#33', false, '2026-11-13T22:00:00Z'), answer('2023#33', false, '2026-11-13T23:00:00Z', { phase: 'transfer', src: '2024#33' }),
      ],
      exposures: [seenExplanation('2024#31', '2026-11-01T01:05:00Z'), seenExplanation('2024#33', '2026-11-13T22:05:00Z'), seenExplanation('2022#31', '2026-11-12T01:00:00Z')],
      unseenFor: () => '2021#31',
    }))
    expect(r.entries).toEqual([])
  })
  it('기준 시점 뒤의 풀이는 아직 없는 것으로 본다', () => {
    const r = todayList(base({ answers: [answer('2024#31', false, '2026-11-20T01:00:00Z')] }))
    expect(r.entries).toEqual([])
  })
  it('같은 안 본 문항을 두 일에 겹쳐 내밀지 않는다', () => {
    const r = todayList(base({
      answers: [answer('2024#31', false, '2026-11-10T01:00:00Z'), answer('2024#32', false, '2026-11-10T02:00:00Z')],
      unseenFor: () => '2023#31',
    }))
    expect(r.counts.review).toBe(1)
    expect(r.waiting.review).toBe(1)
  })
})

describe('할 차례인 일의 수(todayHeadOf — /hub 기출 한 줄)', () => {
  it('문항을 고르지 않고 수만 센다 — 다시 확인 · 대조 전 · 적용', async () => {
    const { todayHeadOf } = await import('../today')
    const answers = [
      answer('2024#31', false, '2026-11-10T00:00:00.000Z'), // 틀림 · 해설 봄 · 1일 지남 → 다시 확인
      answer('2024#32', false, '2026-11-14T02:00:00.000Z'), // 틀림 · 대조 전
      answer('2024#33', false, '2026-11-14T02:30:00.000Z'), // 틀림 · 해설 봄 · 아직 기한 전 → 적용
    ]
    const exposures = [seenExplanation('2024#31', '2026-11-10T00:05:00.000Z'), seenExplanation('2024#33', '2026-11-14T02:35:00.000Z')]
    expect(todayHeadOf({ now: NOW, answers, exposures })).toEqual({ review: 1, contrast: 1, apply: 1 })
    expect(todayHeadOf({ now: NOW, answers: [], exposures: [] })).toEqual({ review: 0, contrast: 0, apply: 0 })
  })
})

describe('목표와 남은 점수', () => {
  it('입력 확인이 필요한 기록은 최근 기록으로 쓰지 않는다', async () => {
    const { goalGapOf } = await import('../today')
    const gap = goalGapOf(true, 85, [
      { examLabel: '2025학년도 수능', takenAt: '2026-11-14', enteredAt: '2026-11-14T09:00:00.000Z', raw: 80, mode: 'live', diagnosable: true },
      { examLabel: '2027학년도 6월 모의평가', takenAt: '2026-11-14', enteredAt: '2026-11-14T11:44:00.000Z', raw: 13, mode: 'live', diagnosable: false },
    ])
    expect(gap.latest?.raw).toBe(80)
    expect(gap.remaining).toBe(5)
  })
  const s = (examLabel: string, takenAt: string, raw: number | null, mode: string = 'live') => ({ examLabel, takenAt, enteredAt: `${takenAt}T05:00:00Z`, raw, mode })
  it('가장 최근 실제 응시의 원점수와 목표의 차이 — 다시 푼 기출 · 점수 없는 기록은 뺀다', () => {
    const g = goalGapOf(true, 90, [s('6월', '2026-06-04', 78), s('9월', '2026-09-03', 83), s('다시 푼 수능', '2026-10-01', 95, 'retake'), s('점수 없음', '2026-10-20', null)])
    expect(g).toMatchObject({ latest: { label: '9월', raw: 83 }, remaining: 7 })
  })
  it('목표를 넘었으면 0 · 목표나 기록이 없으면 모른다(null)', () => {
    expect(goalGapOf(true, 80, [s('9월', '2026-09-03', 83)]).remaining).toBe(0)
    expect(goalGapOf(false, 90, [s('9월', '2026-09-03', 83)]).remaining).toBeNull()
    expect(goalGapOf(true, 90, []).remaining).toBeNull()
  })
})

describe('안 본 같은 유형 문항 고르기', () => {
  const types: Record<string, string> = { '2024#31': 'R-BLANK', '2024#22': 'R-GIST' }
  const pick = (seen: string[], reserved: string[] = []) => unseenPicker([
    { itemRef: '2026#31', typeId: 'R-BLANK', passageKey: 'a', held: 202511 },
    { itemRef: '2025#31', typeId: 'R-BLANK', passageKey: 'b', held: 202411 },
    { itemRef: '2023#31', typeId: 'R-BLANK', passageKey: 'same', held: 202211 },
    { itemRef: '2025#22', typeId: 'R-GIST', passageKey: 'c', held: 202411 },
  ], { typeOf: (r) => types[r] ?? null, passageOf: (r) => (r === '2024#31' ? 'same' : null), seen: new Set(seen), reservedExamIds: new Set(reserved) })
  it('같은 유형 · 최근 회차부터, 한 번 준 문항은 다시 주지 않는다', () => {
    const p = pick([])
    expect([p('2024#31'), p('2024#31'), p('2024#31')]).toEqual(['2026#31', '2025#31', null])
  })
  it('이미 본 문항 · 남겨 둘 회차 · 같은 지문 · 유형을 모르는 문항은 고르지 않는다', () => {
    expect(pick(['2025#31'], ['2026'])('2024#31')).toBeNull()
    expect(pick([])('2019#40')).toBeNull()
    expect(pick([])('2024#22')).toBe('2025#22')
  })
})
