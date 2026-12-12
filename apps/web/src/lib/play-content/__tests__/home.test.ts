// apps/web/src/lib/play-content/__tests__/home.test.ts
import { describe, expect, it } from 'vitest'
import * as H from '../home'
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

describe('동료의 집 — 뒤집기·돌리기·세트·방문', () => {
  const owned = (ids: Parameters<typeof H.buyFurniture>[1][]) => ids.reduce(H.buyFurniture, H.EMPTY_HOME)

  it('뒤집기·돌리기는 칸에 저장되고 cleanHome 을 거쳐도 남는다', () => {
    let home = H.place(owned(['cloud-bed']), 'room', 2, 'cloud-bed')
    home = H.turnItem(H.turnItem(H.flipItem(home, 'room', 2), 'room', 2), 'room', 2)
    expect(H.cellPose(home, 'room', 2)).toEqual({ flip: true, turn: 2 })
    expect(H.poseTransform(H.cellPose(home, 'room', 2))).toBe('rotate(180deg) scaleX(-1)')
    const restored = H.cleanHome(JSON.parse(JSON.stringify(home)))
    expect(H.cellPose(restored, 'room', 2)).toEqual({ flip: true, turn: 2 })
    // 네 번 돌리면 원래대로, 빈칸은 바뀌지 않는다
    expect(H.cellPose(H.turnItem(H.turnItem(home, 'room', 2), 'room', 2), 'room', 2)).toEqual({ flip: true, turn: 0 })
    expect(H.flipItem(home, 'room', 0)).toBe(home)
    // 치우거나 다른 것을 놓으면 모양은 기본으로
    expect(H.cellPose(H.pickUp(home, 'room', 2), 'room', 2)).toEqual(H.PLAIN_POSE)
  })

  it('옛 저장값(모양 없음)·잘못된 모양은 기본으로 읽는다', () => {
    const old = H.cleanHome({ owned: ['cloud-bed'], placed: { room: ['cloud-bed'] } })
    expect(H.cellPose(old, 'room', 0)).toEqual(H.PLAIN_POSE)
    expect(old.pose).toBeUndefined()
    const bad = H.cleanHome({ owned: ['cloud-bed'], placed: { room: ['cloud-bed'] }, pose: { room: [{ flip: 'x', turn: 7 }, { flip: true, turn: 1 }] }, visitDay: 'a' })
    expect(H.cellPose(bad, 'room', 0)).toEqual(H.PLAIN_POSE)
    expect(H.cellPose(bad, 'room', 1)).toEqual(H.PLAIN_POSE) // 빈칸의 모양은 버린다
    expect(bad.visitDay).toBeUndefined()
  })

  it('세트를 한 방에 다 놓으면 완성 + 아늑함 보너스', () => {
    let home = owned(['study-desk', 'bookshelf', 'star-lamp-tall'])
    home = H.place(H.place(home, 'room', 0, 'study-desk'), 'room', 1, 'bookshelf')
    home = H.place(home, 'attic', 0, 'star-lamp-tall')
    const study = () => H.setProgress(home).find(item => item.set.id === 'study')!
    expect(study()).toMatchObject({ have: 2, done: false })
    expect(H.cozinessTotal(home)).toBe(H.coziness(home))
    home = H.place(home, 'room', 2, 'star-lamp-tall')
    expect(study()).toMatchObject({ have: 3, done: true, room: 'room' })
    expect(H.cozinessTotal(home)).toBe(H.coziness(home) + 3)
  })

  it('아늑함 단계 1~5', () => {
    expect(H.cozyRank(0).rank).toBe(1)
    expect(H.cozyRank(4).rank).toBe(2)
    expect(H.cozyRank(100)).toEqual({ rank: 5, ratio: 1 })
  })

  it('방문 한마디는 방 상태로만 정해진다', () => {
    expect(H.visitComment(H.EMPTY_HOME, 'room')).toBe('뭐부터 놓을까?')
    const home = H.place(owned(['bookshelf']), 'room', 4, 'bookshelf')
    expect(H.visitComment(home, 'room')).toBe('책장이 있어서 책 읽고 싶어!')
    const two = H.place(H.place(owned(['bookshelf', 'cloud-bed']), 'room', 0, 'cloud-bed'), 'room', 1, 'bookshelf')
    expect(H.visitComment(two, 'room')).toBe(H.visitComment(H.cleanHome(JSON.parse(JSON.stringify(two))), 'room'))
  })

  it('날 번호마다 한 번만 방문', () => {
    const home = H.markVisit(H.EMPTY_HOME, 7)
    expect(H.shouldVisit(home, 7)).toBe(false)
    expect(H.shouldVisit(home, 8)).toBe(true)
    expect(H.cleanHome(home).visitDay).toBe(7)
  })
})

describe('동료의 집 — 세트 테마·동료 가구 놀이', () => {
  it('완성한 세트가 있는 방만 그 세트 테마', () => {
    let home = H.EMPTY_HOME
    for (const id of ['study-desk', 'bookshelf', 'star-lamp-tall'] as const) home = H.buyFurniture(home, id)
    expect(H.roomTheme(home, 'room')).toBeNull()
    home = H.place(H.place(H.place(home, 'room', 0, 'study-desk'), 'room', 1, 'bookshelf'), 'room', 2, 'star-lamp-tall')
    expect(H.roomTheme(home, 'room')).toBe('study')
    expect(H.roomTheme(home, 'attic')).toBeNull()
  })
  it('침대·의자·피아노가 놓인 칸을 동료 놀이 자리로 준다', () => {
    let home = H.EMPTY_HOME
    for (const id of ['cloud-bed', 'mini-piano', 'sun-rug'] as const) home = H.buyFurniture(home, id)
    home = H.place(H.place(H.place(home, 'room', 9, 'cloud-bed'), 'room', 2, 'mini-piano'), 'room', 0, 'sun-rug')
    expect(H.companionSpots(home, 'room').map(s => [s.cell, s.col, s.row, s.action])).toEqual([[2, 2, 0, 'listen'], [9, 1, 2, 'sleep']])
    expect(H.companionSpots(home, 'attic')).toEqual([])
  })
})
