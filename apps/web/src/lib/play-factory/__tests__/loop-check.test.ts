// apps/web/src/lib/play-factory/__tests__/loop-check.test.ts
import { describe, expect, it } from 'vitest'
import { CHECK_METHODS, type PageNoteItem, type PageNotes } from '../guide-pack'
import {
  dragGroupTargets, judgeDragGroup, judgeOrderScenes, judgePick, judgeRechoose, judgeTablePlace, judgeTapCount, judgeTapFind,
  orderScenesBase, orderScenesStart, pageTurnLabels, sameValue, sideBySidePair, swapOrder, tablePlaceGroups, toggleIndex,
} from '../loop-check'

const it_ = (label: string, group?: string): PageNoteItem => ({ label, x: 10, y: 20, group })
const notes = (extra: Partial<PageNotes>): PageNotes => ({ page: 0, items: [], ...extra })

describe('확인 방법 8종', () => {
  it('guide-pack 의 8종과 같다', () => {
    expect([...CHECK_METHODS]).toEqual(['tap_count', 'tap_find', 'drag_group', 'page_turn', 'side_by_side', 'order_scenes', 'rechoose', 'table_place'])
  })
})

describe('sameValue · toggleIndex', () => {
  it('공백·대소문자 무시, 수와 글자 비교', () => {
    expect(sameValue(' Cat ', 'cat')).toBe(true)
    expect(sameValue(3, '3')).toBe(true)
    expect(sameValue('dog', 'cat')).toBe(false)
  })
  it('정답이 배열이면 늘 거짓', () => expect(sameValue(['cat'], 'cat')).toBe(false))
  it('토글은 넣고 뺀다(원본 불변)', () => {
    const a = [1]
    expect(toggleIndex(a, 2)).toEqual([1, 2])
    expect(toggleIndex(a, 1)).toEqual([])
    expect(a).toEqual([1])
  })
})

describe('tap_count', () => {
  it('맞음', () => expect(judgeTapCount(3, [0, 1, 2])).toEqual({ ok: true, detail: '센 수 3 · 정답 3' }))
  it('틀림', () => expect(judgeTapCount(3, [0]).ok).toBe(false))
  it('글자 수 정답도 수로 비교', () => expect(judgeTapCount('2', [4, 5]).ok).toBe(true))
  it('0 정답에 아무것도 안 누름', () => expect(judgeTapCount(0, []).ok).toBe(true))
  it('수가 아닌 정답은 오답', () => expect(judgeTapCount('many', []).ok).toBe(false))
})

describe('tap_find', () => {
  const items = [it_('cat'), it_('Dog')]
  it('맞음', () => expect(judgeTapFind('dog', items, 1)).toEqual({ ok: true, detail: '고른 것 Dog · 정답 dog' }))
  it('틀림', () => expect(judgeTapFind('dog', items, 0).ok).toBe(false))
  it('판정 전·범위 밖', () => {
    expect(judgeTapFind('dog', items, null)).toEqual({ ok: false, detail: '' })
    expect(judgeTapFind('dog', items, 9)).toEqual({ ok: false, detail: '' })
  })
})

describe('drag_group', () => {
  const items = [it_('a', 'red'), it_('b', 'blue'), it_('c', 'red')]
  it('대상 번호', () => expect(dragGroupTargets(items, 'red')).toEqual([0, 2]))
  it('순서 무관 맞음', () => expect(judgeDragGroup(items, 'red', [2, 0])).toEqual({ ok: true, detail: '모은 것 2 · 「red」 2개' }))
  it('빠짐·넘침은 틀림', () => {
    expect(judgeDragGroup(items, 'red', [0]).ok).toBe(false)
    expect(judgeDragGroup(items, 'red', [0, 1, 2]).ok).toBe(false)
  })
  it('없는 묶음은 늘 틀림', () => expect(judgeDragGroup(items, 'green', []).ok).toBe(false))
  it('묶음 이름은 앞뒤 공백·대소문자 무시', () => {
    expect(dragGroupTargets(items, ' RED ')).toEqual([0, 2])
    expect(judgeDragGroup(items, 'Red', [0, 2]).ok).toBe(true)
  })
})

describe('page_turn', () => {
  it('이름 중복 제거', () => expect(pageTurnLabels([it_('x'), it_('y'), it_('x')])).toEqual(['x', 'y']))
  it('맞음·틀림·판정 전', () => {
    expect(judgePick('Y', 'y')).toEqual({ ok: true, detail: '고른 것 y · 정답 Y' })
    expect(judgePick('Y', 'x').ok).toBe(false)
    expect(judgePick('Y', null)).toEqual({ ok: false, detail: '고른 것  · 정답 Y' })
  })
})

describe('side_by_side', () => {
  it('주석의 첫 짝이 먼저', () => expect(sideBySidePair([it_('a'), it_('b')], notes({ pairs: [['p', 'q']] }))).toEqual(['p', 'q']))
  it('짝 없으면 점 앞 둘', () => expect(sideBySidePair([it_('a'), it_('b'), it_('c')], undefined)).toEqual(['a', 'b']))
  it('점 하나면 null', () => expect(sideBySidePair([it_('a')], notes({ pairs: [] }))).toBeNull())
  it('판정', () => {
    expect(judgePick('big', 'Big').ok).toBe(true)
    expect(judgePick('big', 'small').ok).toBe(false)
  })
})

describe('order_scenes', () => {
  it('기준 차례: order 우선, 없으면 점 이름', () => {
    expect(orderScenesBase([it_('a')], notes({ order: ['z', 'y'] }))).toEqual(['z', 'y'])
    expect(orderScenesBase([it_('a'), it_('b')], notes({ order: [] }))).toEqual(['a', 'b'])
  })
  it('출발은 한 칸 돌림, 하나 이하는 그대로', () => {
    expect(orderScenesStart(['a', 'b', 'c'])).toEqual(['b', 'c', 'a'])
    expect(orderScenesStart(['a'])).toEqual(['a'])
    expect(orderScenesStart([])).toEqual([])
  })
  it('자리 바꾸기·범위 밖 null', () => {
    expect(swapOrder(['a', 'b'], 0, 1)).toEqual(['b', 'a'])
    expect(swapOrder(['a', 'b'], 0, -1)).toBeNull()
    expect(swapOrder(['a', 'b'], 1, 2)).toBeNull()
  })
  it('맞음·틀림', () => {
    expect(judgeOrderScenes(['a', 'b'], ['a', 'b'])).toEqual({ ok: true, detail: '놓은 차례 a → b · 정답 a → b' })
    expect(judgeOrderScenes(['a', 'b'], ['b', 'a']).ok).toBe(false)
  })
  it('정답이 배열 아니거나 비면 틀림', () => {
    expect(judgeOrderScenes('a', ['a']).ok).toBe(false)
    expect(judgeOrderScenes([], []).ok).toBe(false)
  })
})

describe('rechoose', () => {
  it('다시 고른 답만 채점', () => {
    expect(judgeRechoose('rain', 'sun', 'Rain')).toEqual({ ok: true, detail: '처음 sun → 다시 Rain · 정답 rain' })
    expect(judgeRechoose('rain', 'rain', 'sun').ok).toBe(false)
  })
  it('판정 전', () => expect(judgeRechoose('rain', null, null)).toEqual({ ok: false, detail: '처음 - → 다시  · 정답 rain' }))
})

describe('table_place', () => {
  const items = [it_('a', 'land'), it_('b', 'sea'), it_('c', 'land')]
  it('칸 이름 중복·빈 값 제거', () => expect(tablePlaceGroups([...items, it_('d')])).toEqual(['land', 'sea']))
  it('모두 맞음', () => expect(judgeTablePlace(items, { 0: 'land', 1: 'sea', 2: 'land' })).toEqual({ ok: true, detail: '3/3 맞게 놓음' }))
  it('일부만', () => expect(judgeTablePlace(items, { 0: 'land', 1: 'land' })).toEqual({ ok: false, detail: '1/3 맞게 놓음' }))
  it('점이 없으면 틀림', () => expect(judgeTablePlace([], {}).ok).toBe(false))
})
