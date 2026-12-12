// apps/web/src/lib/play-content/__tests__/home-use-album.test.ts
// 동료의 집 — 가구 쓰기(H7: 등 켜기/끄기·창문 낮/밤·수족관, 방마다 저장·동기화), 집 사진(H9: 배치 데이터 스냅샷 정리·최근 6장),
// 손님이 들어와 설 자리(H10: freeFloorCells 재사용 — 가구를 가리지 않는 빈 바닥 칸, 동료 칸은 비켜 선다)
import { describe, expect, it } from 'vitest'
import {
  buyFurniture, cleanAlbum, cleanHome, EMPTY_HOME, freeFloorCells, furnitureOn, furnitureUse, guestSpot, HOME_ALBUM_MAX, homeAlbum, paintItem, place,
  roomCells, roomLight, roomUnder, snapshotHome, snapshotOf, takeSnapshot, toggleFurniture, furnitureLine, type FurnitureId, type HomeState,
} from '../home'
import { mergeHubState } from '../hub-sync'

const owned = (ids: FurnitureId[]) => ids.reduce(buyFurniture, EMPTY_HOME)
const roundTrip = (home: HomeState) => cleanHome(JSON.parse(JSON.stringify(home)))

describe('가구 쓰기 — toggleFurniture', () => {
  const base = () => place(place(place(owned(['star-lamp-tall', 'moon-window', 'aquarium', 'cloud-bed', 'mini-piano']), 'room', 5, 'star-lamp-tall'), 'room', 1, 'moon-window'), 'room', 7, 'aquarium')

  it('등·창문·수족관은 누를 때마다 켜고 끄며, 방 불빛(켠 등·밤하늘)이 바뀐다', () => {
    let home = base()
    expect(roomLight(home, 'room')).toEqual({ lamps: 0, night: false, fish: false })
    home = toggleFurniture(home, 'room', 5)
    expect(furnitureOn(home, 'room', 'star-lamp-tall')).toBe(true)
    expect(roomLight(home, 'room')).toEqual({ lamps: 1, night: false, fish: false })
    home = toggleFurniture(toggleFurniture(home, 'room', 1), 'room', 7)
    expect(roomLight(home, 'room')).toEqual({ lamps: 1, night: true, fish: true })
    home = toggleFurniture(home, 'room', 5)
    expect(roomLight(home, 'room').lamps).toBe(0)
    // 끈 것도 false 로 적어 둔다(두 기기 합치기에서 칸마다 맞추려고)
    expect(home.switches).toEqual({ room: { 'star-lamp-tall': false, 'moon-window': true, aquarium: true } })
  })

  it('켜 두지 않는 가구·빈칸은 그대로, 피아노·지구본은 쓰기만 있다. 쓸 때 영어 한마디', () => {
    const home = place(base(), 'room', 10, 'cloud-bed')
    expect(toggleFurniture(home, 'room', 10)).toBe(home)
    expect(toggleFurniture(home, 'room', 12)).toBe(home)
    expect([furnitureUse('mini-piano'), furnitureUse('word-globe'), furnitureUse('cloud-bed'), furnitureUse('star-lamp-tall-blue')]).toEqual(['keys', 'spin', null, 'light'])
    expect([furnitureLine('light', true), furnitureLine('light', false), furnitureLine('sky', true), furnitureLine('sky', false)]).toEqual(['Lights on!', 'Lights off!', 'Good night, moon!', 'Good morning, sun!'])
  })

  it('상태는 방마다 따로 남는다 — 다른 방으로 옮긴 등은 그 방의 상태를 따른다', () => {
    const lit = toggleFurniture(base(), 'room', 5)
    const moved = place(lit, 'attic', 6, 'star-lamp-tall')
    expect(furnitureOn(moved, 'attic', 'star-lamp-tall')).toBe(false)
    expect(roomLight(moved, 'room').lamps).toBe(0)
    const back = place(moved, 'room', 5, 'star-lamp-tall')
    expect(furnitureOn(back, 'room', 'star-lamp-tall')).toBe(true)
  })

  it('저장 정리: 아는 방·켜 두는 가구·참/거짓만 남기고, 되풀이해도 같다', () => {
    const home = toggleFurniture(base(), 'room', 5)
    expect(roundTrip(home)).toEqual(home)
    const dirty = cleanHome({ layout: 2, owned: [], placed: {}, switches: { room: { 'star-lamp-tall': true, 'cloud-bed': true, aquarium: 'yes', nope: true }, garage: { 'moon-window': true }, attic: 'x' } })
    expect(dirty.switches).toEqual({ room: { 'star-lamp-tall': true } })
    expect(cleanHome({ layout: 2, owned: [], placed: {} }).switches).toBeUndefined()
  })

  it('두 기기에서 따로 켜고 끈 등은 칸마다 합쳐진다(hub-sync 객체 칸 합치기로 충분)', () => {
    const start = base()
    const key = 'everyen-play-home:*'
    const baseRaw = JSON.stringify(start)
    const server = JSON.stringify(toggleFurniture(start, 'room', 5))
    const local = JSON.stringify(toggleFurniture(start, 'room', 1))
    const merged = cleanHome(JSON.parse(mergeHubState({ [key]: server }, { [key]: local }, { [key]: baseRaw })[key]))
    expect(roomLight(merged, 'room')).toEqual({ lamps: 1, night: true, fish: false })
    // 한 기기에서 켰다가 끈 것(false)과 다른 기기에서 손대지 않은 것을 합치면 끈 상태가 남는다
    const lit = toggleFurniture(start, 'room', 5)
    const offAgain = JSON.stringify(toggleFurniture(toggleFurniture(lit, 'room', 5), 'room', 7))
    const untouched = JSON.stringify(toggleFurniture(lit, 'room', 1))
    const again = cleanHome(JSON.parse(mergeHubState({ [key]: untouched }, { [key]: offAgain }, { [key]: JSON.stringify(lit) })[key]))
    expect(roomLight(again, 'room')).toEqual({ lamps: 0, night: true, fish: true })
  })
})

describe('집 사진 — takeSnapshot · cleanAlbum', () => {
  const room = () => {
    let home = owned(['cloud-bed', 'sun-rug', 'star-lamp-tall', 'moon-window'])
    home = place(place(place(place(home, 'room', 10, 'cloud-bed'), 'room', 10, 'sun-rug'), 'room', 11, 'star-lamp-tall'), 'room', 2, 'moon-window')
    return toggleFurniture(paintItem(home, 'cloud-bed', 'blue'), 'room', 11)
  }

  it('지금 방 배치(두 층·칠한 색·켠 등)를 데이터로 남기고, 작은 방으로 다시 그릴 수 있다(이미지 아님)', () => {
    const home = takeSnapshot(room(), 'room', 40, 12)
    const [shot] = homeAlbum(home)
    expect(shot).toMatchObject({ day: 40, played: 12, room: 'room', on: ['star-lamp-tall'] })
    expect(shot.id).toMatch(/^40:room:[0-9a-z]+$/)
    expect(shot.items).toEqual([[2, 'moon-window', '', 0], [10, 'cloud-bed', 'blue', 0], [11, 'star-lamp-tall', '', 0], [10, 'sun-rug', '', 2]])
    expect(JSON.stringify(shot)).not.toMatch(/data:|\.png|\.webp|base64/)
    const again = snapshotHome(shot)
    expect(roomCells(again, 'room')).toEqual(roomCells(home, 'room'))
    expect(roomUnder(again, 'room')).toEqual(roomUnder(home, 'room'))
    expect(roomLight(again, 'room').lamps).toBe(1)
    expect(again.paint).toEqual({ 'cloud-bed': 'blue' })
  })

  it('빈 방은 찍지 않고, 같은 날 같은 모습은 한 장 — 바꾸면 새 사진', () => {
    expect(snapshotOf(EMPTY_HOME, 'room', 1)).toBeNull()
    expect(takeSnapshot(EMPTY_HOME, 'room', 1)).toBe(EMPTY_HOME)
    const once = takeSnapshot(room(), 'room', 40)
    expect(takeSnapshot(once, 'room', 40)).toBe(once)
    const changed = takeSnapshot(toggleFurniture(once, 'room', 11), 'room', 40)
    expect(homeAlbum(changed)).toHaveLength(2)
  })

  it('최근 6장만 남고(오래된 것부터 빠진다), 앨범은 최근 것부터 보인다', () => {
    let home = room()
    for (let day = 1; day <= 8; day++) home = takeSnapshot(home, 'room', day)
    expect(home.album).toHaveLength(HOME_ALBUM_MAX)
    expect(homeAlbum(home).map(shot => shot.day)).toEqual([8, 7, 6, 5, 4, 3])
    expect(roundTrip(home).album).toEqual(home.album)
  })

  it('저장 정리: 모양이 어긋난 사진·칸은 버리고, 같은 표지는 한 장, 찍은 날 순서', () => {
    const good = snapshotOf(room(), 'room', 5)!
    const older = snapshotOf(room(), 'room', 3)!
    const cleaned = cleanAlbum([
      good, good, older, 'x', null,
      { ...good, id: 'bad id' },
      { ...good, id: '9:room:abc', day: 9, items: [[99, 'cloud-bed', '', 0], [4, 'moon-window', '', 0], [5, 'nope', '', 0], [10, 'sun-rug', '', 0]] },
      { ...good, id: '7:room:abc', day: 7, items: [[4, 'cloud-bed', 'teal', 1], [4, 'bookshelf', '', 0], [6, 'cloud-bed', '', 0]], wall: 'wood', on: ['cloud-bed', 'aquarium'] },
    ])
    expect(cleaned.map(shot => shot.day)).toEqual([3, 5, 7])
    const seventh = cleaned[2]
    expect(seventh.items).toEqual([[4, 'cloud-bed', '', 1]])
    expect(seventh.wall).toBeUndefined()
    expect(seventh.on).toEqual(['aquarium'])
    expect(cleanAlbum('x')).toEqual([])
  })

  it('두 기기에서 따로 찍은 사진은 hub-sync 합치기 뒤 모두 남고, 겹친 사진은 한 장으로 센다', () => {
    const key = 'everyen-play-home:*'
    const start = takeSnapshot(room(), 'room', 1)
    const server = JSON.stringify(takeSnapshot(start, 'room', 2))
    const local = JSON.stringify(takeSnapshot(toggleFurniture(start, 'room', 11), 'room', 3))
    const merged = cleanHome(JSON.parse(mergeHubState({ [key]: server }, { [key]: local }, { [key]: JSON.stringify(start) })[key]))
    expect(homeAlbum(merged).map(shot => shot.day)).toEqual([3, 2, 1])
    expect(cleanAlbum([...merged.album!, ...merged.album!])).toEqual(merged.album)
  })
})

describe('손님이 들어와 설 자리 — guestSpot', () => {
  const home = place(place(owned(['cloud-bed', 'bookshelf']), 'room', 12, 'cloud-bed'), 'room', 13, 'bookshelf')

  it('들어준 가구 옆 빈 바닥 칸(가구 칸이 아님), 그 가구 쪽을 본다', () => {
    const spot = guestSpot(home, 'room', [12])!
    expect(freeFloorCells(home, 'room')).toContain(spot.cell)
    expect(spot.cell).toBe(11)
    expect(spot.face).toBe('right')
    expect(guestSpot(home, 'room', [13])).toMatchObject({ cell: 14, face: 'left' })
  })

  it('동료가 선 칸은 비켜 서고, 설 칸이 없으면 null', () => {
    expect(guestSpot(home, 'room', [12], 11)!.cell).not.toBe(11)
    expect(guestSpot(home, 'room', [])).toBeNull()
    const ids: FurnitureId[] = ['cloud-bed', 'bookshelf', 'heart-chair', 'study-desk', 'monstera', 'star-lamp-tall', 'toy-chest', 'aquarium', 'mini-piano', 'word-globe']
    let full = owned(ids)
    ids.forEach((id, index) => { full = place(full, 'room', 4 + index, id) })
    const free = freeFloorCells(full, 'room')
    expect(free).toEqual([14, 15])
    expect(guestSpot(full, 'room', [13], 14)!.cell).toBe(15)
    expect(guestSpot(full, 'room', [13], 15)!.cell).toBe(14)
  })
})
