// apps/web/src/lib/play-content/__tests__/home.test.ts
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import * as H from '../home'
import { bag, buyFurniture, cleanHome, coziness, EMPTY_HOME, homeSpent, pickUp, place, ROOMS, roomCells } from '../home'
import type { PlayGrowth } from '../growth'

const g = (playDays = 0, known = 0): PlayGrowth => {
  const s = (total: number) => ({ total, today: 0, week: 0 })
  return { skills: { listen: s(0), speak: s(0), read: s(0), write: s(0) }, words: { known, met: known, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0, playDays }
}
const owned = (ids: H.FurnitureId[]) => ids.reduce(H.buyFurniture, H.EMPTY_HOME)

describe('동료의 집 — 금화로 사서 칸에 놓기', () => {
  it('사면 가방에 들어가고, 같은 가구는 두 번 사지 않는다', () => {
    const home = buyFurniture(buyFurniture(EMPTY_HOME, 'cloud-bed'), 'cloud-bed')
    expect(home.owned).toEqual(['cloud-bed'])
    expect(bag(home)).toEqual(['cloud-bed'])
    expect(homeSpent(home)).toBe(40)
  })

  it('놓기·옮기기·치우기', () => {
    let home = buyFurniture(buyFurniture(EMPTY_HOME, 'cloud-bed'), 'sun-rug')
    home = place(home, 'room', 4, 'cloud-bed')
    expect(roomCells(home, 'room')[4]).toBe('cloud-bed')
    expect(bag(home)).toEqual(['sun-rug'])
    home = place(home, 'attic', 5, 'cloud-bed')
    expect(roomCells(home, 'room')[4]).toBeNull()
    expect(roomCells(home, 'attic')[5]).toBe('cloud-bed')
    home = place(home, 'attic', 5, 'sun-rug')
    expect(bag(home)).toEqual(['cloud-bed'])
    expect(coziness(home)).toBe(1)
    home = pickUp(home, 'attic', 5)
    expect(bag(home).sort()).toEqual(['cloud-bed', 'sun-rug'])
  })

  it('가지지 않은 가구는 놓을 수 없다', () => {
    expect(place(EMPTY_HOME, 'room', 4, 'aquarium')).toBe(EMPTY_HOME)
  })

  it('방은 학습 이정표로 열린다', () => {
    const open = (growth: PlayGrowth) => ROOMS.filter(room => room.open(growth)).map(room => room.id)
    expect(open(g())).toEqual(['room'])
    expect(open(g(14, 50))).toEqual(['room', 'attic', 'greenhouse'])
    expect(open(g(30, 50))).toEqual(['room', 'attic', 'greenhouse', 'seaside'])
  })

  it('저장값 정리: 모르는 가구·가지지 않은 배치 제거', () => {
    const home = cleanHome({ owned: ['cloud-bed', 'nope', 'cloud-bed'], placed: { room: [null, null, null, null, 'cloud-bed', 'aquarium'] } })
    expect(home.owned).toEqual(['cloud-bed'])
    expect(roomCells(home, 'room').slice(4, 6)).toEqual(['cloud-bed', null])
    expect(cleanHome('x')).toEqual(EMPTY_HOME)
  })
})

describe('동료의 집 — 벽 줄과 바닥 두 줄', () => {
  it('0줄은 벽, 1줄은 바닥 뒤, 2줄은 바닥 앞', () => {
    expect(H.WALL_CELLS).toEqual([0, 1, 2, 3])
    expect(H.FLOOR_CELLS).toEqual([4, 5, 6, 7, 8, 9, 10, 11])
    expect([0, 3, 4, 7, 8, 11].map(H.cellSurface)).toEqual(['wall', 'wall', 'floor', 'floor', 'floor', 'floor'])
    expect([0, 4, 7, 8, 11].map(H.cellDepth)).toEqual([null, 'back', 'back', 'front', 'front'])
  })

  it('가구·집 꾸미기마다 놓이는 면이 있고, 맞지 않는 면에는 놓지 못한다', () => {
    const home = owned(['cloud-bed', 'moon-window'])
    expect(H.homeItemSurface('cloud-bed')).toBe('floor')
    expect(H.homeItemSurface('moon-window')).toBe('wall')
    expect(H.homeItemSurface('note-mobile')).toBe('wall')
    expect(H.homeItemSurface('rainbow-mat')).toBe('floor')
    expect(place(home, 'room', 0, 'cloud-bed')).toBe(home)
    expect(place(home, 'room', 4, 'moon-window')).toBe(home)
    expect(place(home, 'room', 12, 'cloud-bed')).toBe(home)
    expect(place(home, 'room', -1, 'moon-window')).toBe(home)
    const ok = place(place(home, 'room', 11, 'cloud-bed'), 'room', 2, 'moon-window')
    expect(roomCells(ok, 'room')[11]).toBe('cloud-bed')
    expect(roomCells(ok, 'room')[2]).toBe('moon-window')
    // 집 꾸미기도 면을 따른다
    expect(place(EMPTY_HOME, 'room', 5, 'note-mobile', ['note-mobile'])).toBe(EMPTY_HOME)
    expect(roomCells(place(EMPTY_HOME, 'room', 1, 'note-mobile', ['note-mobile']), 'room')[1]).toBe('note-mobile')
  })

  it('옮기려는 칸에 맞지 않는 면이면 원래 자리에 그대로 둔다', () => {
    const home = place(owned(['cloud-bed']), 'room', 6, 'cloud-bed')
    expect(place(home, 'attic', 1, 'cloud-bed')).toBe(home)
    expect(roomCells(home, 'room')[6]).toBe('cloud-bed')
  })

  it('옛 저장값 이전: 맞지 않는 면(벽 줄 침대·바닥 창문)에 있던 것은 가방으로, 맞는 것은 그대로', () => {
    const saved = {
      owned: ['cloud-bed', 'moon-window', 'bookshelf', 'sun-rug'],
      placed: { room: ['cloud-bed', 'moon-window', null, null, 'moon-window', 'bookshelf', null, null, null, null, null, 'sun-rug'], attic: ['note-mobile', null, null, null, 'rainbow-mat'] },
      pose: { room: [{ flip: true, turn: 1 }, { flip: true, turn: 2 }, null, null, null, { flip: false, turn: 3 }] },
    }
    const home = cleanHome(saved)
    expect(home.owned).toEqual(['cloud-bed', 'moon-window', 'bookshelf', 'sun-rug'])
    expect(roomCells(home, 'room')).toEqual([null, 'moon-window', null, null, null, 'bookshelf', null, null, null, null, null, 'sun-rug'])
    expect(roomCells(home, 'attic').slice(0, 5)).toEqual(['note-mobile', null, null, null, 'rainbow-mat'])
    expect(bag(home)).toEqual(['cloud-bed'])
    // 옛 90° 돌림은 버리고 좌우 뒤집기만 남긴다 — 가방으로 간 칸의 모양도 버린다
    expect(H.cellPose(home, 'room', 0)).toEqual(H.PLAIN_POSE)
    expect(H.cellPose(home, 'room', 1)).toEqual({ flip: true })
    expect(H.cellPose(home, 'room', 5)).toEqual(H.PLAIN_POSE)
    // 이전은 한 번 더 해도 같다
    expect(cleanHome(JSON.parse(JSON.stringify(home)))).toEqual(home)
  })
})

describe('동료의 집 — 집 꾸미기 아이템도 가구 옆에 놓는다', () => {
  it('가진 집 꾸미기만 가방에 들고 칸에 놓는다(정원·착용 아이템은 못 놓는다)', () => {
    const extra = ['star-lamp', 'treasure'] as const
    expect(bag(EMPTY_HOME, [...extra])).toEqual(['star-lamp', 'treasure'])
    let home = place(EMPTY_HOME, 'room', 0, 'star-lamp', [...extra])
    expect(roomCells(home, 'room')[0]).toBe('star-lamp')
    expect(bag(home, [...extra])).toEqual(['treasure'])
    expect(coziness(home)).toBe(1)
    expect(place(home, 'room', 1, 'moon-lantern', [...extra])).toBe(home)
    expect(place(home, 'room', 5, 'holiday-tree', ['holiday-tree'])).toBe(home)
    expect(place(home, 'room', 5, 'crown', ['crown'])).toBe(home)
    home = pickUp(home, 'room', 0)
    expect(bag(home, [...extra])).toEqual(['star-lamp', 'treasure'])
  })
  it('저장값의 집 꾸미기는 남기고, 정원·착용·중복은 뺀다', () => {
    const home = cleanHome({ owned: [], placed: { room: ['moon-bell', 'holiday-tree', 'crown', 'moon-bell'] } })
    expect(roomCells(home, 'room').slice(0, 4)).toEqual(['moon-bell', null, null, null])
  })
})

describe('동료의 집 — 색 바꾼 가구·영어 이름', () => {
  it('모든 가구에 영어 이름·면이 있고, 원화 파일이 실제로 있다(색 바꾼 가구는 원래 원화)', () => {
    for (const item of H.FURNITURE) {
      expect(item.en, item.id).toMatch(/^[a-z][a-z ]*$/)
      expect(['wall', 'floor'], item.id).toContain(item.surface)
      expect(existsSync(join(process.cwd(), 'public', H.homeItemArt(item.id))), item.id).toBe(true)
      if (item.base) {
        const base = H.FURNITURE.find(other => other.id === item.base)
        expect(base?.base, item.id).toBeUndefined()
        expect(base?.surface, item.id).toBe(item.surface)
        expect(item.hue, item.id).toBeGreaterThan(0)
      }
    }
    for (const id of H.HOME_DECOR_IDS) expect(existsSync(join(process.cwd(), 'public', H.homeItemArt(id))), id).toBe(true)
    expect(new Set(H.FURNITURE.map(item => item.id)).size).toBe(H.FURNITURE.length)
    expect(H.FURNITURE.length).toBeGreaterThanOrEqual(24)
  })

  it('색 바꾼 가구: 원화는 원래 것, 색만 돌린다', () => {
    expect(H.homeItemArt('cloud-bed-pink')).toBe('/kids/home-cloud-bed.webp')
    expect(H.homeItemHue('cloud-bed-pink')).toBe(300)
    expect(H.homeItemHue('cloud-bed')).toBe(0)
    expect(H.homeItemArt('star-lamp')).toBe('/kids/decor-star-lamp.webp')
    expect(H.baseItem('heart-chair-blue')).toBe('heart-chair')
    expect(H.baseItem('star-lamp')).toBe('star-lamp')
  })

  it('영어 이름 — 가구는 낱말, 색 바꾼 가구는 색 낱말까지, 모르는 꾸미기는 빈 글자', () => {
    expect(H.homeItemEnglish('cloud-bed')).toBe('bed')
    expect(H.homeItemEnglish('study-desk')).toBe('desk')
    expect(H.homeItemEnglish('moon-window-pink')).toBe('pink window')
    expect(H.homeItemEnglish('note-mobile')).toBe('mobile')
    expect(H.homeItemEnglish('crown')).toBe('')
  })

  it('색 바꾼 가구도 세트·동료 놀이·한마디에 원래 가구로 친다', () => {
    let home = owned(['study-desk-blue', 'bookshelf-green', 'star-lamp-tall'])
    home = place(place(place(home, 'room', 4, 'study-desk-blue'), 'room', 5, 'bookshelf-green'), 'room', 6, 'star-lamp-tall')
    expect(H.setProgress(home).find(item => item.set.id === 'study')).toMatchObject({ have: 3, done: true, room: 'room' })
    const bed = place(owned(['cloud-bed-pink']), 'room', 8, 'cloud-bed-pink')
    expect(H.companionSpots(bed, 'room').map(s => s.action)).toEqual(['sleep'])
    expect(H.visitComment(bed, 'room')).toBe('구름 침대 포근해 보여!')
  })
})

describe('동료의 집 — 돌리기(좌우)·세트·방문', () => {
  it('돌리기는 좌우 뒤집기만 — 칸에 저장되고 cleanHome 을 거쳐도 남는다', () => {
    let home = H.place(owned(['cloud-bed']), 'room', 6, 'cloud-bed')
    home = H.flipItem(home, 'room', 6)
    expect(H.cellPose(home, 'room', 6)).toEqual({ flip: true })
    expect(H.poseTransform(H.cellPose(home, 'room', 6))).toBe('scaleX(-1)')
    expect(H.poseTransform(H.PLAIN_POSE)).toBe('none')
    const restored = H.cleanHome(JSON.parse(JSON.stringify(home)))
    expect(H.cellPose(restored, 'room', 6)).toEqual({ flip: true })
    // 두 번 돌리면 원래대로, 빈칸은 바뀌지 않는다
    expect(H.cellPose(H.flipItem(home, 'room', 6), 'room', 6)).toEqual(H.PLAIN_POSE)
    expect(H.flipItem(home, 'room', 4)).toBe(home)
    // 치우거나 다른 것을 놓으면 모양은 기본으로
    expect(H.cellPose(H.pickUp(home, 'room', 6), 'room', 6)).toEqual(H.PLAIN_POSE)
    expect('turnItem' in H).toBe(false)
  })

  it('옛 저장값(모양 없음)·잘못된 모양은 기본으로 읽는다', () => {
    const old = H.cleanHome({ owned: ['cloud-bed'], placed: { room: [null, null, null, null, 'cloud-bed'] } })
    expect(H.cellPose(old, 'room', 4)).toEqual(H.PLAIN_POSE)
    expect(old.pose).toBeUndefined()
    const bad = H.cleanHome({ owned: ['cloud-bed'], placed: { room: [null, null, null, null, 'cloud-bed'] }, pose: { room: [null, null, null, null, { flip: 'x', turn: 7 }, { flip: true, turn: 1 }] }, visitDay: 'a' })
    expect(H.cellPose(bad, 'room', 4)).toEqual(H.PLAIN_POSE)
    expect(H.cellPose(bad, 'room', 5)).toEqual(H.PLAIN_POSE) // 빈칸의 모양은 버린다
    expect(bad.visitDay).toBeUndefined()
  })

  it('세트를 한 방에 다 놓으면 완성 + 아늑함 보너스', () => {
    let home = owned(['study-desk', 'bookshelf', 'star-lamp-tall'])
    home = H.place(H.place(home, 'room', 4, 'study-desk'), 'room', 5, 'bookshelf')
    home = H.place(home, 'attic', 4, 'star-lamp-tall')
    const study = () => H.setProgress(home).find(item => item.set.id === 'study')!
    expect(study()).toMatchObject({ have: 2, done: false })
    expect(H.cozinessTotal(home)).toBe(H.coziness(home))
    home = H.place(home, 'room', 6, 'star-lamp-tall')
    expect(study()).toMatchObject({ have: 3, done: true, room: 'room' })
    expect(H.cozinessTotal(home)).toBe(H.coziness(home) + 3)
  })

  it('세트 가구는 모두 실제 가구·집 꾸미기다', () => {
    for (const set of H.FURNITURE_SETS) for (const id of set.items) expect(H.isFurniture(id) || H.isHomeDecor(id), `${set.id} ${id}`).toBe(true)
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
    const two = H.place(H.place(owned(['bookshelf', 'cloud-bed']), 'room', 8, 'cloud-bed'), 'room', 9, 'bookshelf')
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
    let home = owned(['study-desk', 'bookshelf', 'star-lamp-tall'])
    expect(H.roomTheme(home, 'room')).toBeNull()
    home = H.place(H.place(H.place(home, 'room', 4, 'study-desk'), 'room', 5, 'bookshelf'), 'room', 6, 'star-lamp-tall')
    expect(H.roomTheme(home, 'room')).toBe('study')
    expect(H.roomTheme(home, 'attic')).toBeNull()
  })
  it('침대·의자·피아노가 놓인 바닥 칸을 동료 놀이 자리로 준다(뒤 줄·앞 줄 깊이 포함)', () => {
    let home = owned(['cloud-bed', 'mini-piano', 'sun-rug'])
    home = H.place(H.place(H.place(home, 'room', 9, 'cloud-bed'), 'room', 6, 'mini-piano'), 'room', 8, 'sun-rug')
    expect(H.companionSpots(home, 'room').map(s => [s.cell, s.col, s.row, s.depth, s.action])).toEqual([[6, 2, 1, 'back', 'listen'], [9, 1, 2, 'front', 'sleep']])
    expect(H.companionSpots(home, 'attic')).toEqual([])
  })
})
