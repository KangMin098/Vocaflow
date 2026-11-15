// apps/web/src/lib/csat/reflow/__tests__/soft-hyphen.test.ts
//
// 부드러운 붙임표(U+00AD) 복원(S19) — 학력평가 문제지의 낱말 속 붙임표를 글리프에서 되살린다.
// 고정하는 것: 같은 줄의 글자 사이만 붙임표로 · 줄 끝은 되살리지 않는다 · U+00AD 가 없으면 받은 배열 그대로(평가원 불변) ·
// 글리프와 글자층이 어긋나면 손대지 않는다.
import { describe, expect, it } from 'vitest'

import { SOFT_HYPHEN, fragsOfContent, glyphCharsOfOps, restoreSoftHyphens } from '../pdf-frags'

const OPS = { showText: 1, showSpacedText: 2 }
const SH = SOFT_HYPHEN
/** 글리프 배열(글자마다 하나 · 숫자는 자간) — pdf.js 의 showText 인자 꼴 */
const run = (text: string) => ({ fn: OPS.showText, args: [[...text].flatMap((ch, i) => (i % 5 === 4 ? [{ unicode: ch }, -12] : [{ unicode: ch }]))] })
const ops = (...runs: string[]) => ({ fnArray: runs.map(() => OPS.showText), argsArray: runs.map((t) => run(t).args) })
const item = (str: string, y = 700, x = 60) => ({ str, transform: [9, 0, 0, 9, x, y], width: str.length * 5, height: 9 })

describe('restoreSoftHyphens', () => {
  it('같은 조각 안의 글자 사이 — 붙임표로 되살린다(여러 개 · 띄어쓰기는 그대로)', () => {
    const items = [item('D.C., a thirteenyearold'), item(' '), item('boy was asked to spell')]
    const r = restoreSoftHyphens(items, ops(`D.C., a thirteen${SH}year${SH}old `, 'boy was asked to spell'), OPS)
    expect(r).toMatchObject({ restored: 2, lineEnd: 0, soft: 2, aligned: true })
    expect((r.items as { str: string }[]).map((x) => x.str)).toEqual(['D.C., a thirteen-year-old', ' ', 'boy was asked to spell'])
    // 좌표 · 폭은 그대로 — 문장 강조가 쓰는 조각 위치가 움직이지 않는다
    expect(fragsOfContent(r.items).map((f) => [f.x, f.y, f.w])).toEqual(fragsOfContent(items).map((f) => [f.x, f.y, f.w]))
  })
  it('같은 줄의 다음 조각으로 이어질 때 — 앞 조각 끝에 붙인다', () => {
    const items = [item('pedestrian areas in high', 500, 60), item('density urban environments', 500, 190)]
    const r = restoreSoftHyphens(items, ops(`pedestrian areas in high${SH}`, 'density urban environments'), OPS)
    expect((r.items as { str: string }[]).map((x) => x.str)).toEqual(['pedestrian areas in high-', 'density urban environments'])
    expect(r.restored).toBe(1)
  })
  it('줄 끝의 U+00AD(다음 글자가 다른 줄) — 되살리지 않는다', () => {
    const items = [item('a long line that ends with self', 500), item('esteem at the next line', 488)]
    const r = restoreSoftHyphens(items, ops(`a long line that ends with self${SH}`, 'esteem at the next line'), OPS)
    expect(r).toMatchObject({ restored: 0, lineEnd: 1, soft: 1, aligned: true })
    expect(r.items).toBe(items)
  })
  it('U+00AD 가 없는 쪽(평가원 문제지) — 받은 배열을 그대로 돌려준다(글자까지 불변)', () => {
    const items = [item('a well-known long-term effect'), item('of self-esteem')]
    const r = restoreSoftHyphens(items, ops('a well-known long-term effect', 'of self-esteem'), OPS)
    expect(r.items).toBe(items)
    expect(r).toMatchObject({ restored: 0, soft: 0, aligned: true })
  })
  it('보통 붙임표와 섞여 있어도 U+00AD 자리만 더한다 · 합자(ﬁ)는 풀어서 맞춘다', () => {
    const items = [item('the first well-known decisionmaking model')]
    const r = restoreSoftHyphens(items, ops(`the ﬁrst well-known decision${SH}making model`), OPS)
    expect((r.items as { str: string }[])[0].str).toBe('the first well-known decision-making model')
  })
  it('글리프와 글자층의 글자 차례가 어긋나면 손대지 않는다', () => {
    const items = [item('totally different words here')]
    const r = restoreSoftHyphens(items, ops(`long${SH}term plans`), OPS)
    expect(r).toMatchObject({ restored: 0, aligned: false, soft: 1 })
    expect(r.items).toBe(items)
  })
  it('str 이 없는 조각(표시 내용 경계 등)은 건너뛴다 · 글리프 글자열에는 공백이 없다', () => {
    const items = [{ type: 'beginMarkedContent' }, item('long term'), item('longterm goals')]
    const r = restoreSoftHyphens(items, ops('long term ', `long${SH}term goals`), OPS)
    expect((r.items as { str?: string }[]).map((x) => x.str)).toEqual([undefined, 'long term', 'long-term goals'])
    expect(glyphCharsOfOps(ops(`a b${SH}c`), OPS)).toEqual(['a', 'b', SH, 'c'])
  })
})
