// apps/web/src/lib/play-content/__tests__/home.test.ts
import { describe, expect, it } from 'vitest'
import { bag, buyFurniture, cleanHome, coziness, EMPTY_HOME, homeSpent, pickUp, place, ROOMS, roomCells } from '../home'
import type { PlayGrowth } from '../growth'

const g = (playDays = 0, known = 0): PlayGrowth => {
  const s = (total: number) => ({ total, today: 0, week: 0 })
  return { skills: { listen: s(0), speak: s(0), read: s(0), write: s(0) }, words: { known, met: known, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0, playDays }
}

describe('동료의 집 — 금화로 사서 격자에 놓기', () => {
  it('사면 가방에 들어가고, 같은 가구는 두 번 사지 않는다', () => {
    const home = buyFurniture(buyFurniture(EMPTY_HOME, 'cloud-bed'), 'cloud-bed')
    expect(home.owned).toEqual(['cloud-bed'])
    expect(bag(home)).toEqual(['cloud-bed'])
    expect(homeSpent(home)).toBe(40)
  })

  it('놓기·옮기기·치우기', () => {
    let home = buyFurniture(buyFurniture(EMPTY_HOME, 'cloud-bed'), 'sun-rug')
    home = place(home, 'room', 0, 'cloud-bed')
    expect(roomCells(home, 'room')[0]).toBe('cloud-bed')
    expect(bag(home)).toEqual(['sun-rug'])
    home = place(home, 'attic', 5, 'cloud-bed')
    expect(roomCells(home, 'room')[0]).toBeNull()
    expect(roomCells(home, 'attic')[5]).toBe('cloud-bed')
    home = place(home, 'attic', 5, 'sun-rug')
    expect(bag(home)).toEqual(['cloud-bed'])
    expect(coziness(home)).toBe(1)
    home = pickUp(home, 'attic', 5)
    expect(bag(home).sort()).toEqual(['cloud-bed', 'sun-rug'])
  })

  it('가지지 않은 가구는 놓을 수 없다', () => {
    expect(place(EMPTY_HOME, 'room', 0, 'aquarium')).toBe(EMPTY_HOME)
  })

  it('방은 학습 이정표로 열린다', () => {
    const open = (growth: PlayGrowth) => ROOMS.filter(room => room.open(growth)).map(room => room.id)
    expect(open(g())).toEqual(['room'])
    expect(open(g(14, 50))).toEqual(['room', 'attic', 'greenhouse'])
  })

  it('저장값 정리: 모르는 가구·가지지 않은 배치 제거', () => {
    const home = cleanHome({ owned: ['cloud-bed', 'nope', 'cloud-bed'], placed: { room: ['cloud-bed', 'aquarium'] } })
    expect(home.owned).toEqual(['cloud-bed'])
    expect(roomCells(home, 'room').slice(0, 2)).toEqual(['cloud-bed', null])
    expect(cleanHome('x')).toEqual(EMPTY_HOME)
  })
})

describe('동료의 집 — 집 꾸미기 아이템도 가구 옆에 놓는다', () => {
  it('가진 집 꾸미기만 가방에 들고 격자에 놓는다(정원·착용 아이템은 못 놓는다)', () => {
    const extra = ['star-lamp', 'treasure'] as const
    expect(bag(EMPTY_HOME, [...extra])).toEqual(['star-lamp', 'treasure'])
    let home = place(EMPTY_HOME, 'room', 0, 'star-lamp', [...extra])
    expect(roomCells(home, 'room')[0]).toBe('star-lamp')
    expect(bag(home, [...extra])).toEqual(['treasure'])
    expect(coziness(home)).toBe(1)
    expect(place(home, 'room', 1, 'moon-lantern', [...extra])).toBe(home)
    expect(place(home, 'room', 1, 'holiday-tree', ['holiday-tree'])).toBe(home)
    expect(place(home, 'room', 1, 'crown', ['crown'])).toBe(home)
    home = pickUp(home, 'room', 0)
    expect(bag(home, [...extra])).toEqual(['star-lamp', 'treasure'])
  })
  it('저장값의 집 꾸미기는 남기고, 정원·착용·중복은 뺀다', () => {
    const home = cleanHome({ owned: [], placed: { room: ['moon-bell', 'holiday-tree', 'crown', 'moon-bell'] } })
    expect(roomCells(home, 'room').slice(0, 4)).toEqual(['moon-bell', null, null, null])
  })
})
