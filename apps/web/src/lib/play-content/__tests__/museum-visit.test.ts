// apps/web/src/lib/play-content/__tests__/museum-visit.test.ts
// 박물관 가까운 목표(M8) · 걷는 관람 끌기(M9) · 직접 기증 놓기(M7) 판정
import { describe, expect, it } from 'vitest'
import { buildMuseum, completedHalls, donationPlaced, dropTarget, goalLine, hallAwaiting, hallClaimable, MUSEUM_HALLS, museumGoal, newlyCompleted, swipeStep, SWIPE_MIN, walkDirection, openHalls } from '../museum'

const g = (known: number) => ({ words: { known, met: known, next: 10, previous: 0 } })
const animals = [...MUSEUM_HALLS[0].words]

describe('museumGoal · goalLine (가까운 목표가 맨 위)', () => {
  it('열린 전시실 중 완성까지 가장 적게 남은 전시실 — 「동물관 완성까지 2칸」', () => {
    const museum = buildMuseum(g(0), animals.slice(0, animals.length - 2))
    const goal = museumGoal(museum, 'animal')!
    expect(goal).toMatchObject({ kind: 'fill', left: 2, current: true })
    expect(goal.hall.id).toBe('animal')
    expect(goalLine(goal, false)).toBe('Animals Hall: 2 more to finish')
  })
  it('다른 전시실이 더 가까우면 그 전시실(current=false), 같으면 지금 전시실', () => {
    // 동물관 1칸 + 음식관 5칸 중 4칸 → 음식관이 1칸 남아 더 가깝다
    const food = [...MUSEUM_HALLS[1].words]
    const museum = buildMuseum(g(0), [animals[0], ...food.slice(0, food.length - 1)])
    const goal = museumGoal(museum, 'animal')!
    expect(goal.kind).toBe('fill')
    expect(goal.hall.id).toBe('food')
    expect(goal.current).toBe(false)
    expect(goalLine(goal, false)).toBe('Food Hall: 1 more to finish')
    // 같은 남은 수면 지금 보고 있는 전시실이 목표
    const tie = buildMuseum(g(0), [...animals.slice(0, animals.length - 1), ...food.slice(0, food.length - 1)])
    expect(museumGoal(tie, 'food')?.hall.id).toBe('food')
    expect(museumGoal(tie, 'animal')?.hall.id).toBe('animal')
  })
  it('수 방식은 「완성」을 말하지 않고 빈 받침대 수로만', () => {
    const museum = buildMuseum(g(6))
    const goal = museumGoal(museum, 'animal')!
    expect(goal.kind).toBe('fill')
    expect(goalLine(goal, true)).toBe('Animals Hall: 2 empty stands')
    expect(goalLine(goal, true)).not.toContain('finish')
  })
  it('열린 전시실이 모두 찼으면 다음 잠긴 전시실 문 열기까지, 목표가 없으면 null', () => {
    const built = buildMuseum(g(0), animals)
    // 동물관만 열리고 다 찬 박물관(뒤 전시실 문턱을 높여 잠가 둔다)
    const museum = { ...built, halls: built.halls.map((hall, index) => index === 0 ? hall : { ...hall, unlockAt: 100 }) }
    expect(openHalls(museum).map(hall => hall.id)).toEqual(['animal'])
    const goal = museumGoal(museum, 'animal')!
    expect(goal).toMatchObject({ kind: 'locked', need: 100 - animals.length, current: false })
    expect(goalLine(goal, false)).toBe(`${100 - animals.length} more words to open Food Hall`)
    const full = { ...museum, halls: museum.halls.map(hall => ({ ...hall, complete: true, unlockAt: 0 })) }
    expect(museumGoal(full, 'animal')).toBeNull()
  })
})

describe('swipeStep · walkDirection (걷는 관람)', () => {
  it('왼쪽으로 길게 끌면 다음, 오른쪽이면 앞, 짧거나 세로면 제자리', () => {
    expect(swipeStep(-SWIPE_MIN - 1, 4)).toBe(1)
    expect(swipeStep(SWIPE_MIN + 10, -6)).toBe(-1)
    expect(swipeStep(-(SWIPE_MIN - 1), 0)).toBe(0)
    expect(swipeStep(-90, 80)).toBe(0)
    expect(swipeStep(Number.NaN, 0)).toBe(0)
  })
  it('열린 전시실 차례로 걷는 방향을 정한다', () => {
    const open = [{ id: 'animal' as const }, { id: 'food' as const }, { id: 'color' as const }]
    expect(walkDirection(open, 'animal', 'color')).toBe('next')
    expect(walkDirection(open, 'color', 'food')).toBe('prev')
    expect(walkDirection(open, 'food', 'food')).toBeNull()
    expect(walkDirection(open, 'food', 'body')).toBeNull()
  })
})

describe('dropTarget · donationPlaced (직접 기증)', () => {
  const rects = [{ left: 0, top: 0, right: 100, bottom: 100 }, null, { left: 300, top: 0, right: 400, bottom: 100 }]
  it('손가락이 든 빈 받침대(둘레 여유 포함)만 고르고, 찬 받침대·크기 0 상자는 건너뛴다', () => {
    expect(dropTarget(50, 50, rects)).toBe(0)
    expect(dropTarget(408, 50, rects)).toBe(2)
    expect(dropTarget(200, 50, rects)).toBeNull()
    expect(dropTarget(0, 0, [{ left: 0, top: 0, right: 0, bottom: 0 }])).toBeNull()
  })
  it('보이는 카드를 다 놓으면 「외 n개」까지 함께 기록, 아니면 놓은 낱말만', () => {
    const gifts = ['bear', 'bird', 'cat', 'cow', 'dog']
    const one = donationPlaced(gifts, [], 'bear')
    expect(one).toEqual({ placed: ['bear'], record: ['bear'], done: false })
    const two = donationPlaced(gifts, one.placed, 'bird')
    expect(two.done).toBe(false)
    const all = donationPlaced(gifts, two.placed, 'cat')
    expect(all).toEqual({ placed: gifts, record: gifts, done: true })
    expect(donationPlaced(gifts, [], 'zebra')).toEqual({ placed: [], record: [], done: false })
  })
})

describe('기다리는 기증 카드가 있으면 완성이 아니다(「나중에 놓기」 뒤 거짓 완성 막기)', () => {
  it('hallAwaiting · hallClaimable · newlyCompleted · completedHalls: 카드가 기다리는 전시실은 완성으로 치지 않는다', () => {
    const museum = buildMuseum(g(0), animals)
    const hall = museum.halls[0]
    expect(hall.complete).toBe(true)
    expect(hallAwaiting(hall, ['cat', 'dog', 'apple'])).toBe(2)
    expect(hallAwaiting(hall, [])).toBe(0)
    expect(hallClaimable(museum, hall, ['cat'])).toBe(false)
    expect(hallClaimable(museum, hall, ['apple'])).toBe(true)
    expect(hallClaimable(museum, hall)).toBe(true)
    expect(newlyCompleted(museum, [], ['cat'])).toEqual([])
    expect(newlyCompleted(museum, [])).toEqual(['animal'])
    expect(completedHalls(museum, ['cat']).done).toBe(0)
    expect(completedHalls(museum, []).done).toBe(1)
    // 수 방식은 기다리는 카드와 상관없이 완성을 주장하지 않는다
    const counted = buildMuseum(g(animals.length))
    expect(hallClaimable(counted, counted.halls[0], [])).toBe(false)
  })
  it('칸은 다 찼고 카드만 기다리면 가까운 목표는 「기증 카드 n장을 놓으면 ○○관 완성!」', () => {
    const museum = buildMuseum(g(0), animals)
    const goal = museumGoal(museum, 'animal', ['cat', 'dog'])!
    expect(goal).toMatchObject({ kind: 'donate', cards: 2, current: true })
    expect(goal.hall.id).toBe('animal')
    expect(goalLine(goal, false)).toBe('Place 2 cards to finish Animals Hall!')
    // 다른 전시실을 보고 있어도 목표는 카드가 기다리는 동물관(남은 일 2 < 다른 전시실 빈 칸)
    expect(museumGoal(museum, 'food', ['cat', 'dog'])).toMatchObject({ kind: 'donate', current: false })
    // 카드를 다 놓으면 그 전시실은 목표에서 빠진다
    expect(museumGoal(museum, 'animal', [])).toMatchObject({ kind: 'fill' })
    expect(museumGoal(museum, 'animal', [])?.hall.id).not.toBe('animal')
  })
  it('빈 칸과 카드가 함께 남으면 빈 칸(fill) 목표 — 남은 일(빈 칸 + 카드)로 가까운 전시실을 고른다', () => {
    const food = [...MUSEUM_HALLS[1].words]
    // 동물관: 빈 칸 1 + 카드 3 = 4 · 음식관: 빈 칸 2 = 2 → 음식관
    const museum = buildMuseum(g(0), [...animals.slice(0, animals.length - 1), ...food.slice(0, food.length - 2)])
    const waiting = animals.slice(0, 3)
    const goal = museumGoal(museum, 'animal', waiting)!
    expect(goal).toMatchObject({ kind: 'fill', left: 2 })
    expect(goal.hall.id).toBe('food')
    // 카드가 없으면 동물관(빈 칸 1)이 더 가깝다
    expect(museumGoal(museum, 'animal')).toMatchObject({ kind: 'fill', left: 1 })
  })
})
