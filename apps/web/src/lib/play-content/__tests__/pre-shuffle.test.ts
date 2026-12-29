// apps/web/src/lib/play-content/__tests__/pre-shuffle.test.ts
// 「섞기 전」 첫 응답(27차 조율 21:15): 기준 시각 앞의 섞는 종류 코스 영수증은 계단 · 보호자 네 칸 · 복습 근거에서 빠지고,
// 리포트에서는 「섞기 전」으로 따로 센다. 기준 시각이 없으면 아무것도 빼지 않는다(지금과 같음).
import { describe, expect, it } from 'vitest'
import { isPreShuffle, parseShuffleSince } from '../pre-shuffle'
import { ORDERED_KINDS } from '../choice-order'
import { computeGrowth, independentStair, seoulWeekStart, seoulDay, type GrowthReceipt } from '../growth'
import { receiptEvidence } from '@/app/kids/_data/word-memory'
import { mottoEventsFrom } from '@/app/kids/_data/play-motto-db'
import type { KidsActivity } from '@/components/kids/contracts'

const SINCE = new Date('2026-12-26T00:00:00+09:00')
const before = new Date('2026-12-25T12:00:00+09:00'), after = new Date('2026-12-26T12:00:00+09:00')

describe('기준 시각', () => {
  it('시간대가 적힌 ISO 만 받는다', () => {
    expect(parseShuffleSince('2026-12-26T00:00:00+09:00')?.toISOString()).toBe('2026-12-25T15:00:00.000Z')
    expect(parseShuffleSince('2026-12-26T00:00Z')?.toISOString()).toBe('2026-12-26T00:00:00.000Z')
    for (const bad of [undefined, '', '  ', '2026-12-26', '2026-12-26T00:00:00', 'yesterday', '2026-13-40T00:00:00Z']) expect(parseShuffleSince(bad)).toBeNull()
  })
  it('섞는 종류이고 기준보다 앞일 때만', () => {
    for (const kind of ORDERED_KINDS) { expect(isPreShuffle(kind, before, SINCE)).toBe(true); expect(isPreShuffle(kind, after, SINCE)).toBe(false) }
    for (const kind of ['word-find', 'read-pick', 'letter-tiles', 'say-word']) expect(isPreShuffle(kind, before, SINCE)).toBe(false)
    expect(isPreShuffle('listen', before, null)).toBe(false)
    expect(isPreShuffle('listen', SINCE, SINCE)).toBe(false) // 기준 시각 그 순간부터는 섞인 뒤
  })
})

const receipt = (at: Date, correct: boolean, extra: Partial<GrowthReceipt> = {}): GrowthReceipt => ({ kind: 'listen', correct, assisted: false, at, independent: true, unseen: true, stair: 1, ...extra })

describe('계단 · 리포트', () => {
  it('섞기 전 영수증은 계단 근거가 아니다', () => {
    const many = Array.from({ length: 12 }, () => receipt(before, true))
    expect(independentStair(many).listen.independentCount).toBe(12)
    expect(independentStair(many.map(r => ({ ...r, preShuffle: true }))).listen.independentCount).toBe(0)
  })
  it('듣고 한 번에 정답률에서 빠지고 「섞기 전」 칸에 따로 선다 · 활동 수는 그대로', () => {
    const now = after
    const old = Array.from({ length: 6 }, (_, i) => receipt(before, true, { preShuffle: true, activityId: `o${i}` }))
    const fresh = Array.from({ length: 5 }, (_, i) => receipt(after, i < 2, { activityId: `n${i}` }))
    const g = computeGrowth([...old, ...fresh], [], now)
    const weeks = g.weeks ?? []
    const week = weeks[weeks.length - 1]
    expect(week.start).toBe(seoulWeekStart(seoulDay(now)))
    expect(week.listening).toBe(40) // 섞인 뒤 5회 중 2회
    expect(week.listeningBefore).toBe(100) // 섞기 전 6회 모두 맞음 — 따로
    expect(week.skills.listen).toBe(11)
    expect(g.listening.week).toBe(40)
  })
  it('섞기 전 기록이 없으면 「섞기 전」 칸이 없다', () => {
    const g = computeGrowth(Array.from({ length: 5 }, () => receipt(after, true)), [], after)
    expect((g.weeks ?? []).every(week => !('listeningBefore' in week))).toBe(true)
  })
})

describe('복습 · 보호자 네 칸', () => {
  const sun = { word: 'sun', ko: '해', audio: '/kids/media/sun.wav' }
  const listen = { id: 'a1', kind: 'listen', target: sun, choices: [sun] } as unknown as KidsActivity
  const wordFind = { id: 'a2', kind: 'word-find', target: sun, choices: [sun] } as unknown as KidsActivity
  it('섞기 전 섞는 종류는 복습 근거가 없다 · 다른 종류와 섞인 뒤는 그대로', () => {
    expect(receiptEvidence(listen, { correct: true, assisted: false }, before, SINCE)).toEqual([])
    expect(receiptEvidence(listen, { correct: true, assisted: false }, after, SINCE)).toHaveLength(1)
    expect(receiptEvidence(wordFind, { correct: true, assisted: false }, before, SINCE)).toHaveLength(1)
    expect(receiptEvidence(listen, { correct: true, assisted: false }, before)).toHaveLength(1) // 기준 시각 없음 → 지금과 같음
  })
  it('섞기 전 섞는 종류는 네 칸 근거가 없다', () => {
    const rows = [{ kind: 'listen', correct: true, independent: true, unseen: true, at: before.toISOString() }, { kind: 'listen', correct: true, independent: true, unseen: true, at: after.toISOString() }]
    expect(mottoEventsFrom(rows, [], [], SINCE)).toHaveLength(1)
    expect(mottoEventsFrom(rows, [], [])).toHaveLength(2)
  })
})
