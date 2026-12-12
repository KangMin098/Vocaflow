// apps/web/src/lib/play-content/__tests__/home.test.ts
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import * as H from '../home'
import { bag, buyFurniture, cleanHome, coziness, EMPTY_HOME, homeSpent, pickUp, place, ROOMS, roomCells, roomUnder } from '../home'
import type { PlayGrowth } from '../growth'

const g = (playDays = 0, known = 0): PlayGrowth => {
  const s = (total: number) => ({ total, today: 0, week: 0 })
  return { skills: { listen: s(0), speak: s(0), read: s(0), write: s(0) }, words: { known, met: known, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0, playDays }
}
const owned = (ids: H.FurnitureId[]) => ids.reduce(H.buyFurniture, H.EMPTY_HOME)
const roundTrip = (home: H.HomeState) => cleanHome(JSON.parse(JSON.stringify(home)))

describe('동료의 집 — 금화로 사서 칸에 놓기', () => {
  it('사면 가방에 들어가고, 같은 가구는 두 번 사지 않는다. 옛 색 가구는 더 팔지 않는다', () => {
    const home = buyFurniture(buyFurniture(EMPTY_HOME, 'cloud-bed'), 'cloud-bed')
    expect(home.owned).toEqual(['cloud-bed'])
    expect(bag(home)).toEqual(['cloud-bed'])
    expect(homeSpent(home)).toBe(40)
    expect(buyFurniture(EMPTY_HOME, 'heart-chair-blue')).toBe(EMPTY_HOME)
  })

  it('놓기·옮기기·치우기 — 러그는 같은 칸 가구 아래에 깔린다', () => {
    let home = buyFurniture(buyFurniture(EMPTY_HOME, 'cloud-bed'), 'sun-rug')
    home = place(home, 'room', 4, 'cloud-bed')
    expect(roomCells(home, 'room')[4]).toBe('cloud-bed')
    expect(bag(home)).toEqual(['sun-rug'])
    home = place(home, 'attic', 5, 'cloud-bed')
    expect(roomCells(home, 'room')[4]).toBeNull()
    expect(roomCells(home, 'attic')[5]).toBe('cloud-bed')
    home = place(home, 'attic', 5, 'sun-rug')
    expect(roomCells(home, 'attic')[5]).toBe('cloud-bed')
    expect(roomUnder(home, 'attic')[5]).toBe('sun-rug')
    expect(bag(home)).toEqual([])
    expect(coziness(home)).toBe(2)
    home = pickUp(home, 'attic', 5)
    expect(bag(home)).toEqual(['cloud-bed'])
    home = pickUp(home, 'attic', 5, 'under')
    expect(bag(home).sort()).toEqual(['cloud-bed', 'sun-rug'])
    expect(home.under).toBeUndefined()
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

  it('저장값 정리: 모르는 가구·가지지 않은 배치 제거(옛 배치판은 새 칸 번호로)', () => {
    const home = cleanHome({ owned: ['cloud-bed', 'nope', 'cloud-bed'], placed: { room: [null, null, null, null, 'cloud-bed', 'aquarium'] } })
    expect(home.owned).toEqual(['cloud-bed'])
    expect(roomCells(home, 'room').slice(4, 7)).toEqual([null, 'cloud-bed', null])
    expect(home.layout).toBe(H.HOME_LAYOUT)
    expect(cleanHome('x')).toEqual(EMPTY_HOME)
  })
})

describe('동료의 집 — 벽 4칸과 바닥 6칸 × 2줄', () => {
  it('0~3은 벽, 4~9는 바닥 뒤, 10~15는 바닥 앞', () => {
    expect(H.CELLS).toBe(16)
    expect(H.WALL_CELLS).toEqual([0, 1, 2, 3])
    expect(H.FLOOR_CELLS).toEqual([4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15])
    expect([0, 3, 4, 9, 10, 15].map(H.cellSurface)).toEqual(['wall', 'wall', 'floor', 'floor', 'floor', 'floor'])
    expect([0, 4, 9, 10, 15].map(H.cellDepth)).toEqual([null, 'back', 'back', 'front', 'front'])
    expect([0, 3, 4, 9, 10, 15].map(H.cellCol)).toEqual([0, 3, 0, 5, 0, 5])
  })

  it('옛 4×3 칸 번호는 벽 그대로, 바닥 4칸 줄은 6칸 줄 가운데로 옮긴다', () => {
    expect([0, 3, 4, 7, 8, 11].map(H.migrateCell)).toEqual([0, 3, 5, 8, 11, 14])
  })

  it('가구·집 꾸미기마다 놓이는 면이 있고, 맞지 않는 면에는 놓지 못한다', () => {
    const home = owned(['cloud-bed', 'moon-window'])
    expect(H.homeItemSurface('cloud-bed')).toBe('floor')
    expect(H.homeItemSurface('moon-window')).toBe('wall')
    expect(H.homeItemSurface('note-mobile')).toBe('wall')
    expect(H.homeItemSurface('rainbow-mat')).toBe('floor')
    expect(place(home, 'room', 0, 'cloud-bed')).toBe(home)
    expect(place(home, 'room', 4, 'moon-window')).toBe(home)
    expect(place(home, 'room', 16, 'cloud-bed')).toBe(home)
    expect(place(home, 'room', -1, 'moon-window')).toBe(home)
    const ok = place(place(home, 'room', 15, 'cloud-bed'), 'room', 2, 'moon-window')
    expect(roomCells(ok, 'room')[15]).toBe('cloud-bed')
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

  it('옛 저장값 이전: 칸 번호를 옮기고, 맞지 않는 면에 있던 것은 가방으로, 위층 러그는 아래층으로', () => {
    const saved = {
      owned: ['cloud-bed', 'moon-window', 'bookshelf', 'sun-rug'],
      placed: { room: ['cloud-bed', 'moon-window', null, null, 'moon-window', 'bookshelf', null, null, null, null, null, 'sun-rug'], attic: ['note-mobile', null, null, null, 'rainbow-mat'] },
      pose: { room: [{ flip: true, turn: 1 }, { flip: true, turn: 2 }, null, null, null, { flip: false, turn: 3 }] },
    }
    const home = cleanHome(saved)
    expect(home.owned).toEqual(['cloud-bed', 'moon-window', 'bookshelf', 'sun-rug'])
    const room = roomCells(home, 'room')
    expect(room.filter(Boolean)).toEqual(['moon-window', 'bookshelf'])
    expect([room[1], room[6]]).toEqual(['moon-window', 'bookshelf'])
    expect(roomUnder(home, 'room')[14]).toBe('sun-rug')
    expect(roomCells(home, 'attic')[0]).toBe('note-mobile')
    expect(roomUnder(home, 'attic')[5]).toBe('rainbow-mat')
    expect(bag(home)).toEqual(['cloud-bed'])
    // 옛 90° 돌림은 버리고 좌우 뒤집기만 남긴다 — 가방으로 간 칸의 모양도 버린다
    expect(H.cellPose(home, 'room', 0)).toEqual(H.PLAIN_POSE)
    expect(H.cellPose(home, 'room', 1)).toEqual({ flip: true })
    expect(H.cellPose(home, 'room', 6)).toEqual(H.PLAIN_POSE)
    // 이전은 한 번 더 해도 같다
    expect(roundTrip(home)).toEqual(home)
  })
})

describe('동료의 집 — 러그·매트 겹쳐 놓기(층 2개)', () => {
  it('러그는 가구가 있는 칸 아래에도 깔리고, 다른 러그를 깔면 먼저 것은 가방으로', () => {
    let home = owned(['cloud-bed', 'sun-rug', 'study-desk'])
    home = place(home, 'room', 11, 'cloud-bed')
    home = place(home, 'room', 11, 'sun-rug')
    expect([roomCells(home, 'room')[11], roomUnder(home, 'room')[11]]).toEqual(['cloud-bed', 'sun-rug'])
    // 위층에 다른 가구를 놓아도 러그는 그대로
    home = place(home, 'room', 11, 'study-desk')
    expect([roomCells(home, 'room')[11], roomUnder(home, 'room')[11]]).toEqual(['study-desk', 'sun-rug'])
    expect(bag(home)).toEqual(['cloud-bed'])
    // 매트(집 꾸미기)도 납작하다 — 같은 칸 러그를 밀어낸다
    expect(H.isFlat('rainbow-mat')).toBe(true)
    expect(H.isFlat('cloud-bed')).toBe(false)
    home = place(home, 'room', 11, 'rainbow-mat', ['rainbow-mat'])
    expect(roomUnder(home, 'room')[11]).toBe('rainbow-mat')
    expect(bag(home, ['rainbow-mat']).sort()).toEqual(['cloud-bed', 'sun-rug'])
    // 러그는 벽에 못 깐다, 러그를 다른 칸으로 옮기면 원래 칸에서 빠진다
    expect(place(home, 'room', 0, 'sun-rug')).toBe(home)
    home = place(home, 'attic', 4, 'rainbow-mat', ['rainbow-mat'])
    expect(roomUnder(home, 'room')[11]).toBeNull()
    expect(roomUnder(home, 'attic')[4]).toBe('rainbow-mat')
    // 러그만 있는 칸은 돌리기 대상이 아니다
    expect(H.flipItem(home, 'attic', 4)).toBe(home)
    expect(roundTrip(home)).toEqual(cleanHome(home))
  })

  it('저장값 정리: 아래층이 찬 칸의 위층 러그는 가방으로, 아래층의 납작하지 않은 것은 뺀다', () => {
    const home = cleanHome({ layout: 2, owned: ['sun-rug', 'cloud-bed'], placed: { room: [null, null, null, null, 'sun-rug'] }, under: { room: [null, null, null, null, 'rainbow-mat', 'cloud-bed'] } })
    expect(roomUnder(home, 'room')[4]).toBe('rainbow-mat')
    expect(roomUnder(home, 'room')[5]).toBeNull()
    expect(bag(home)).toEqual(['sun-rug', 'cloud-bed'])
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

describe('동료의 집 — 가구 목록·영어 이름', () => {
  it('상점 가구는 원화마다 하나 — 영어 이름·면이 있고 원화 파일이 실제로 있다', () => {
    for (const item of H.FURNITURE) {
      expect(item.en, item.id).toMatch(/^[a-z][a-z ]*$/)
      expect(['wall', 'floor'], item.id).toContain(item.surface)
      expect(existsSync(join(process.cwd(), 'public', H.homeItemArt(item.id))), item.id).toBe(true)
    }
    for (const id of H.HOME_DECOR_IDS) expect(existsSync(join(process.cwd(), 'public', H.homeItemArt(id))), id).toBe(true)
    expect(new Set(H.FURNITURE.map(item => item.id)).size).toBe(H.FURNITURE.length)
    expect(new Set(H.FURNITURE.map(item => H.homeItemArt(item.id))).size).toBe(H.FURNITURE.length)
    expect(H.FURNITURE.length).toBe(12)
  })

  it('옛 색 가구 목록: 원래 가구·색이 실제로 있고, 원화는 원래 것을 쓴다', () => {
    for (const item of H.LEGACY_FURNITURE) {
      expect(H.FURNITURE.some(base => base.id === item.base), item.id).toBe(true)
      expect(H.PAINT_COLORS.some(color => color.id === item.paint), item.id).toBe(true)
      expect(H.homeItemArt(item.id)).toBe(`/kids/home-${item.base}.webp`)
      expect(H.isFurniture(item.id)).toBe(true)
    }
    expect(H.baseItem('heart-chair-blue')).toBe('heart-chair')
    expect(H.baseItem('star-lamp')).toBe('star-lamp')
    expect(H.homeItemArt('star-lamp')).toBe('/kids/decor-star-lamp.webp')
  })

  it('영어 이름 — 가구는 낱말, 칠한 가구는 색 낱말까지, 모르는 꾸미기는 빈 글자', () => {
    expect(H.homeItemEnglish('cloud-bed')).toBe('bed')
    expect(H.homeItemEnglish('study-desk')).toBe('desk')
    expect(H.homeItemEnglish('moon-window-pink')).toBe('pink window')
    expect(H.homeItemEnglish('note-mobile')).toBe('mobile')
    expect(H.homeItemEnglish('crown')).toBe('')
  })
})

describe('동료의 집 — 색칠하기', () => {
  it('산 가구에 고를 수 있는 색을 칠한다 — 영어 이름에 색 낱말이 붙고, 원화를 색만큼 돌린다(무료)', () => {
    let home = place(owned(['heart-chair']), 'room', 6, 'heart-chair')
    const colors = H.paletteFor('heart-chair')
    expect(colors).toContain('blue')
    expect(colors).not.toContain('pink') // 원래 분홍이라 칠해도 같다
    const spent = homeSpent(home)
    home = H.paintItem(home, 'heart-chair', 'blue')
    expect(H.homeItemEnglish('heart-chair', home)).toBe('blue chair')
    expect(H.homeItemHue('heart-chair', home)).toBe(H.paintHue('heart-chair', 'blue'))
    expect(H.homeItemHue('heart-chair', home)).toBeGreaterThan(0)
    expect(homeSpent(home)).toBe(spent)
    expect(H.paintItem(home, 'heart-chair', 'blue')).toBe(home)
    expect(H.paintItem(home, 'heart-chair', 'pink')).toBe(home)
    expect(H.paintItem(home, 'cloud-bed', 'blue')).toBe(home) // 가지지 않은 가구
    expect(H.paintItem(home, 'note-mobile', 'blue')).toBe(home) // 꾸미기 아이템은 칠하지 않는다
    expect(roundTrip(home)).toEqual(home)
    home = H.paintItem(home, 'heart-chair', 'plain')
    expect(H.homeItemEnglish('heart-chair', home)).toBe('chair')
    expect(H.homeItemHue('heart-chair', home)).toBe(0)
    expect(home.paint).toBeUndefined()
  })

  it('모든 원화에 고를 색이 서너 가지 이상 있다', () => {
    for (const item of H.FURNITURE) expect(H.paletteFor(item.id).length, item.id).toBeGreaterThanOrEqual(3)
    expect(H.paletteFor('star-lamp')).toEqual([])
  })
})

describe('동료의 집 — 옛 색 가구 이전(잃는 가구 없음)', () => {
  it('원래 가구가 없으면 원래 가구 + 칠한 색으로 바꾸고, 배치·쓴 금화는 그대로', () => {
    const saved = { owned: ['heart-chair-blue', 'moon-window-green'], placed: { room: [null, 'moon-window-green', null, null, null, 'heart-chair-blue'] } }
    const before = 40 + 70
    const home = cleanHome(saved)
    expect(home.owned).toEqual(['heart-chair', 'moon-window'])
    expect(home.paint).toEqual({ 'heart-chair': 'blue', 'moon-window': 'green' })
    expect(roomCells(home, 'room')[1]).toBe('moon-window')
    expect(roomCells(home, 'room')[6]).toBe('heart-chair')
    expect(H.homeItemEnglish('heart-chair', home)).toBe('blue chair')
    expect(homeSpent(home)).toBe(before)
    expect(roundTrip(home)).toEqual(home)
    expect(homeSpent(roundTrip(home))).toBe(before)
  })

  it('원래 가구도 가졌으면 옛 색 가구를 그대로 남긴다(같은 원래 가구로 바뀐 것이 둘이 되지 않게)', () => {
    const both = cleanHome({ owned: ['heart-chair', 'heart-chair-blue', 'heart-chair-green'], placed: {} })
    expect(both.owned).toEqual(['heart-chair', 'heart-chair-blue', 'heart-chair-green'])
    expect(homeSpent(both)).toBe(35 + 40 + 40)
    expect(H.homeItemEnglish('heart-chair-green', both)).toBe('green chair')
    const two = cleanHome({ owned: ['heart-chair-blue', 'heart-chair-green'], placed: {} })
    expect(two.owned).toEqual(['heart-chair', 'heart-chair-green'])
    expect(homeSpent(two)).toBe(80)
    expect(bag(two)).toHaveLength(2)
    // 남은 옛 색 가구도 다시 칠하고 처음 색으로 되돌릴 수 있다
    const plain = H.paintItem(two, 'heart-chair-green', 'plain')
    expect(H.homeItemEnglish('heart-chair-green', plain)).toBe('chair')
    expect(roundTrip(plain)).toEqual(plain)
  })

  it('옛 색 가구도 세트·동료 놀이·한마디·미션에 원래 가구로 친다', () => {
    let home = cleanHome({ layout: 2, owned: ['study-desk-blue', 'bookshelf-green', 'star-lamp-tall'], placed: {} })
    home = place(place(place(home, 'room', 4, 'study-desk'), 'room', 5, 'bookshelf'), 'room', 6, 'star-lamp-tall')
    expect(H.setProgress(home).find(item => item.set.id === 'study')).toMatchObject({ have: 3, done: true, room: 'room' })
    const bed = place(cleanHome({ layout: 2, owned: ['cloud-bed', 'cloud-bed-pink'], placed: {} }), 'room', 10, 'cloud-bed-pink')
    expect(H.companionSpots(bed, 'room').map(s => s.action)).toEqual(['sleep'])
    expect(H.visitComment(bed, 'room')).toBe('구름 침대 포근해 보여!')
    expect(H.missionProgress(bed, 'room').items.find(item => item.id === 'cloud-bed')?.have).toBe(true)
  })
})

describe('동료의 집 — 벽지·바닥재', () => {
  it('금화로 사서 방마다 고른다 — 가진 것·맞는 종류만, null 은 기본으로', () => {
    expect(H.PAPERS.filter(paper => paper.kind === 'wall').length).toBeGreaterThanOrEqual(4)
    expect(H.PAPERS.filter(paper => paper.kind === 'floor').length).toBeGreaterThanOrEqual(4)
    for (const paper of H.PAPERS) expect(paper.en, paper.id).toMatch(/^[a-z][a-z ]*$/)
    expect(H.setRoomPaper(EMPTY_HOME, 'room', 'wall', 'blue-stripe')).toBe(EMPTY_HOME)
    let home = H.buyPaper(H.buyPaper(EMPTY_HOME, 'blue-stripe'), 'blue-stripe')
    expect(home.papers).toEqual(['blue-stripe'])
    expect(homeSpent(home)).toBe(30)
    expect(H.setRoomPaper(home, 'room', 'floor', 'blue-stripe')).toBe(home)
    home = H.setRoomPaper(home, 'room', 'wall', 'blue-stripe')
    home = H.setRoomPaper(H.buyPaper(home, 'wood'), 'attic', 'floor', 'wood')
    expect(H.roomStyle(home, 'room')).toEqual({ wall: 'blue-stripe' })
    expect(H.roomStyle(home, 'attic')).toEqual({ floor: 'wood' })
    expect(H.roomStyle(home, 'greenhouse')).toEqual({})
    expect(homeSpent(home)).toBe(60)
    expect([roundTrip(home).papers, roundTrip(home).style]).toEqual([home.papers, home.style])
    home = H.setRoomPaper(home, 'room', 'wall', null)
    expect(H.roomStyle(home, 'room')).toEqual({})
    expect(home.papers).toEqual(['blue-stripe', 'wood'])
  })

  it('저장값 정리: 사지 않은 벽지·종류가 틀린 고름은 버린다', () => {
    const home = cleanHome({ papers: ['wood', 'nope'], style: { room: { wall: 'wood', floor: 'wood' }, attic: { wall: 'pink-dot' } } })
    expect(home.papers).toEqual(['wood'])
    expect(home.style).toEqual({ room: { floor: 'wood' } })
  })
})

describe('동료의 집 — 방 미션', () => {
  it('방마다 주제 낱말 가구 셋, 방끼리 겹치지 않아 모두 완성할 수 있다', () => {
    const all = ROOMS.flatMap(room => H.ROOM_MISSIONS[room.id].items)
    expect(new Set(all).size).toBe(all.length)
    for (const id of all) expect(H.FURNITURE.some(item => item.id === id), id).toBe(true)
    expect(H.missionProgress(EMPTY_HOME, 'room').items.map(item => item.en)).toEqual(['bed', 'desk', 'lamp'])
  })

  it('셋을 다 놓으면 완성이 기록되고, 가구를 옮겨도 보상은 남는다', () => {
    let home = owned(['cloud-bed', 'study-desk', 'star-lamp-tall'])
    home = place(place(home, 'room', 10, 'cloud-bed'), 'room', 4, 'study-desk')
    expect(H.missionProgress(home, 'room')).toMatchObject({ done: false, earned: false })
    expect(H.recordMissions(home)).toBe(home)
    home = H.recordMissions(place(home, 'room', 5, 'star-lamp-tall'))
    expect(home.missions).toEqual(['room'])
    expect(H.missionProgress(home, 'room')).toMatchObject({ done: true, earned: true })
    home = pickUp(home, 'room', 5)
    expect(H.missionProgress(home, 'room')).toMatchObject({ done: false, earned: true })
    expect(roundTrip(home).missions).toEqual(['room'])
    expect(cleanHome({ missions: ['room', 'nope', 'room'] }).missions).toEqual(['room'])
  })

  it('아래층 러그도 미션에 센다', () => {
    let home = owned(['bookshelf', 'sun-rug', 'toy-chest'])
    home = place(place(place(home, 'attic', 4, 'bookshelf'), 'attic', 4, 'sun-rug'), 'attic', 5, 'toy-chest')
    expect(H.missionProgress(home, 'attic').done).toBe(true)
  })
})

describe('동료의 집 — 돌리기(좌우)·세트·방문', () => {
  it('돌리기는 좌우 뒤집기만 — 칸에 저장되고 cleanHome 을 거쳐도 남는다', () => {
    let home = H.place(owned(['cloud-bed']), 'room', 6, 'cloud-bed')
    home = H.flipItem(home, 'room', 6)
    expect(H.cellPose(home, 'room', 6)).toEqual({ flip: true })
    expect(H.poseTransform(H.cellPose(home, 'room', 6))).toBe('scaleX(-1)')
    expect(H.poseTransform(H.PLAIN_POSE)).toBe('none')
    const restored = roundTrip(home)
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
    expect(H.cellPose(old, 'room', 5)).toEqual(H.PLAIN_POSE)
    expect(old.pose).toBeUndefined()
    const bad = H.cleanHome({ owned: ['cloud-bed'], placed: { room: [null, null, null, null, 'cloud-bed'] }, pose: { room: [null, null, null, null, { flip: 'x', turn: 7 }, { flip: true, turn: 1 }] }, visitDay: 'a' })
    expect(H.cellPose(bad, 'room', 5)).toEqual(H.PLAIN_POSE)
    expect(H.cellPose(bad, 'room', 6)).toEqual(H.PLAIN_POSE) // 빈칸의 모양은 버린다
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
    expect(H.visitComment(two, 'room')).toBe(H.visitComment(roundTrip(two), 'room'))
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
  it('동료 놀이 자리는 그 가구 옆 빈 바닥 칸이다 — 가구 칸 위에 서지 않고, 러그만 깔린 칸 위는 괜찮다', () => {
    let home = owned(['cloud-bed', 'mini-piano', 'sun-rug'])
    home = H.place(H.place(H.place(home, 'room', 11, 'cloud-bed'), 'room', 6, 'mini-piano'), 'room', 10, 'sun-rug')
    // 피아노(뒤 2열) → 뒤 줄 옆 칸(앞 줄 가구에 가려지지 않는 쪽), 침대(앞 1열) → 러그만 깔린 앞 0열. 가구 쪽을 바라본다
    expect(H.companionSpots(home, 'room').map(s => [s.cell, s.col, s.row, s.depth, s.action, s.target, s.face]))
      .toEqual([[7, 3, 1, 'back', 'listen', 6, 'left'], [10, 0, 2, 'front', 'sleep', 11, 'right']])
    expect(H.companionSpots(home, 'attic')).toEqual([])
  })
})

describe('동료의 집 — 동료는 가구를 가리지 않는다', () => {
  const full = (cells: number[]) => {
    const ids: H.FurnitureId[] = ['cloud-bed', 'bookshelf', 'heart-chair', 'study-desk', 'monstera', 'star-lamp-tall', 'toy-chest', 'aquarium', 'mini-piano', 'word-globe']
    let home = owned([...ids, 'moon-window'])
    cells.forEach((cell, index) => { home = H.place(home, 'room', cell, ids[index]) })
    return H.place(home, 'room', 1, 'moon-window')
  }

  it('어떤 배치에서도 쉬는 자리·놀이 자리·보상 자리는 위층 가구가 없는 바닥 칸이다', () => {
    const layouts = [[10], [10, 11, 12], [4, 5, 6, 7, 8, 9], [10, 11, 12, 13, 14, 15], [4, 6, 8, 11, 13, 15], [4, 5, 6, 7, 8, 9, 10, 11, 12, 13]]
    for (const layout of layouts) {
      const home = full(layout)
      const cells = roomCells(home, 'room')
      const free = H.freeFloorCells(home, 'room')
      expect(free.every(cell => cells[cell] === null && cell >= H.WALL_COLS), layout.join()).toBe(true)
      for (let seed = 0; seed < 8; seed++) expect(cells[H.petRest(home, 'room', seed)!.cell], `rest ${layout.join()} ${seed}`).toBeNull()
      expect(cells[H.petCenter(home, 'room')!.cell]).toBeNull()
      for (const cell of [1, ...layout]) {
        const use = H.companionUse(home, 'room', cell)!
        expect(use, `${layout.join()} → ${cell}`).not.toBeNull()
        expect(cells[use.cell]).toBeNull()
        expect(use.target).toBe(cell)
      }
    }
  })

  it('앞 줄 쉬는 자리는 뒤 줄 가구를 가리지 않는 칸만 돈다(그런 칸이 있으면)', () => {
    const home = full([4, 5, 6])
    const rests = Array.from({ length: 12 }, (_, seed) => H.petRest(home, 'room', seed)!.cell)
    expect(rests).not.toContain(10)
    expect(rests).not.toContain(11)
    expect(rests).not.toContain(12)
    expect(new Set(rests).size).toBeGreaterThan(3) // 여러 빈 칸을 옮겨 다닌다
  })

  it('바닥이 꽉 차면 동료 자리가 없다(가구 위에 올라서지 않는다)', () => {
    const ids: H.FurnitureId[] = ['cloud-bed', 'bookshelf', 'heart-chair', 'study-desk', 'monstera', 'star-lamp-tall', 'toy-chest', 'aquarium', 'mini-piano', 'word-globe']
    let home = owned(ids)
    ids.forEach((id, index) => { home = H.place(home, 'room', 4 + index, id) })
    home = place(place(home, 'room', 14, 'ribbon-cushion', ['ribbon-cushion', 'book-tower']), 'room', 15, 'book-tower', ['ribbon-cushion', 'book-tower'])
    expect(H.freeFloorCells(home, 'room')).toEqual([])
    expect(H.petRest(home, 'room', 3)).toBeNull()
    expect(H.petCenter(home, 'room')).toBeNull()
    expect(H.companionUse(home, 'room', 4)).toBeNull()
  })

  it('가구·집 꾸미기마다 놀이와 쉬운 영어 한마디가 있다(옛 색 가구는 원래 가구로)', () => {
    for (const item of H.FURNITURE) {
      const play = H.furniturePlay(item.id)!
      expect(play, item.id).not.toBeNull()
      expect(play.line, item.id).toMatch(/^[A-Z][A-Za-z ,']*[!.]$/)
      expect(play.caption.length, item.id).toBeGreaterThan(0)
    }
    expect(H.furniturePlay('cloud-bed')).toMatchObject({ action: 'sleep', line: 'I love my bed!' })
    expect(H.furniturePlay('cloud-bed-pink')?.line).toBe('I love my bed!')
    expect(H.furniturePlay('ribbon-cushion')).toMatchObject({ action: 'sit', caption: '푹신푹신, 여기 앉을래' })
    expect(H.furniturePlay('crown')).toBeNull()
  })

  it('벽 가구를 누르면 가까운 뒤 줄 빈 칸으로 가서 구경한다', () => {
    const home = full([10])
    const use = H.companionUse(home, 'room', 1)!
    expect(use).toMatchObject({ depth: 'back', action: 'look', line: 'I can see the moon!' })
  })
})

describe('동료의 집 — 색 도감', () => {
  it('처음 색 + 고를 수 있는 색이 전부(12 가구), 가구를 가지면 처음 색을 모은다', () => {
    const empty = H.colorDex(EMPTY_HOME)
    expect(empty.have).toBe(0)
    expect(empty.total).toBe(H.FURNITURE.reduce((sum, item) => sum + 1 + H.paletteFor(item.id).length, 0))
    expect(empty.total).toBe(78)
    const home = owned(['heart-chair'])
    expect(H.colorDex(home).have).toBe(1)
    expect(H.colorDex(home).items.find(item => item.id === 'heart-chair')).toMatchObject({ owned: true, got: ['plain'] })
  })

  it('칠해 본 색이 쌓이고, 처음 색으로 되돌려도 남는다 — 저장값을 거쳐도 같고 금화는 그대로', () => {
    let home = place(owned(['heart-chair']), 'room', 6, 'heart-chair')
    const spent = homeSpent(home)
    home = H.paintItem(home, 'heart-chair', 'blue')
    home = H.paintItem(home, 'heart-chair', 'green')
    home = H.paintItem(home, 'heart-chair', 'plain')
    expect(home.dex).toEqual({ 'heart-chair': ['green', 'blue'] })
    expect(H.colorDex(home).have).toBe(3)
    expect(homeSpent(home)).toBe(spent)
    expect(roundTrip(home)).toEqual(home)
  })

  it('옛 색 가구로 가진 색도 친다. 저장값 정리: 고를 수 없는 색·가지지 않은 가구·모르는 값은 버린다', () => {
    const legacy = cleanHome({ owned: ['heart-chair-blue'], placed: {} })
    expect(H.colorDex(legacy).items.find(item => item.id === 'heart-chair')?.got).toEqual(['plain', 'blue'])
    const dirty = cleanHome({ layout: 2, owned: ['heart-chair'], placed: {}, dex: { 'heart-chair': ['pink', 'blue', 'blue', 'teal', 3], 'cloud-bed': ['blue'], nope: ['red'] } })
    expect(dirty.dex).toEqual({ 'heart-chair': ['blue'] })
    expect(cleanHome({ layout: 2, owned: [], placed: {}, dex: 'x' }).dex).toBeUndefined()
  })
})
