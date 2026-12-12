// apps/web/src/lib/play-content/__tests__/season-growth.test.ts
// 시즌 패스 성장판: 개인 문턱 · 시즌 낱말 결산 스티커 · 축제 주간 챈트 · 지난 시즌 접기(누계 보존)
import { describe, expect, it } from 'vitest'
import {
  activeEvents, calendarDay, CHANT_TIER, pendingSeasonRewards, seasonRewardsWaiting, cleanShopLog, cleanStickerLog, cleanTrackClaims, expandTrackClaims, foldEventStore, foldShopLog, foldStickerLog, isPersonalTrack, mondayOf, openSeasons,
  PERSONAL_CAP, rewardLabel, SEASON_EVENTS, seasonCalendar, seasonStamps, seasonView, seasonWordPool, seasonWordRecord, shopKey, stampShop, stickerAlbum, stickerKey, stickerTotal,
  tierNeeds, trackCoins, trackKey, trackState, trackSumKey, weekBaseline, weekTrack, wordStickerKey, type WeekLog,
} from '../seasons'
import type { GrowthWeek, PlayGrowth } from '../growth'

const ev = (id: string) => SEASON_EVENTS.find(event => event.id === id)!
const winter = ev('winter')
const holiday = ev('holiday')
const s = (week: number) => ({ total: week, today: 0, week })
const week = (start: number, listen: number): GrowthWeek => ({ start, skills: { listen, speak: 0, read: 0, write: 0 }, listening: null })
function growth(plays: number, days: number, weeks: GrowthWeek[] = [], extra: Partial<PlayGrowth> = {}): PlayGrowth {
  return { skills: { listen: s(plays), speak: s(0), read: s(0), write: s(0) }, words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: days, weeks, ...extra }
}
const NOW = new Date('2027-01-13T10:00:00') // 겨울 7주째(수요일)
const THIS = mondayOf(calendarDay(NOW))

describe('개인 문턱 — 지난 4주 평균(이번 주 제외)에 맞추고, 기본값 아래로 내려가지 않으며 상한이 있다', () => {
  it('기록이 없으면 지금 값 그대로', () => {
    expect(tierNeeds(5)).toEqual(tierNeeds(5, 7, null))
    expect(tierNeeds(5, 7, { plays: null, days: null }).map(need => need.at)).toEqual([1, 3, 2, 3, 4])
    expect(tierNeeds(5, 7, { plays: 0, days: 0 }).map(need => need.at)).toEqual([1, 3, 2, 3, 4])
    expect(isPersonalTrack(5, 7, null)).toBe(false)
  })

  it('평균 놀이 횟수의 40·70%, 평균 논 날의 40·70·100% — 단마다 커진다', () => {
    const needs = tierNeeds(5, 7, { plays: 15, days: 5 })
    expect(needs.map(need => need.unit)).toEqual(['plays', 'plays', 'days', 'days', 'days'])
    expect(needs.map(need => need.at)).toEqual([6, 11, 2, 4, 5])
    expect(isPersonalTrack(5, 7, { plays: 15, days: 5 })).toBe(true)
    // 평균이 낮으면 기본값(최소)을 지킨다
    expect(tierNeeds(5, 7, { plays: 2, days: 2 }).map(need => need.at)).toEqual([1, 3, 2, 3, 4])
    // 소수 오차로 한 칸 더 올라가지 않는다(10 × 0.7 = 7)
    expect(tierNeeds(5, 7, { plays: 10, days: null })[1].at).toBe(7)
    for (const plays of [0, 3, 7, 12, 30, 80]) for (const days of [0, 2, 4, 7]) {
      const at = tierNeeds(6, 7, { plays, days }).map(need => need.at)
      expect(at[1]).toBeGreaterThan(at[0])
      expect(at[3]).toBeGreaterThan(at[2])
      expect(at[4]).toBeGreaterThan(at[3])
    }
  })

  it('상한: 매일 많이 놀아도 횟수 6·12번, 논 날 4·5·6일까지(하루는 쉰다)', () => {
    expect(tierNeeds(5, 7, { plays: 200, days: 7 }).map(need => need.at)).toEqual([...PERSONAL_CAP.plays, 3, 5, 6])
    expect(Math.max(...tierNeeds(6, 7, { plays: 200, days: 7 }).filter(need => need.unit === 'days').map(need => need.at))).toBe(6)
    // 짧은 주(시즌 날 3일)는 횟수만, 평균을 시즌 날 비율만큼 줄이고 상한 안
    const short = tierNeeds(5, 3, { plays: 70, days: 7 })
    expect(short.every(need => need.unit === 'plays')).toBe(true)
    expect(short.map(need => need.at)).toEqual([...PERSONAL_CAP.short])
    expect(tierNeeds(5, 3, { plays: 14, days: null }).map(need => need.at)).toEqual([2, 3, 4, 5, 6])
  })

  it('weekBaseline: 그 주 앞 4주만(그 주 제외) · 논 날은 아는 주만 · 기기 기록이 growth.weeks 를 보탠다', () => {
    const g = growth(20, 3, [week(THIS - 21, 6), week(THIS - 14, 12), week(THIS - 7, 9), week(THIS, 20)])
    expect(weekBaseline(g, {}, THIS, NOW)).toEqual({ plays: 9, days: null })
    const log: WeekLog = { [String(THIS - 7)]: { plays: 9, speak: 0, read: 0, days: 5 }, [String(THIS - 28)]: { plays: 13, speak: 0, read: 0, days: 6 } }
    expect(weekBaseline(g, log, THIS, NOW)).toEqual({ plays: (6 + 12 + 9 + 13) / 4, days: (5 + 6) / 2 })
    // 안 논 주(0번)는 0일로 센다
    expect(weekBaseline(growth(0, 0, [week(THIS - 7, 0)]), {}, THIS, NOW)).toEqual({ plays: 0, days: 0 })
    expect(weekBaseline(growth(0, 0), {}, THIS, NOW)).toEqual({ plays: null, days: null })
  })

  it('seasonView: 이번 주는 지난 기록에 맞춰 오르고(목요일에 끝나지 않는다), 다음 주 미리 보기도 같은 기준', () => {
    const log: WeekLog = Object.fromEntries([1, 2, 3, 4].map(back => [String(THIS - 7 * back), { plays: 20, speak: 5, read: 5, days: 6 }]))
    const view = seasonView(winter, growth(8, 4), [], [], log, NOW)!
    const now = view.weeks[6]
    expect(now).toMatchObject({ current: true, personal: true })
    expect(now.tiers.map(tier => tier.at)).toEqual([6, 12, 3, 5, 6])
    // 목요일까지(4일 · 8번) 놀아도 끝 단까지 닿지 않는다
    expect(now.tiers.map(tier => tier.reached)).toEqual([true, false, true, false, false])
    expect(view.weeks[7].tiers.map(tier => tier.at)).toEqual([6, 12, 3, 5, 6])
    // 기록이 없는 아이는 지금 값
    expect(seasonView(winter, growth(8, 4), [], [], {}, NOW)!.weeks[6]).toMatchObject({ personal: false })
  })

  it('회귀: 문턱이 바뀌어도 받은 단은 받음으로 남고, 금화·도장 합은 받은 기록으로만 센다(사라지거나 두 번 받지 않는다)', () => {
    // 기본 문턱으로 6주에 1·2·3·4·5단 + 보너스를 받았다
    const claims = [1, 2, 3, 4, 5, 6].map(tier => trackKey('winter', 2026, 6, tier))
    const coins = trackCoins(claims)
    const stamps = seasonStamps(winter, 2026, claims)
    // 나중에 개인 문턱이 크게 올라 그 주 기록으로는 닿지 않게 되어도
    const strict = trackState(winter, 6, { plays: 3, days: 2 }, claims, [], 2026, 7, { baseline: { plays: 40, days: 7 } })
    expect(strict.map(tier => tier.reached)).toEqual([false, false, false, false, false])
    expect(strict.every(tier => tier.claimed)).toBe(true)
    // 금화·도장은 받은 기록 그대로 — 문턱과 무관
    expect(trackCoins(claims)).toBe(coins)
    expect(seasonStamps(winter, 2026, claims)).toBe(stamps)
    expect(weekTrack(winter, 6, 7, { baseline: { plays: 40, days: 7 } }).map(tier => tier.reward)).toEqual(weekTrack(winter, 6).map(tier => tier.reward))
    // 같은 키를 다시 넣어도 한 번만 센다
    expect(trackCoins([...claims, ...claims])).toBe(coins)
    // seasonView 에서도 받음 · 기다리는 보상 없음
    const log: WeekLog = Object.fromEntries([1, 2, 3, 4, 5].map(back => [String(THIS - 7 * back), { plays: 40, speak: 5, read: 5, days: 7 }]))
    const w6 = seasonView(winter, growth(0, 0), claims, [], log, NOW)!.weeks[5]
    expect(w6.tiers.every(tier => tier.claimed)).toBe(true)
    expect(w6.waiting).toBe(0)
  })
})

describe('시즌 낱말 결산 — 기억한 시즌 낱말마다 스티커 한 장(정해진 순서 · 뽑기 없음)', () => {
  it('seasonWordRecord 는 learnedWords 우선, 없으면 knownWords', () => {
    expect(seasonWordRecord(['moon', 'cat'], ['moon'], ['cat'])!.map(entry => entry.known)).toEqual([true, false])
    expect(seasonWordRecord(['moon', 'cat'], undefined, ['cat'])!.map(entry => entry.known)).toEqual([false, true])
    expect(seasonWordRecord(['moon'], undefined, undefined)).toBeNull()
  })

  it('시즌 낱말 풀 = 그 시즌 주마다 나오는 낱말(중복 없음)', () => {
    expect(seasonWordPool('winter', 13)).toHaveLength(12)
    expect(seasonWordPool('winter', 2)).toEqual(['star', 'cold', 'hat', 'tree', 'milk', 'bed'])
    expect(seasonWordPool('holiday', 3)).toEqual(['star', 'tree', 'box', 'cake', 'family', 'happy'])
  })

  it('결산 카드: learnedWords ∩ 풀 · 낱말 스티커는 닿은 단 다음, 이번 주 단보다 먼저 아직 없는 스티커를 잡는다', () => {
    const cal = seasonCalendar(winter, NOW)!
    const log: WeekLog = { [String(cal.weekStarts[5])]: { plays: 9, speak: 5, read: 3, days: 4 } }
    const g = growth(0, 0, [], { learnedWords: ['apple', 'moon', 'star'], knownWords: ['cold'] })
    const view = seasonView(winter, g, [], [], log, NOW, [])!
    expect(view.words).toMatchObject({ learned: 2, total: 12 })
    const byWord = Object.fromEntries(view.words!.words.map(entry => [entry.word, entry]))
    // 6주 1·3단(닿음) → 0·1번, 낱말 star·moon(풀 순서) → 2·3번, 이번 주 1단 → 4번
    expect(view.weeks[5].tiers[0].reward).toEqual({ kind: 'sticker', index: 0 })
    expect(byWord.star).toEqual({ word: 'star', learned: true, claimed: false, index: 2, key: wordStickerKey('winter', 2026, 'star', 2) })
    expect(byWord.moon).toMatchObject({ learned: true, index: 3 })
    expect(byWord.cold).toMatchObject({ learned: false, index: null, key: null })
    expect(view.weeks[6].tiers[0].reward).toEqual({ kind: 'sticker', index: 4 })
    // 받으면 그 스티커가 앨범에 붙고 그 낱말은 받음
    const stickers = [byWord.star.key!]
    const after = seasonView(winter, g, [], [], log, NOW, stickers)!
    expect(after.album.collected).toEqual([2])
    expect(after.words!.words.find(entry => entry.word === 'star')).toMatchObject({ claimed: true, index: 2 })
    expect(after.weeks[5].tiers[0].reward).toEqual({ kind: 'sticker', index: 0 })
    expect(after.words!.words.find(entry => entry.word === 'moon')).toMatchObject({ claimed: false, index: 3 })
    // 낱말 기록이 없으면 결산 칸이 없다(꾸미지 않는다)
    expect(seasonView(winter, growth(0, 0), [], [], log, NOW)!.words).toBeNull()
  })

  it('낱말 스티커 키 정리: 풀에 있는 낱말만, 한 낱말에 한 장, 한 스티커는 한 번', () => {
    const saved = [wordStickerKey('winter', 2026, 'star', 2), wordStickerKey('winter', 2026, 'star', 3), wordStickerKey('winter', 2026, 'apple', 4), wordStickerKey('winter', 2026, 'moon', 2), stickerKey('winter', 2026, 2, 1, 2)]
    expect(cleanStickerLog(saved)).toEqual([wordStickerKey('winter', 2026, 'star', 2)])
    // 짧은 축제도 낱말 칸만큼 앨범이 넓어진다(스티커 수까지)
    expect(stickerAlbum(ev('pumpkin'), 2026, 2, []).size).toBe(2)
    expect(stickerAlbum(ev('pumpkin'), 2026, 2, [], 6).size).toBe(4)
  })
})

describe('축제 주간 — 시즌 마지막 주 4단은 도장 + 시즌 낱말 챈트', () => {
  it('마지막 주 4단에만 챈트가 붙고 도장 값·금화는 그대로', () => {
    const finale = weekTrack(holiday, 3, 7, { finale: true })
    expect(finale[CHANT_TIER - 1].reward).toEqual({ kind: 'stamp', big: false, chant: true })
    expect(rewardLabel(holiday, finale[CHANT_TIER - 1].reward, id => id)).toBe('별빛 도장 + 시즌 챈트')
    expect(weekTrack(holiday, 2, 7, { finale: false })[CHANT_TIER - 1].reward).toEqual({ kind: 'stamp', big: false })
    const claims = [trackKey('holiday', 2026, 3, CHANT_TIER)]
    expect(seasonStamps(holiday, 2026, claims)).toBe(1)
    expect(trackCoins(claims)).toBe(0)
  })

  it('마지막 주 4단을 받으면 챈트가 열린다 — 묶음은 시즌 낱말 3개씩', () => {
    const last = new Date('2026-12-29T12:00:00')
    const view = seasonView(holiday, growth(5, 3), [], [], {}, last)!
    expect(view.calendar.week).toBe(view.calendar.weeks)
    expect(view.weeks[view.calendar.weeks - 1]).toMatchObject({ finale: true })
    expect(view.weeks[view.calendar.weeks - 1].tiers[CHANT_TIER - 1].reward).toMatchObject({ chant: true })
    expect(view.chant).toMatchObject({ week: 3, unlocked: false, groups: [['star', 'tree', 'box'], ['cake', 'family', 'happy']] })
    expect(seasonView(holiday, growth(5, 3), [view.chant.key], [], {}, last)!.chant.unlocked).toBe(true)
    // 앞 주는 축제 주간이 아니다
    expect(view.weeks[0].finale).toBe(false)
  })
})

describe('지난 시즌 접기 — 요약 누계(줄지 않고 두 번 세지 않는다) · 허브 동기화 상한', () => {
  const autumnClaims = Array.from({ length: 13 }, (_, index) => [1, 2, 3, 4, 5, 6].map(tier => trackKey('autumn', 2026, index + 1, tier))).flat()

  it('열린 시즌은 지금 달력으로 정한다', () => {
    expect([...openSeasons(NOW)]).toEqual(['winter:2026'])
    expect([...openSeasons(new Date('2026-12-29T12:00:00'))].sort()).toEqual(['holiday:2026', 'winter:2026'])
  })

  it('보상 길: 지난 시즌 키를 요약 하나로 접고 꾸미기 id·열린 시즌 키는 그대로 — 금화·도장 같음, 다시 접으면 같은 배열', () => {
    const open = [trackKey('winter', 2026, 7, 1), trackKey('winter', 2026, 6, 5)]
    const saved = ['maple-scarf', ...autumnClaims, 'track:autumn:2025:1', ...open, 'snow-beanie']
    const folded = foldEventStore(saved, NOW) as string[]
    expect(folded).toEqual(['maple-scarf', ...open, 'snow-beanie', expect.stringMatching(/^track-sum:autumn:2026:/), expect.stringMatching(/^track-sum:autumn:2025:/)])
    expect(trackCoins(folded)).toBe(trackCoins(saved))
    expect(seasonStamps(ev('autumn'), 2026, folded)).toBe(seasonStamps(ev('autumn'), 2026, saved))
    expect([...expandTrackClaims(folded)].sort()).toEqual([...expandTrackClaims(saved)].sort())
    expect(foldEventStore(folded, NOW)).toBe(folded)
    expect(JSON.stringify(folded).length).toBeLessThan(JSON.stringify(saved).length / 5)
    // cleanTrackClaims 는 요약을 지우지 않는다(동료 화면이 다시 써도 남는다)
    expect(cleanTrackClaims(folded)).toEqual([...open, ...folded.slice(-2)])
  })

  it('동기화로 요약과 원래 키, 두 요약이 함께 남아도 합집합으로 한 번만 센다 · 다시 접으면 하나로', () => {
    const coins = trackCoins(autumnClaims)
    const half = foldEventStore(autumnClaims.slice(0, 40), NOW) as string[]
    const otherHalf = foldEventStore(autumnClaims.slice(30), NOW) as string[]
    const merged = [...half, ...otherHalf, ...autumnClaims.slice(10, 50)]
    expect(trackCoins(merged)).toBe(coins)
    expect(cleanTrackClaims(merged).filter(key => key.startsWith('track-sum:'))).toHaveLength(1)
    const again = foldEventStore(merged, NOW) as string[]
    expect(again).toEqual([trackSumKey('autumn', 2026, Array(13).fill(0x3f))])
    expect(trackCoins(again)).toBe(coins)
  })

  it('스티커: 지난 시즌은 앨범 번호 집합으로 접고 누계(stickerTotal)는 그대로 · 열린 시즌 앨범은 그대로', () => {
    const autumn = Array.from({ length: 12 }, (_, index) => stickerKey('autumn', 2026, 2 + Math.floor(index / 2), index % 2 ? 3 : 1, index))
    const open = [stickerKey('winter', 2026, 2, 1, 0), wordStickerKey('winter', 2026, 'moon', 1)]
    const saved = [...autumn, wordStickerKey('pumpkin', 2026, 'cat', 3), ...open]
    const folded = foldStickerLog(saved, NOW) as string[]
    expect(folded).toEqual([...open, 'sticker-sum:autumn:2026:fff', 'sticker-sum:pumpkin:2026:008'])
    expect(stickerTotal(folded)).toBe(stickerTotal(saved))
    expect(stickerTotal(saved)).toBe(15)
    expect(stickerAlbum(winter, 2026, 13, folded).collected).toEqual([0, 1])
    expect(stickerAlbum(ev('autumn'), 2026, 13, folded)).toMatchObject({ collected: Array.from({ length: 12 }, (_, index) => index), complete: true })
    expect(cleanStickerLog(folded)).toEqual(folded)
    expect(foldStickerLog(folded, NOW)).toBe(folded)
  })

  it('교환: 지난 시즌은 바꾼 칸만 남기고, 교환소는 요약을 읽어도 깨지지 않는다', () => {
    const saved = [shopKey('autumn', 2026, 'title'), shopKey('autumn', 2026, 'decor', 'wizard-hat'), shopKey('winter', 2026, 'frame')]
    const folded = foldShopLog(saved, NOW) as string[]
    expect(folded).toEqual([shopKey('winter', 2026, 'frame'), 'shop-sum:autumn:2026:5'])
    expect(cleanShopLog(folded)).toEqual(folded)
    expect(stampShop(winter, 2026, 20, folded, []).frame).toBe(true)
    const autumnShop = stampShop(ev('autumn'), 2026, 40, folded, [])
    expect(autumnShop.title).toBe('단풍 산책가')
    expect(autumnShop.offers.find(offer => offer.slot === 'decor')!.owned).toBe(true)
    expect(autumnShop.balance).toBe(40 - 8 - 24)
  })

  it('여러 해를 쌓아도 접은 기록은 시즌마다 한 줄 — 허브 동기화 상한(9만 자) 안', () => {
    const years = Array.from({ length: 10 }, (_, index) => 2026 + index)
    const saved: string[] = []
    for (const year of years) for (const event of SEASON_EVENTS) for (let w = 1; w <= 14; w++) for (let tier = 1; tier <= 6; tier++) saved.push(trackKey(event.id, year, w, tier))
    const folded = foldEventStore(saved, NOW) as string[]
    expect(JSON.stringify(saved).length).toBeGreaterThan(90_000)
    expect(JSON.stringify(folded).length).toBeLessThan(8_000)
    expect(trackCoins(folded)).toBe(trackCoins(saved))
  })
})

describe('받을 보상 수(허브 탭 알림 점) — 화면의 「받기」 단추 수와 같다', () => {
  const log: WeekLog = { [String(THIS - 7)]: { plays: 5, speak: 0, read: 0, days: 4 } }
  const extra = { starts: { 'start:winter:2026': { learned: 0, plays: 0, week: 1, avg: 0 } } }

  it('열린 주의 닿고 안 받은 단(보너스 포함) + 닿은 공연 등급 + 기억한 시즌 낱말 스티커', () => {
    const g = growth(2, 1, [week(THIS - 7, 5), week(THIS, 2)], { learnedWords: ['star', 'moon', 'apple'] })
    const view = seasonView(winter, g, [], [], log, NOW, [], extra)!
    const track = view.weeks.filter(item => item.open).reduce((sum, item) => sum + item.waiting, 0)
    const stage = view.stage.tiers.filter(tier => tier.reached && !tier.claimed).length
    const words = view.words!.words.filter(entry => entry.learned && !entry.claimed && entry.key !== null).length
    // 6주 5단 + 이번 주 1단 · 새 낱말 3개 → 1등급 · 기억한 시즌 낱말 star·moon
    expect([track, stage, words]).toEqual([6, 1, 2])
    expect(seasonRewardsWaiting(view)).toBe(9)
    // 받으면 준다
    const claims = [trackKey('winter', 2026, 6, 2), trackKey('winter', 2026, 6, 4)]
    expect(seasonRewardsWaiting(seasonView(winter, g, claims, [], log, NOW, [], { ...extra, stageLog: ['stage:winter:2026:1'] })!)).toBe(6)
  })

  it('열린 모든 이벤트 합 · 받을 것이 없으면 0(낱말 기록·놀이 기록이 없으면 꾸미지 않는다)', () => {
    const g = growth(2, 1, [week(THIS - 7, 5), week(THIS, 2)])
    const sum = activeEvents(g, [], NOW).reduce((total, { event }) => total + seasonRewardsWaiting(seasonView(event, g, [], [], log, NOW)!), 0)
    expect(pendingSeasonRewards(g, [], [], log, NOW)).toBe(sum)
    expect(sum).toBeGreaterThan(0)
    expect(pendingSeasonRewards(growth(0, 0), [], [], {}, NOW)).toBe(0)
  })
})
