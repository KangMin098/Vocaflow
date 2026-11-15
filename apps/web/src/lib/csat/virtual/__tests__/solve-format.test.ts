// apps/web/src/lib/csat/virtual/__tests__/solve-format.test.ts
import { describe, expect, it } from 'vitest'

import { buildPrompt, parseAnswers, sheetProblems, type SheetItem } from '../solve-format'

const items: SheetItem[] = [
  { item_id: 'X#18', no: 18, stem: 's1', passage: 'p1 ▒▒▒', choices: ['a', 'b', 'c', 'd', 'e'] },
  { item_id: 'X#19', no: 19, stem: 's2', passage: 'p2 [...]', choices: ['a', 'b', 'c', 'd', 'e'] },
]
const good = (id: string, over: Record<string, unknown> = {}) => ({ item_id: id, choice: 2, confidence: 0.6, evidence: '둘째 문장', tempted: { choice: 4, why: '낱말 겹침' }, guessed: false, ...over })

describe('sheetProblems', () => {
  it('vl-in-1 만 받는다 · 문항 중복과 빠진 칸을 잡는다', () => {
    expect(sheetProblems({ format: 'vl-in-1', sheet_id: 's', instructions: '지시', items })).toEqual([])
    expect(sheetProblems({ format: 'x' })).toEqual(['format 이 vl-in-1 이 아니다'])
    expect(sheetProblems({ format: 'vl-in-1', sheet_id: 's', instructions: ' ', items: [items[0], items[0], { item_id: 'q' }] })).toEqual(['instructions', '중복 X#18', 'item q'])
  })
})

describe('buildPrompt', () => {
  it('지시문을 그대로 앞에 두고 문항의 다섯 칸만 싣는다', () => {
    const p = buildPrompt('  보이는 것만 근거로 푼다.  ', [{ ...items[0], answer: 3 } as SheetItem])
    expect(p.startsWith('보이는 것만 근거로 푼다.\n')).toBe(true)
    expect(p).toContain('"item_id":"X#18"')
    expect(p).not.toContain('"answer"')
  })
})

describe('parseAnswers', () => {
  it('앞뒤 글 · 코드 울타리가 있어도 배열을 꺼내고 여섯 칸으로 정리한다', () => {
    const r = parseAnswers('결과:\n```json\n' + JSON.stringify([good('X#18', { extra: 1 }), good('X#19', { tempted: null, evidence: '' })]) + '\n```', items)
    expect(r.problems).toEqual([])
    expect(r.ok[0]).toEqual({ item_id: 'X#18', choice: 2, confidence: 0.6, evidence: '둘째 문장', tempted: { choice: 4, why: '낱말 겹침' }, guessed: false })
    expect(r.ok[1].tempted).toBeNull()
  })
  it('범위 밖 선지 · 글자 확신도 · 고른 답과 같은 오답 · 중복 · 모르는 키는 버리고 누락으로 남긴다', () => {
    const r = parseAnswers(JSON.stringify([good('X#18', { choice: 6 }), good('X#19', { confidence: '높음' }), good('zz')]), items)
    expect(r.ok).toEqual([])
    expect(r.problems).toEqual(expect.arrayContaining(['choice X#18', 'confidence X#19', '모르는 item_id zz', '누락 X#18', '누락 X#19']))
    const r2 = parseAnswers(JSON.stringify([good('X#18'), good('X#18'), good('X#19', { tempted: { choice: 2, why: '' } })]), items)
    expect(r2.ok.map((a) => a.item_id)).toEqual(['X#18'])
    expect(r2.problems).toEqual(expect.arrayContaining(['중복 X#18', 'tempted X#19', '누락 X#19']))
  })
  it('배열이 없거나 깨진 응답은 통과 0', () => {
    expect(parseAnswers('죄송합니다', items).problems).toEqual(['JSON 배열 없음'])
    expect(parseAnswers('[{"item_id": ]', items).problems).toEqual(['JSON 파싱 실패'])
  })
})
