// apps/web/src/lib/csat/map/v5/__tests__/sheet-input.test.ts
// 응답지 「한꺼번에 넣기」(S13 §1-3) — 숫자열을 답으로 읽는 규칙과, 화면이 응답지 입력에서 지키는 키보드 약속을 고정한다.

import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { bulkFillSays, parseAnswerString } from '../sheet-input'

describe('숫자열을 답으로', () => {
  it('붙여 쓴 것 · 띄어 쓴 것 · 쉼표 · 줄바꿈을 같은 답으로 읽는다', () => {
    const want = [3, 1, 4, 5, 2]
    for (const text of ['31452', '3 1 4 5 2', '3,1,4,5,2', '31\n45\r\n2', ' 3\t1 4,5 2 ']) expect(parseAnswerString(text, 5).answers, JSON.stringify(text)).toEqual(want)
  })
  it('0 - . _ x 는 답 없음으로 자리를 채운다 — 자리를 밀지 않는다', () => {
    expect(parseAnswerString('1 0 3 - 5 . 2 _ x X', 10).answers).toEqual([1, null, 3, null, 5, null, 2, null, null, null])
  })
  it('6~9 나 글자는 답으로 읽지 않고 버린 글자로 알려 준다(조용히 삼키지 않는다)', () => {
    const p = parseAnswerString('12a67번3', 45)
    expect(p.answers).toEqual([1, 2, 3])
    expect(p.skipped).toEqual(['a', '6', '7', '번'])
    expect(p.read).toBe(3)
  })
  it('필요한 수보다 많으면 앞에서부터만 쓰고, 읽은 수는 그대로 센다', () => {
    const p = parseAnswerString('1234512345', 4)
    expect(p.answers).toEqual([1, 2, 3, 4])
    expect(p.read).toBe(10)
  })
  it('45자리 전체 · 독해만(28자리)', () => {
    const key = '514323434251511231154125423324225434434125533'
    expect(parseAnswerString(key, 45).answers).toEqual([...key].map(Number))
    expect(parseAnswerString(key.slice(17), 28).answers).toHaveLength(28)
  })
})

describe('채운 결과를 그대로 말한다', () => {
  const says = (text: string, want: number, from: number) => bulkFillSays(parseAnswerString(text, want), want, from)
  it('딱 맞으면 채운 수만', () => {
    expect(says('1'.repeat(45), 45, 1)).toBe('1번부터 45문항을 채웠어요.')
    expect(says('2'.repeat(28), 28, 18)).toBe('18번부터 28문항을 채웠어요.')
  })
  it('모자라면 어디부터 그대로인지 · 넘치면 쓰지 않은 수 · 읽지 못한 글자가 있으면 자리를 확인하라고', () => {
    expect(says('12345', 45, 1)).toBe('1번부터 5문항을 채웠어요. 숫자가 5개라 6번부터는 그대로예요.')
    expect(says('1'.repeat(47), 45, 1)).toContain('뒤의 2개는 쓰지 않았어요')
    expect(says('12a3', 45, 1)).toContain('답으로 읽지 못한 글자 1개(a)는 건너뛰었어요')
  })
  it('읽을 것이 없으면 무엇을 쓰면 되는지', () => {
    expect(says('', 45, 1)).toBe('숫자를 넣어 주세요.')
    expect(says('가나다', 45, 1)).toBe('답으로 읽을 수 있는 숫자가 없어요. 1~5 와 0(답 없음)만 써 주세요.')
  })
})

describe('응답지 입력 화면의 키보드 약속(소스에서)', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../../../../../components/csat/goal/GoalReachScreen.tsx'), 'utf8')
  it('한 문항의 답 단추 다섯은 탭 정지점 하나다(고른 답 · 없으면 1번) — 45문항에 탭 225번이 되지 않게', () => {
    expect(src).toContain('tabIndex={choices[no] === c || ((choices[no] ?? null) === null && c === 1) ? 0 : -1}')
    expect(src).toContain('role="radiogroup"')
    expect(src).toContain('onKeyDown={onRowKey(no)}')
  })
  it('숫자 · 화살표 · 지우기 · 표시 키를 받고, 화면에 그 방법을 적어 둔다', () => {
    for (const k of ["k >= '1' && k <= '5'", "'ArrowDown'", "'ArrowUp'", "'Backspace'", "k === 'g'", "k === 't'"]) expect(src, k).toContain(k)
    expect(src).toContain('data-testid="sheet-keys"')
    expect(src).toContain('data-testid="sheet-bulk"')
    // 조합 키(Ctrl · Alt · Meta)는 건드리지 않는다 — 브라우저 · 보조 기술의 단축키를 가로채지 않는다
    expect(src).toContain('if (e.ctrlKey || e.metaKey || e.altKey) return')
  })
  it('보류 관문이 가린 응답지는 「없음」 으로 삼키지 않고 말한다', () => {
    expect(src).toContain('data-testid="held-note"')
    expect(fs.readFileSync(path.resolve(__dirname, '../load.ts'), 'utf8')).toContain('held: { sheets: allSessRows.length - sessRows.length, failed: gateFailed }')
  })
})
