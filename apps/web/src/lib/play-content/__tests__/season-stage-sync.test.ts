// apps/web/src/lib/play-content/__tests__/season-stage-sync.test.ts
// 시즌 공연 무대 — 두 패드가 저마다 만든 시즌 시작 스냅샷을 허브 동기화(hub-sync 의 실제 병합)로 합치면
// 두 기기가 같은 「이번 시즌 새로 기억한 낱말」 수 · 같은 등급을 본다(심사 Round 9 과제 6).
import { describe, expect, it } from 'vitest'
import { mergeHubState } from '../hub-sync'
import {
  cleanSeasonStarts, cleanWeekLog, newLearnedWords, nextSeasonStarts, SEASON_EVENTS, seasonCalendar, seasonStage, seasonStartKey, START_WORDS_MAX, type SeasonStage,
} from '../seasons'
import type { PlayGrowth } from '../growth'

const winter = SEASON_EVENTS.find(event => event.id === 'winter')!
const s = (total: number) => ({ total, today: 0, week: 0 })
function growth(learnedWords: string[] | undefined, total = 40): PlayGrowth {
  return { skills: { listen: s(total), speak: s(0), read: s(0), write: s(0) }, words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0, weeks: [], learnedWords }
}
const words = (count: number) => Array.from({ length: count }, (_, index) => `w${String.fromCharCode(97 + (index % 26))}${String.fromCharCode(97 + Math.floor(index / 26))}`)
const NOW = new Date('2027-01-13T10:00:00') // 겨울 7주째
const EARLIER = new Date('2027-01-06T10:00:00') // 겨울 6주째
const winterCal = seasonCalendar(winter, NOW)!
const KEY = seasonStartKey('winter', 2026)
/** 허브 서버 키(저장 키 `everyen-play-event-weeks:<아이>` 의 아이 id 를 * 로) */
const HUB = 'everyen-play-event-weeks:*'

/** 한 기기의 주 기록 저장값(주 기록 + 시즌 시작 스냅샷) — useSeasonLog 가 쓰는 꼴 그대로 */
function deviceValue(learned: string[] | undefined, now: Date, saved: Record<string, unknown> = {}): string {
  const log = cleanWeekLog(saved)
  return JSON.stringify({ ...log, ...nextSeasonStarts(cleanSeasonStarts(saved), growth(learned), log, now) })
}
/** 저장값 하나로 그 기기가 보는 공연 무대 */
function stageOf(value: string, current: string[]): SeasonStage {
  return seasonStage(winter, winterCal, { learnedWords: current }, cleanSeasonStarts(JSON.parse(value)), [])
}
const seen = (stage: SeasonStage) => ({ newWords: stage.newWords, at: stage.tiers.map(tier => tier.at), reached: stage.tiers.map(tier => tier.reached) })

describe('두 패드의 시즌 시작 스냅샷 — 허브 동기화로 합치면 같은 값', () => {
  // 패드 A 는 6주째에 낱말 10개로, 패드 B 는 7주째(그 사이 3개 더 기억)에 낱말 13개로 시즌을 처음 열었다. 지금은 20개.
  const a = deviceValue(words(10), EARLIER)
  const b = deviceValue(words(13), NOW)
  const current = words(20)

  it('합치기 전에는 기기마다 다르게 본다(고칠 문제의 재현)', () => {
    expect(stageOf(a, current).newWords).toBe(10)
    expect(stageOf(b, current).newWords).toBe(7)
  })

  it('어느 쪽이 서버든 합친 결과에서 두 기기가 같은 새 낱말 수 · 같은 문턱 · 같은 등급을 본다(합집합 = 보수적)', () => {
    const ab = mergeHubState({ [HUB]: a }, { [HUB]: b })[HUB]
    const ba = mergeHubState({ [HUB]: b }, { [HUB]: a })[HUB]
    expect(seen(stageOf(ab, current))).toEqual(seen(stageOf(ba, current)))
    // 합친 스냅샷 = 어느 기기에서라도 시즌 시작 때 이미 기억하던 낱말 → 새 낱말을 적게 보는 쪽
    expect(stageOf(ab, current).newWords).toBe(7)
    expect(cleanSeasonStarts(JSON.parse(ab))).toEqual(cleanSeasonStarts(JSON.parse(ba)))
    expect(cleanSeasonStarts(JSON.parse(ab))[KEY].words).toEqual([...words(13)].sort())
  })

  it('세 갈래 동기화(A 가 먼저 올림 → B 가 합쳐 올림 → A 가 내려받음) 뒤 두 기기의 저장값과 등급이 같다', () => {
    const server1 = mergeHubState({}, { [HUB]: a }) // A 올림
    const afterB = mergeHubState(server1, { [HUB]: b }, {}) // B: 마지막 맞춤 이전이라 base 없음
    const afterA = mergeHubState(afterB, { [HUB]: a }, server1) // A: 이 기기는 그대로 → 서버 값
    expect(afterA[HUB]).toBe(afterB[HUB])
    // 합친 뒤 각 기기가 다시 열어도(스냅샷은 바꾸지 않는다) 같은 값을 본다
    const reopenA = deviceValue(words(20), NOW, JSON.parse(afterA[HUB]))
    const reopenB = deviceValue(words(20), NOW, JSON.parse(afterB[HUB]))
    expect(seen(stageOf(reopenA, current))).toEqual(seen(stageOf(reopenB, current)))
    // 새 낱말 7개 · 남은 7주(기본 문턱 3 · 6 · 10) → 첫 무대 · 박수 무대까지
    expect(stageOf(reopenA, current).tiers.map(tier => tier.reached)).toEqual([true, true, false])
  })

  it('예전 형식(수만 있는) 스냅샷과 새 형식이 합쳐져도 두 기기가 같은 값을 본다', () => {
    const legacy = JSON.stringify({ [KEY]: { learned: 10, plays: 40, week: 6, avg: 0 } })
    const ab = mergeHubState({ [HUB]: legacy }, { [HUB]: b })[HUB]
    const ba = mergeHubState({ [HUB]: b }, { [HUB]: legacy })[HUB]
    expect(seen(stageOf(ab, current))).toEqual(seen(stageOf(ba, current)))
    expect(stageOf(ab, current).newWords).toBe(7)
  })
})

describe('스냅샷 낱말 목록 — 정리 · 예전 형식 호환 · 상한', () => {
  it('새로 기억한 낱말 = 지금 낱말 중 스냅샷 목록에 없는 수(대소문자·공백 무시)', () => {
    const start = cleanSeasonStarts({ [KEY]: { learned: 2, plays: 0, week: 1, avg: 0, words: ['Star', ' moon', 'star', 7] } })[KEY]
    expect(start.words).toEqual(['moon', 'star'])
    expect(newLearnedWords({ learnedWords: ['moon', 'STAR', 'sun', 'tree'] }, start)).toBe(2)
    // 목록에 있던 낱말이 지금 기록에 없어도 음수가 되지 않는다
    expect(newLearnedWords({ learnedWords: ['sun'] }, start)).toBe(1)
    expect(newLearnedWords({}, start)).toBeNull()
    expect(newLearnedWords({ learnedWords: ['sun'] }, null)).toBeNull()
  })

  it('예전 형식(목록 없음)은 지금 수 − learned 로 읽는다', () => {
    const legacy = cleanSeasonStarts({ [KEY]: { learned: 3, plays: 0, week: 1, avg: 0 } })[KEY]
    expect(legacy.words).toBeUndefined()
    expect(newLearnedWords({ learnedWords: words(8) }, legacy)).toBe(5)
    expect(newLearnedWords({ learnedWords: words(2) }, legacy)).toBe(0)
  })

  it('낱말이 상한보다 많으면 목록 없이 수만 남긴다(동기화 크기)', () => {
    const many = nextSeasonStarts({}, growth(words(START_WORDS_MAX + 1)), {}, NOW)[KEY]
    expect(many.words).toBeUndefined()
    expect(many.learned).toBe(START_WORDS_MAX + 1)
    expect(nextSeasonStarts({}, growth(words(START_WORDS_MAX)), {}, NOW)[KEY].words).toHaveLength(START_WORDS_MAX)
  })
})
