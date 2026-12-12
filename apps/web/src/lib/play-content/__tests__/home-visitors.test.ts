// apps/web/src/lib/play-content/__tests__/home-visitors.test.ts
// 영어 손님 주문 — 사흘 묶음 결정성, 가진 가구 낱말, 기억한 낱말 단계(1개 → 2개 → 색), 들어주기 판정, 스티커 기록(겹침 견딤), 다음 손님으로 이어지기
import { describe, expect, it } from 'vitest'
import * as H from '../home'

const owned = (ids: H.FurnitureId[]) => ids.reduce(H.buyFurniture, H.EMPTY_HOME)
const ALL = H.FURNITURE.map(item => item.id)

describe('영어 손님 주문', () => {
  it('묶음은 사흘, 단계는 기억한 낱말 수(40·150)로 오른다', () => {
    expect([0, 1, 2, 3, 5, 6, -1].map(H.visitorRound)).toEqual([0, 0, 0, 1, 1, 2, -1])
    expect([0, 39, 40, 149, 150, Number.NaN].map(H.visitorLevel)).toEqual([1, 1, 2, 2, 3, 1])
  })

  it('가구가 없으면 손님이 오지 않고, 같은 묶음·방·기록이면 늘 같은 주문이다', () => {
    expect(H.visitorRequest(0, 'room', H.EMPTY_HOME, 0)).toBeNull()
    const home = owned(ALL)
    const a = H.visitorRequest(0, 'room', home, 0)
    expect(a).not.toBeNull()
    expect(H.visitorRequest(2, 'room', home, 0)).toEqual(a)
    expect(H.visitorRequest(1, 'room', home, 0)?.line).toBe(a!.line)
    // 방마다 손님이 다르게 정해진다(같은 묶음)
    const guests = (['room', 'attic', 'greenhouse', 'seaside'] as const).map(room => H.visitorRequest(0, room, home, 0)!.guest.id)
    expect(new Set(guests).size).toBeGreaterThan(1)
  })

  it('낱말은 아이가 가진 가구의 영어 이름에서만 고른다 — 단계마다 1개 → 2개 → 색 낱말 포함(자리 주문 묶음은 빼고)', () => {
    const home = owned(['cloud-bed', 'star-lamp-tall', 'bookshelf'])
    let checked = 0
    for (let day = 0; day < 120; day += 3) {
      if (H.visitorRequest(day, 'room', home, 0)!.kind === 'place') continue
      checked++
      const one = H.visitorRequest(day, 'room', home, 0)!
      expect(one.level).toBe(1)
      expect(one.wants).toHaveLength(1)
      expect(['cloud-bed', 'star-lamp-tall', 'bookshelf']).toContain(one.wants[0].id)
      expect(one.line).toContain(one.wants[0].en)
      expect(one.wants[0].color).toBeNull()
      const two = H.visitorRequest(day, 'room', home, 60)!
      expect(two.wants).toHaveLength(2)
      expect(new Set(two.wants.map(want => want.id)).size).toBe(2)
      for (const want of two.wants) expect(two.line).toContain(want.en)
      const three = H.visitorRequest(day, 'room', home, 200)!
      expect(three.wants).toHaveLength(2)
      const color = three.wants[0].color!
      expect(H.paletteFor(three.wants[0].id)).toContain(color)
      expect(three.wants[0].en).toBe(`${color} ${H.FURNITURE.find(item => item.id === three.wants[0].id)!.en}`)
      expect(three.line).toContain(three.wants[0].en)
      expect(three.ko).toContain(H.paintColor(color).ko)
    }
    expect(checked).toBeGreaterThanOrEqual(15)
    // 가구가 하나뿐이면 2단계에서도 낱말 하나
    expect(H.visitorRequest(0, 'room', owned(['cloud-bed']), 60)!.wants.map(want => want.id)).toEqual(['cloud-bed'])
    // 옛 색 가구만 가졌으면 원래 가구 낱말로 주문한다
    const legacy = H.cleanHome({ owned: ['heart-chair-blue'], placed: {} })
    expect(H.visitorRequest(0, 'room', legacy, 0)!.wants[0].id).toBe('heart-chair')
  })

  it('모음으로 시작하는 낱말은 an — 영어 문장이 자연스럽다', () => {
    const home = owned(['heart-chair'])
    const lines = Array.from({ length: 40 }, (_, round) => H.visitorRequest(round * 3, 'room', home, 200)!)
    const orange = lines.find(request => request.wants[0].color === 'orange')
    if (orange) expect(orange.line).toContain('an orange chair')
    for (const request of lines) expect(request.line).not.toMatch(/\ba [aeiou]/)
  })

  it('집 주인 동료는 손님으로 오지 않는다', () => {
    const home = owned(ALL)
    for (let day = 0; day < 90; day += 3) {
      const free = H.visitorRequest(day, 'room', home, 0)!
      expect(H.visitorRequest(day, 'room', home, 0, [], free.guest.id)!.guest.id).not.toBe(free.guest.id)
    }
  })

  it('주문한 가구가 그 방에 있으면 들어준 것 — 색 주문은 그 색으로 칠해야 한다', () => {
    let home = owned(['cloud-bed', 'star-lamp-tall'])
    const request = H.visitorRequest(0, 'room', home, 200)!
    expect(H.visitorStatus(home, request)).toEqual({ have: [false, false], done: false })
    const [first, second] = request.wants
    home = H.place(home, 'room', 10, first.id)
    home = H.place(home, 'room', 12, second.id)
    // 다른 방에 놓은 것은 치지 않는다
    expect(H.visitorStatus(H.place(home, 'attic', 5, first.id), request).have[0]).toBe(false)
    expect(H.visitorStatus(home, request)).toEqual({ have: [false, true], done: false })
    home = H.paintItem(home, first.id, first.color!)
    expect(H.visitorStatus(home, request)).toEqual({ have: [true, true], done: true })
  })

  it('스티커 기록: 같은 묶음·방은 한 장 — hub-sync 로 같은 줄이 겹쳐 와도, 깨진 줄이 섞여도 견딘다', () => {
    const home = owned(['cloud-bed'])
    const request = H.visitorRequest(0, 'room', home, 0)!
    let log = H.addVisitorSticker([], request)
    expect(log).toEqual([H.visitorToken(request)])
    expect(H.addVisitorSticker(log, request)).toEqual(log)
    expect(H.hasVisitorSticker(log, request)).toBe(true)
    const merged = [...log, ...log, 'garbage', 42, `0:room:${request.guest.id}:bookshelf:none`, '3:kitchen:lumi:cloud-bed:none', '3:room:lumi:sofa:none', '3:room:lumi:cloud-bed:gold']
    log = H.cleanVisitorLog(merged)
    expect(log).toEqual([H.visitorToken(request)])
    expect(H.visitorStickers(merged)).toHaveLength(1)
    expect(H.cleanVisitorLog('nope')).toEqual([])
  })

  it('이번 묶음에 스티커를 받아도 손님·주문은 그대로(지난 묶음 기록만 쓴다)', () => {
    const home = owned(ALL)
    const request = H.visitorRequest(4, 'attic', home, 60)!
    const log = H.addVisitorSticker([], request)
    expect(H.visitorRequest(4, 'attic', home, 60, log)).toEqual(request)
  })

  it('손님 기록이 다음 주문으로 이어진다 — 다시 온 손님은 인사가 바뀌고, 좋아하는 색을 주문하며, 지난 가구는 피한다', () => {
    const home = owned(ALL)
    const first = H.visitorRequest(0, 'room', home, 200)!
    // 기록한 색을 이 손님이 좋아하는 색으로 이어 간다(칠할 수 있는 색으로 직접 적어 둔다)
    const token = `0:room:${first.guest.id}:${first.wants.map(want => want.id).join('+')}:green`
    const log = [token]
    const later = Array.from({ length: 200 }, (_, index) => H.visitorRequest((index + 1) * 3, 'room', home, 200, log)!)
      .find(request => request.guest.id === first.guest.id && request.kind === 'items')!
    expect(later).toBeDefined()
    expect(later.returning).toBe(1)
    expect(later.favorite).toBe('green')
    expect(later.line.startsWith(`Hi again, it's ${first.guest.en}!`)).toBe(true)
    if (H.paletteFor(later.wants[0].id).includes('green')) {
      expect(later.wants[0].color).toBe('green')
      expect(later.line).toContain('I still love green.')
    }
    for (const want of later.wants) expect(first.wants.map(item => item.id)).not.toContain(want.id)
    // 처음 온 손님은 이름을 말한다
    expect(first.line.startsWith(`Hi, I'm ${first.guest.en}!`)).toBe(true)
    // 받은 스티커 수가 다음 묶음의 주문을 바꾼다(결정적)
    const next = H.visitorRequest(3, 'room', home, 200)!
    const nextWithLog = H.visitorRequest(3, 'room', home, 200, log)!
    expect(H.visitorRequest(3, 'room', home, 200, log)).toEqual(nextWithLog)
    expect(nextWithLog.guest.id === next.guest.id && nextWithLog.line === next.line).toBe(false)
  })

  it('앨범: 손님마다 받은 수와 좋아하는 색. 아늑함은 스티커 1장에 1(최대 12)', () => {
    const log = ['0:room:lumi:cloud-bed:none', '1:room:lumi:bookshelf+cloud-bed:blue', '1:attic:momo:sun-rug:none', '1:attic:momo:sun-rug:none']
    const album = H.visitorAlbum(log)
    expect(album.map(item => [item.guest.id, item.count, item.favorite])).toEqual([['lumi', 2, 'blue'], ['momo', 1, album[1].favorite]])
    const home = owned(['cloud-bed'])
    expect(H.cozinessTotal(home, 3)).toBe(H.cozinessTotal(home) + 3)
    expect(H.cozinessTotal(home, 99)).toBe(H.cozinessTotal(home) + H.VISITOR_COZY_MAX)
    expect(H.cozinessTotal(home, -4)).toBe(H.cozinessTotal(home))
  })
})

describe('영어 손님 자리 주문 — on · under · next to · in the corner', () => {
  const spot = (relation: H.SpotRelation, item: H.BaseFurnitureId, anchor: H.BaseFurnitureId | null = null) => ({ relation, item, anchor })
  const home = owned(['cloud-bed', 'star-lamp-tall', 'sun-rug', 'moon-window', 'heart-chair'])
  // 바닥 뒤 줄 4~9(열 0~5), 앞 줄 10~15(열 0~5)

  it('on: 같은 칸 아래층에 러그가 깔린 위에 놓아야 한다 — 옆 칸 러그·다른 방은 아니다', () => {
    const rule = spot('on', 'heart-chair', 'sun-rug')
    const rugAt12 = H.place(home, 'room', 12, 'sun-rug')
    expect(H.spotMatch(H.place(rugAt12, 'room', 12, 'heart-chair'), 'room', rule)).toEqual([12])
    expect(H.spotMatch(H.place(rugAt12, 'room', 13, 'heart-chair'), 'room', rule)).toBeNull()
    expect(H.spotMatch(H.place(rugAt12, 'room', 11, 'heart-chair'), 'room', rule)).toBeNull()
    const attic = H.place(H.place(home, 'attic', 12, 'sun-rug'), 'attic', 12, 'heart-chair')
    expect(H.spotMatch(attic, 'room', rule)).toBeNull()
    expect(H.spotMatch(attic, 'attic', rule)).toEqual([12])
  })

  it('under: 러그를 그 가구가 놓인 칸 아래에 깔아야 한다', () => {
    const rule = spot('under', 'sun-rug', 'cloud-bed')
    const bedAt5 = H.place(home, 'room', 5, 'cloud-bed')
    expect(H.spotMatch(H.place(bedAt5, 'room', 5, 'sun-rug'), 'room', rule)).toEqual([5])
    expect(H.spotMatch(H.place(bedAt5, 'room', 6, 'sun-rug'), 'room', rule)).toBeNull()
    // 앞 줄 같은 열(바로 앞)도 아래가 아니다
    expect(H.spotMatch(H.place(bedAt5, 'room', 11, 'sun-rug'), 'room', rule)).toBeNull()
    // 침대를 치우면 더는 아래가 아니다
    expect(H.spotMatch(H.pickUp(H.place(bedAt5, 'room', 5, 'sun-rug'), 'room', 5), 'room', rule)).toBeNull()
  })

  it('next to: 같은 바닥 줄의 바로 옆 칸(열 차이 1)만 — 두 칸 떨어짐·다른 줄·줄 끝 건너편은 아니다', () => {
    const rule = spot('next to', 'star-lamp-tall', 'cloud-bed')
    const bedAt12 = H.place(home, 'room', 12, 'cloud-bed')
    expect(H.spotMatch(H.place(bedAt12, 'room', 11, 'star-lamp-tall'), 'room', rule)).toEqual([11, 12])
    expect(H.spotMatch(H.place(bedAt12, 'room', 13, 'star-lamp-tall'), 'room', rule)).toEqual([13, 12])
    expect(H.spotMatch(H.place(bedAt12, 'room', 14, 'star-lamp-tall'), 'room', rule)).toBeNull()
    expect(H.spotMatch(H.place(bedAt12, 'room', 6, 'star-lamp-tall'), 'room', rule)).toBeNull()
    expect(H.spotMatch(H.place(bedAt12, 'room', 7, 'star-lamp-tall'), 'room', rule)).toBeNull()
    // 뒤 줄 끝(9)과 앞 줄 처음(10)은 번호만 이웃이다
    expect(H.spotMatch(H.place(H.place(home, 'room', 9, 'cloud-bed'), 'room', 10, 'star-lamp-tall'), 'room', rule)).toBeNull()
    // 침대가 방에 없으면 아니다
    expect(H.spotMatch(H.place(home, 'room', 11, 'star-lamp-tall'), 'room', rule)).toBeNull()
  })

  it('in the corner: 바닥 줄의 맨 끝 칸(첫 열·마지막 열)만', () => {
    const rule = spot('in', 'heart-chair')
    for (const cell of [4, 9, 10, 15]) expect(H.spotMatch(H.place(home, 'room', cell, 'heart-chair'), 'room', rule)).toEqual([cell])
    for (const cell of [5, 8, 11, 14]) expect(H.spotMatch(H.place(home, 'room', cell, 'heart-chair'), 'room', rule)).toBeNull()
    expect(H.spotMatch(home, 'room', rule)).toBeNull()
  })

  it('옛 색 가구도 원래 가구로 판정한다', () => {
    const legacy = H.cleanHome({ owned: ['heart-chair-blue', 'heart-chair', 'sun-rug'], placed: {} })
    const placed = H.place(H.place(legacy, 'room', 12, 'sun-rug'), 'room', 12, 'heart-chair-blue')
    expect(H.spotMatch(placed, 'room', spot('on', 'heart-chair', 'sun-rug'))).toEqual([12])
  })

  it('한 묶음 걸러 자리 주문 — 집에 있는 가구로만, 영어 문장에 자리 말, 판정은 visitorStatus 로', () => {
    const relations = new Set<H.SpotRelation>()
    let places = 0
    for (let day = 0; day < 240; day += 3) {
      const request = H.visitorRequest(day, 'room', home, 0)!
      if (request.kind !== 'place') { expect(request.spot).toBeNull(); continue }
      places++
      const where = request.spot!
      expect(where).not.toBeNull()
      relations.add(where.relation)
      expect(home.owned).toContain(where.item)
      if (where.anchor) expect(home.owned).toContain(where.anchor)
      expect(where.item).not.toBe(where.anchor)
      // 벽걸이(창문)는 자리 주문에 쓰지 않는다
      expect([where.item, where.anchor]).not.toContain('moon-window')
      expect(request.line).toContain(`the ${request.wants[0].en} ${where.en}`)
      expect(request.wants).toHaveLength(1)
      expect(H.visitorStatus(home, request)).toEqual({ have: [false], done: false })
      expect(H.visitorToken(request).endsWith(`:${[where.item, where.anchor].filter(Boolean).join('+')}:none`)).toBe(true)
    }
    expect(places).toBeGreaterThan(20)
    expect([...relations].sort()).toEqual(['in', 'next to', 'on', 'under'])
    // 같은 날·방·기록이면 같은 자리 주문(무작위 없음)
    const day = Array.from({ length: 40 }, (_, index) => index * 3).find(value => H.visitorRequest(value, 'room', home, 0)!.kind === 'place')!
    expect(H.visitorRequest(day, 'room', home, 0)).toEqual(H.visitorRequest(day, 'room', home, 0))
  })

  it('놓을 바닥 가구가 없으면(창문·러그뿐) 자리 주문 대신 낱말 주문, 의자 하나뿐이면 in the corner 만', () => {
    const wallOnly = owned(['moon-window', 'sun-rug'])
    for (let day = 0; day < 60; day += 3) expect(H.visitorRequest(day, 'room', wallOnly, 0)!.kind).toBe('items')
    const chairOnly = owned(['heart-chair'])
    const spots = Array.from({ length: 30 }, (_, index) => H.visitorRequest(index * 3, 'room', chairOnly, 0)!).filter(request => request.kind === 'place')
    expect(spots.length).toBeGreaterThan(0)
    for (const request of spots) {
      expect(request.spot).toMatchObject({ relation: 'in', item: 'heart-chair', anchor: null, en: 'in the corner' })
      expect(request.ko).toBe('하트 안락의자를 방 구석에 놓아 주세요')
    }
  })

  it('자리 주문 스티커는 놓을 가구+기준 가구로 남고, 겹쳐 와도 한 장', () => {
    const day = Array.from({ length: 40 }, (_, index) => index * 3).find(value => H.visitorRequest(value, 'room', home, 0)!.spot?.anchor)!
    const request = H.visitorRequest(day, 'room', home, 0)!
    const log = H.addVisitorSticker([], request)
    expect(H.visitorStickers(log)[0].items).toEqual([request.spot!.item, request.spot!.anchor])
    expect(H.cleanVisitorLog([...log, ...log])).toEqual(log)
  })
})
