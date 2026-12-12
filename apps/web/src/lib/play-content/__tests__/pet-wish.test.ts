// apps/web/src/lib/play-content/__tests__/pet-wish.test.ts
import { describe, expect, it } from 'vitest'
import { CARE_ITEMS } from '../pet-care'
import { COMPANIONS } from '../companions'
import { cleanWishLog, hasWishMark, isWished, markWish, WISH_CHOICES, WISH_LINES, WISH_LOG_MAX, wishChoices, wishFor, WISHES, wishToken } from '../pet-wish'
import { mergeValue } from '../hub-sync'

describe('오늘의 부탁 — 날짜와 동료로만 정한다(뽑기 없음)', () => {
  it('돌봄 아이템마다 영어 부탁이 있고, 원하는 물건의 영어 낱말이 문장에 들어 있다', () => {
    const word: Record<string, RegExp> = { cookie: /cookie/i, berries: /berries/i, milk: /milk/i, cake: /cake/i, ball: /ball/i, yarn: /yarn/i, duck: /duck/i, wand: /wand/i }
    for (const item of CARE_ITEMS) {
      const wish = WISHES[item.id]
      expect(wish.want).toBe(item.id)
      expect(wish.en).toMatch(word[item.id])
      expect(wish.en).toMatch(/^[A-Za-z ,.!?']+$/)
      expect(wish.thanks.en).toMatch(/^[A-Za-z ,.!?']+$/)
      expect(wish.ko.length).toBeGreaterThan(0)
      expect(wish.thanks.ko.length).toBeGreaterThan(0)
    }
  })

  it('물건마다 부탁 문장이 2~3가지이고, 모두 그 물건의 영어 낱말을 담고 서로 다르다', () => {
    const word: Record<string, RegExp> = { cookie: /cookie/i, berries: /berries/i, milk: /milk/i, cake: /cake/i, ball: /ball/i, yarn: /yarn/i, duck: /duck/i, wand: /wand/i }
    for (const item of CARE_ITEMS) {
      const lines = WISH_LINES[item.id]
      expect(lines.length).toBeGreaterThanOrEqual(2)
      expect(lines.length).toBeLessThanOrEqual(3)
      expect(new Set(lines.map(line => line.en)).size).toBe(lines.length)
      for (const line of lines) {
        expect(line.want).toBe(item.id)
        expect(line.en).toMatch(word[item.id])
        expect(line.en).toMatch(/^[A-Za-z ,.!?']+$/)
        expect(line.ko).toMatch(/[가-힣]/)
      }
    }
  })

  it('같은 물건이 여드레 뒤에 다시 와도 다른 문장으로 부탁한다(날짜로만 정한다)', () => {
    for (const companion of COMPANIONS) {
      const said = new Map<string, Set<string>>()
      for (let day = 20_400; day < 20_400 + 48; day += 1) {
        const wish = wishFor(day, companion.id)
        said.set(wish.want, (said.get(wish.want) ?? new Set()).add(wish.en))
      }
      for (const item of CARE_ITEMS) expect(said.get(item.id)?.size).toBe(WISH_LINES[item.id].length)
      // 여드레 뒤 같은 날에는 물건도 바뀐다
      for (let day = 20_400; day < 20_440; day += 1) expect(wishFor(day + 8, companion.id).want).not.toBe(wishFor(day, companion.id).want)
    }
  })

  it('묶음 경계를 넘어도 바로 앞날과 같은 물건이 이어지지 않는다', () => {
    for (const companion of COMPANIONS) {
      for (const day of [...Array.from({ length: 80 }, (_, i) => i - 40), ...Array.from({ length: 200 }, (_, i) => 20_400 + i)]) expect(wishFor(day + 1, companion.id).want).not.toBe(wishFor(day, companion.id).want)
    }
  })

  it('같은 날·같은 동료면 늘 같은 부탁이다', () => {
    for (const companion of COMPANIONS) expect(wishFor(20_000, companion.id)).toBe(wishFor(20_000, companion.id))
  })

  it('바로 앞날과 같은 부탁이 이어지지 않고, 여드레 동안 여덟 부탁이 한 번씩 나온다', () => {
    for (const companion of COMPANIONS) {
      const week = Array.from({ length: CARE_ITEMS.length }, (_, index) => wishFor(20_400 + index, companion.id).want)
      expect(new Set(week).size).toBe(CARE_ITEMS.length)
      for (let index = 1; index < week.length; index += 1) expect(week[index]).not.toBe(week[index - 1])
    }
  })

  it('이상한 일 번호도 부탁을 낸다', () => {
    expect(wishFor(Number.NaN, 'dragon')).toBe(wishFor(0, 'dragon'))
    expect(wishFor(-3, 'lumi').want).toBeTruthy()
  })

  it('고를 카드는 네 장이고, 원하는 것 하나와 겹치지 않는 셋이다', () => {
    for (const companion of COMPANIONS) {
      for (let day = 20_000; day < 20_030; day += 1) {
        const choices = wishChoices(day, companion.id)
        expect(choices).toHaveLength(WISH_CHOICES)
        expect(new Set(choices).size).toBe(WISH_CHOICES)
        expect(choices.filter(id => id === wishFor(day, companion.id).want)).toHaveLength(1)
        expect(wishChoices(day, companion.id)).toEqual(choices)
      }
    }
  })

  it('맞는 자리가 날마다 바뀐다(늘 같은 칸이면 듣지 않고 누른다)', () => {
    const spots = new Set(Array.from({ length: 8 }, (_, index) => {
      const day = 20_100 + index
      return wishChoices(day, 'momo').indexOf(wishFor(day, 'momo').want)
    }))
    expect(spots.size).toBeGreaterThan(1)
  })

  it('맞는지만 본다 — 틀려도 잃는 것 없음', () => {
    expect(isWished(WISHES.cookie, 'cookie')).toBe(true)
    expect(isWished(WISHES.cookie, 'cake')).toBe(false)
  })
})

describe('부탁 기록(everyen-play-wish) — 들었는지·들어줬는지', () => {
  it('표식을 더하면 그날 그 동료만 표시된다', () => {
    const log = markWish([], 100, 'dragon', 'heard')
    expect(hasWishMark(log, 100, 'dragon', 'heard')).toBe(true)
    expect(hasWishMark(log, 100, 'dragon', 'done')).toBe(false)
    expect(hasWishMark(log, 101, 'dragon', 'heard')).toBe(false)
    expect(hasWishMark(log, 100, 'lumi', 'heard')).toBe(false)
  })

  it('들어줬으면 들은 것이기도 하다 · 같은 표식은 겹치지 않는다', () => {
    const log = markWish(markWish([], 100, 'dragon', 'done'), 100, 'dragon', 'done')
    expect(log).toEqual([wishToken(100, 'dragon', 'done')])
    expect(hasWishMark(log, 100, 'dragon', 'heard')).toBe(true)
  })

  it('저장값 정리: 모르는 동료·모양이 틀린 값은 버리고, 날짜순 최근 60개만', () => {
    expect(cleanWishLog(null)).toEqual([])
    expect(cleanWishLog({ a: 1 })).toEqual([])
    expect(cleanWishLog(['1:ghost:done', 'x:dragon:done', '1:dragon:eaten', 7, '1:dragon:done', '1:dragon:done'])).toEqual(['1:dragon:done'])
    const many = Array.from({ length: 80 }, (_, index) => wishToken(200 - index, 'lumi', 'heard'))
    const clean = cleanWishLog(many)
    expect(clean).toHaveLength(WISH_LOG_MAX)
    expect(clean[0]).toBe(wishToken(141, 'lumi', 'heard'))
    expect(clean.at(-1)).toBe(wishToken(200, 'lumi', 'heard'))
  })

  it('두 기기에서 따로 들어준 기록은 서버 합치기(배열 합집합) 뒤에도 둘 다 남는다', () => {
    const a = JSON.stringify(markWish([], 100, 'dragon', 'done'))
    const b = JSON.stringify(markWish([], 100, 'lumi', 'done'))
    const merged = cleanWishLog(JSON.parse(mergeValue(a, b)))
    expect(hasWishMark(merged, 100, 'dragon', 'done')).toBe(true)
    expect(hasWishMark(merged, 100, 'lumi', 'done')).toBe(true)
  })
})
