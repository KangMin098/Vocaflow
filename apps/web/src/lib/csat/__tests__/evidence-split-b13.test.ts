// apps/web/src/lib/csat/__tests__/evidence-split-b13.test.ts
// 묶음 13 — 낮은 유형 · 밑줄 · 자리 번호 유형의 해설 자르기. 규칙은 묶음 11 과 같다:
// 이어 붙이면 원문 · 문장 경계에서만 · 틀리게 자르느니 안 자름.
import { describe, expect, it } from 'vitest'

import { answerNumberOf, splitExplanation } from '../evidence-quotes'

const whole = (t: string) => { const sp = splitExplanation(t)!; expect(sp.pieces.join('')).toBe(t); return sp }

describe('「나머지 …」 문장 — 번호를 적었을 때만', () => {
  it('내용 일치: 「나머지는 지문과 일치한다: ①은 …, ②는 …」 → 정답 밖 네 번호가 그 문장', () => {
    const t = '정답 ③: 글에서 "No prior experience is required"라고 했다. 나머지는 지문과 일치한다: ①은 "on Friday", ②는 "relay races", ④는 "the form", ⑤는 "a week before"에서 각각 확인된다.'
    const sp = whole(t)
    expect(sp.answer).toBe('정답 ③: 글에서 "No prior experience is required"라고 했다.')
    for (const n of [1, 2, 4, 5]) expect(sp.choices[n]).toMatch(/^나머지는 지문과 일치한다/)
    expect(sp.choices[3]).toBeUndefined()
  })
  it('번호 없는 「나머지는 …」 은 조각이 아니다', () => {
    expect(splitExplanation('정답은 ④다. 나머지는 지문과 다르다.')).toBeNull()
  })
  it('「선지별 판정」 줄은 앞 조각에 붙지 않는다', () => {
    const t = '정답 ①: 불일치 — 인과를 끊는다. 나머지 선지는 모두 일치한다(② ← "a" / ③ ← "b" / ④ ← "c" / ⑤ ← "d"). 선지별 판정: ① 불일치 / ② 일치 / ③ 일치 / ④ 일치 / ⑤ 일치.'
    const sp = whole(t)
    expect(sp.choices[2]).not.toContain('선지별 판정')
    expect(sp.choices[2]).toBe(sp.choices[5])
  })
})

describe('정답 번호 읽기 — 더한 꼴', () => {
  it('「(④).」 · 「④ 대칭적이다가 맞다」', () => {
    expect(answerNumberOf('누군가의 잘못이 된다(④). ① 은 순서를 뒤집었다.')).toBe(4)
    expect(answerNumberOf('대칭임을 보여 주므로 ④ 대칭적이다가 맞다. ① 주관적이라는 비판은 없다.')).toBe(4)
    expect(answerNumberOf('② 는 맞다.')).toBeNull()
  })
})

describe('밑줄 · 자리 번호 유형 — 네 번호를 「맞다」로 묶은 문장', () => {
  it('어법: 빠진 번호가 정답 · 앞은 정답 까닭', () => {
    const t = "'A student who leaving'에서 정동사가 필요하므로 'left'여야 한다. ② 'to watch'는 목적어, ③ 'reaches'는 수 일치, ④ 'stronger'는 보어, ⑤ 'is done'은 수동태로 맞다."
    const sp = whole(t)
    expect(sp.answer).toBe("'A student who leaving'에서 정동사가 필요하므로 'left'여야 한다.")
    expect(Object.keys(sp.choices).map(Number)).toEqual([2, 3, 4, 5])
  })
  it('어휘: 「① 이 문장은 …」 으로 시작해도 정답 까닭 쪽 · 「나머지 ② …, ⑤ …는 문맥에 맞다」', () => {
    const t = '① 이 문장은 대조를 이끈다. 원래 낱말은 harder이다. 나머지 ② repeatable, ③ unique, ④ reverse, ⑤ vary는 문맥에 맞다.'
    const sp = whole(t)
    expect(sp.answer).toBe('① 이 문장은 대조를 이끈다. 원래 낱말은 harder이다.')
    expect(sp.choices[2]).toBe('나머지 ② repeatable, ③ unique, ④ reverse, ⑤ vary는 문맥에 맞다.')
  })
  it('넣기: 자리 번호가 「⑤ 뒤 문장」 처럼 쓰이고 맞다로 묶은 문장이 없으면 자르지 않는다', () => {
    expect(splitExplanation('주어진 문장의 "this routine"은 ⑤ 앞 문장을 받는다. ⑤ 뒤 문장의 "these"는 주어진 문장을 받는다. ④에 넣으면 대상이 없다. ①~③은 운반 작업이 나오기 전이라 끊긴다.')).toBeNull()
  })
  it('빠진 번호가 그 문장 뒤에 다시 나오면 자르지 않는다', () => {
    expect(splitExplanation("앞은 'left'여야 한다. ② 'a', ③ 'b', ④ 'c', ⑤ 'd'는 맞다. 다만 ①은 다시 보자.")).toBeNull()
  })
})

describe('지칭 (a)~(e)', () => {
  it('「(c)는 …. 나머지 (a), (b), (d), (e)는 모두 …」 → 정답 ③ · 네 번호가 둘째 문장', () => {
    const t = '(c)는 가을 내내 앓았던 Rasmus를 가리킨다. 나머지 (a), (b), (d), (e)는 모두 Ivar를 가리킨다.'
    const sp = whole(t)
    expect(sp.answer).toBe('(c)는 가을 내내 앓았던 Rasmus를 가리킨다.')
    expect(Object.keys(sp.choices).map(Number)).toEqual([1, 2, 4, 5])
  })
  it('「정답은 ③이다. (c)의 … (a)의 …와 (b)의 …는 …. (d)의 …」', () => {
    const t = '정답은 ③이다. (c)의 "He turned"는 교사를 가리킨다. (a)의 "x"와 (b)의 "y"는 학생의 행동이다. (d)의 "z"도, (e)의 "w"도 학생이다.'
    const sp = whole(t)
    expect(sp.choices[1]).toBe(sp.choices[2])
    expect(sp.choices[4]).toBe('(d)의 "z"도, (e)의 "w"도 학생이다.')
  })
  it('끝의 「따라서 …, (c)만 …」 처럼 선지 조각에 정답 글자가 섞이면 자르지 않는다', () => {
    expect(splitExplanation('(c)는 목공이다. (a)는 보조원이다. (b)도 보조원이다. (d)도 보조원이다. (e)도 보조원이다. 따라서 (a), (b), (d), (e)는 보조원, (c)만 목공을 가리킨다.')).toBeNull()
  })
  it('글의 정답 번호와 묶음의 빠진 글자가 어긋나면 자르지 않는다', () => {
    expect(splitExplanation('정답은 ②이다. (c)는 여자다. 나머지 (a), (b), (d), (e)는 모두 Mira다.')).toBeNull()
  })
})

describe('표지 「오답」 — 문장 끝 뒤에서만', () => {
  it('「가장 매력적인 오답 ③은」 은 표지로 자르지 않는다', () => {
    const t = '①은 일치하지 않는다. 매력적인 오답 ③은 진술과 일치한다.'
    const sp = splitExplanation(t)
    expect(sp?.marker ?? '').toBe('')
  })
})
