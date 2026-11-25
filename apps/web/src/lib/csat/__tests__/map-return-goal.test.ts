// apps/web/src/lib/csat/__tests__/map-return-goal.test.ts
import { describe, expect, it } from 'vitest'
import { itemMapReturnHref, mapReturnQuery, parseMapReturn, returnQueryOf, withMapReturn } from '../map-return'

const book = '11111111-1111-4111-8111-111111111111'
const ctx = { mapOrigin: 'goal' as const, goalCell: 'R2-D2' as const, goalBook: book }
describe('v5 오답 문항에서 같은 약점·교재로 복귀', () => {
  it('dx는 보존하고 확인 모드 없이 기존 from=map 문맥을 확장한다', () => {
    const url = new URL(withMapReturn('/csat/item/2026-38?dx=student-session', ctx), 'https://vocaflow.invalid')
    expect(url.searchParams.get('dx')).toBe('student-session')
    expect(url.searchParams.get('check')).toBeNull()
    expect(url.searchParams.get('from')).toBe('map')
    const parsed = parseMapReturn(returnQueryOf(Object.fromEntries(url.searchParams)))
    expect(itemMapReturnHref(parsed, '2026-38')).toBe(`/csat/goal?map_origin=goal&goal_cell=R2-D2&goal_book=${book}`)
  })
  it('비교·다음 문항 carry와 재직렬화에서도 표시 문맥을 보존한다', () => {
    const tail = mapReturnQuery(ctx)
    const roundtrip = parseMapReturn(returnQueryOf(Object.fromEntries(new URLSearchParams(tail.slice(1)))))
    expect(mapReturnQuery(roundtrip)).toBe(tail)
    expect(itemMapReturnHref(roundtrip, 'M2609-38')).toContain('goal_cell=R2-D2')
  })
  it('기존 지도 및 check 문맥의 복귀 주소는 그대로다', () => {
    expect(itemMapReturnHref({mapTask:'r.central_meaning',ws:'ws.central-meaning'}, '2026-38')).toBe('/csat?from=item&item=2026-38&map_task=r.central_meaning&ws=ws.central-meaning')
    expect(withMapReturn('/csat/item/2026-38?check=1#principle',ctx)).toContain('?check=1&from=map&')
  })
  it('자유 주소·미등록 칸·다른 형식 교재를 복귀 주소나 조회 키로 쓰지 않는다', () => {
    for (const origin of ['https://evil.example','//evil.example','/admin','goal&check=1']) {
      const parsed = parseMapReturn({map_origin:origin,goal_cell:'R2-D2',goal_book:book})
      expect(parsed.mapOrigin).toBeNull();expect(parsed.goalCell).toBeNull();expect(parsed.goalBook).toBeNull()
      expect(itemMapReturnHref(parsed,'2026-38')).toBe('/csat?from=item&item=2026-38')
    }
    for (const cell of ['R9-D2','R2-D0','R2-D5','R2-D2&check=1','../admin']) {
      const parsed = parseMapReturn({map_origin:'goal',goal_cell:cell,goal_book:book})
      expect(parsed.goalCell).toBeNull();expect(parsed.goalBook).toBeNull()
      expect(itemMapReturnHref(parsed,'2026-38')).toBe('/csat/goal?map_origin=goal')
    }
    expect(parseMapReturn({map_origin:'goal',goal_cell:'R2-D2',goal_book:'../admin'}).goalBook).toBeNull()
  })
  it('배열은 기존 파서처럼 첫 값만 받고 v5를 지정하지 않은 오래된 주소는 해석하지 않는다', () => {
    expect(parseMapReturn(returnQueryOf({map_origin:['goal','other'],goal_cell:['R2-D2','R1-D1'],goal_book:[book,'other']}))).toMatchObject(ctx)
    expect(parseMapReturn({goal_cell:'R2-D2',goal_book:book})).toMatchObject({mapOrigin:null,goalCell:null,goalBook:null})
  })
  it('새 링크를 만들 때 기존 URL의 유효하지 않은 v5 표시 키도 제거한다', () => {
    expect(withMapReturn('/csat/item/2026-38?goal_cell=R9-D9&goal_book=evil&map_origin=goal',{})).toBe('/csat/item/2026-38?from=map')
  })
})
