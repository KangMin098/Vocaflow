// apps/web/src/lib/play-content/__tests__/home-visitor-met.test.ts
// 집 손님 주문 — 아직 못 만난 동료는 손님으로 오지 않는다(해금 전 얼굴을 미리 보여 주지 않는다). 만난 후보가 없으면 손님 없음.
import { describe, expect, it } from 'vitest'
import * as H from '../home'

const home = H.FURNITURE.map(item => item.id).reduce(H.buyFurniture, H.EMPTY_HOME)
const ROOMS = H.ROOMS.map(room => room.id)

describe('집 손님은 만난 동료만', () => {
  it('met 밖 동료는 어느 날·방에서도 고르지 않는다', () => {
    const met = ['lumi', 'sera']
    const seen = new Set<string>()
    for (let day = 0; day < 90; day++) {
      for (const room of ROOMS) {
        const request = H.visitorRequest(day, room, home, 0, [], 'dragon', met)
        expect(request).not.toBeNull()
        seen.add(request!.guest.id)
      }
    }
    expect([...seen].sort()).toEqual(['lumi', 'sera'])
  })

  it('만난 동료가 없거나 집 주인뿐이면 손님이 오지 않는다', () => {
    expect(H.visitorRequest(0, 'room', home, 0, [], null, [])).toBeNull()
    expect(H.visitorRequest(0, 'room', home, 0, [], 'lumi', ['lumi'])).toBeNull()
    // 원화 손님이 아닌 드래곤만 만났어도 손님 없음
    expect(H.visitorRequest(0, 'room', home, 0, [], null, ['dragon'])).toBeNull()
  })

  it('met 을 넘기지 않은 옛 호출은 그대로(결정적)', () => {
    expect(H.visitorRequest(3, 'room', home, 0)).toEqual(H.visitorRequest(3, 'room', home, 0, [], null, null))
  })
})
