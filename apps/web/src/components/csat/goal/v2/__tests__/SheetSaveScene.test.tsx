// apps/web/src/components/csat/goal/v2/__tests__/SheetSaveScene.test.tsx
// 06 묶음 2 — 응답지 저장 장면. 첫 응답지 경우는 검수 계정으로 화면에서 볼 수 없어 여기서 고정한다.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { FIRST_SHEET_SAYS, LAST_STEP, saveSceneOf, SheetSaveScene, type SaveSceneInput } from '../SheetSaveScene'
import type { GuideSceneData, SceneCell } from '../../scene/types'
import type { EvidenceSheet } from '@/lib/csat/map/v5/goal-evidence'

const nos = Array.from({ length: 45 }, (_, i) => i + 1)
const cell = (id: string, extra: Partial<SceneCell> = {}): SceneCell => ({ id, name: `${id} 이름`, correct: 0, n: 2, sheets: [], book: null, steps: null, short: 0, ...extra })
const road = (stable: string[], missing: SceneCell[], firstId: string | null): GuideSceneData => ({
  score: 70, grade: 3, targetGrade: 2, firstId, missing,
  road: [...stable.map((id) => ({ id, stable: true })), ...missing.map((c) => ({ id: c.id, stable: false }))],
})
// 이번 응답지: 18~22번이 R3-D2(3개 맞음 2개 틀림) · 23~25번이 R4-D3(모두 틀림) — 자리별 값은 서버가 준 것 그대로
const sheet = (cells: EvidenceSheet['cells'], seq: string[]): EvidenceSheet => ({ date: '2026-11-13', at: '2026-11-13T00:00:00Z', cells, seq: seq as EvidenceSheet['seq'] })
const thisSheet = sheet({ 'R3-D2': [true, true, true, false, false], 'R4-D3': [false, false, false] } as EvidenceSheet['cells'], ['R3-D2', 'R3-D2', 'R3-D2', 'R3-D2', 'R3-D2', 'R4-D3', 'R4-D3', 'R4-D3'])

describe('채점 — 서버 응답의 틀린 번호 그대로', () => {
  it('응답 전: 점 45개 · 속 빈(정오 없음) · 자막 「답 45개」', () => {
    const m = saveSceneOf({ nos, wrong: null, before: null, after: null, sheets: [], seen: [] })
    expect(m.dots).toHaveLength(45)
    expect(m.dots.every((d) => d.good === null)).toBe(true)
    expect(m.captions[0]).toBe('답 45개')
    expect(m.last).toBe(0)
  })
  it('응답 뒤: 맞은 것 = 45 - 틀린 번호 수 · 독해만이면 28개', () => {
    const m = saveSceneOf({ nos, wrong: [3, 7, 30], before: null, after: null, sheets: [], seen: [] })
    expect([m.right, m.wrongN]).toEqual([42, 3])
    expect(m.dots.find((d) => d.no === 7)!.good).toBe(false)
    expect(m.captions[1]).toBe('맞은 것 42, 틀린 것 3')
    expect(m.last).toBe(1) // 길을 다시 읽지 못했으면 채점까지
    expect(saveSceneOf({ nos: nos.slice(17), wrong: [], before: null, after: null, sheets: [], seen: [] }).captions[0]).toBe('답 28개')
  })
})

describe('첫 응답지 한 장', () => {
  const after = road([], [cell('R3-D2', { short: 0 }), cell('R4-D3', { short: 'none' }), cell('R1-D1', { short: 2, correct: 3, n: 3 })], 'R3-D2')
  const input: SaveSceneInput = { nos, wrong: [21, 22, 23, 24, 25], before: null, after, sheets: [thisSheet], seen: [] }
  it('마지막 자막 · 문항이 모자란 자리는 반투명 · 「남았어요」라고 말하지 않음', () => {
    const m = saveSceneOf(input)
    expect(m.firstSheet).toBe(true)
    expect(m.last).toBe(LAST_STEP)
    expect(m.captions[4]).toBe(FIRST_SHEET_SAYS)
    expect(m.captions[3]).toBe('채운 자리 0')
    expect(m.columns.find((c) => c.cell === 'R4-D3')!.short).toBe(true)
    expect(m.columns.find((c) => c.cell === 'R1-D1')!.short).toBe(true)
    expect(Object.values(m.captions).join(' ')).not.toMatch(/남았어요/)
  })
  it('자리별 모임: 이번 응답지의 자리 정오와 문항 번호(전에 풀어 봄은 빠짐)', () => {
    const m = saveSceneOf({ ...input, nos: nos.slice(17), seen: [] })
    const r3 = m.columns.find((c) => c.cell === 'R3-D2')!
    expect(r3.marks).toEqual([true, true, true, false, false])
    expect(r3.nos).toEqual([18, 19, 20, 21, 22])
    expect(m.columns.find((c) => c.cell === 'R4-D3')!.nos).toEqual([23, 24, 25])
    const skipSeen = saveSceneOf({ ...input, nos: nos.slice(17), seen: [18] })
    expect(skipSeen.columns.find((c) => c.cell === 'R3-D2')!.nos).toEqual([19, 20, 21, 22, 23])
    expect(r3.first).toBe(true)
  })
})

describe('둘째 응답지부터 — 이전 길 위에서', () => {
  const prev = sheet({ 'R3-D2': [true, false] } as EvidenceSheet['cells'], ['R3-D2', 'R3-D2'])
  it('새로 안정이 된 자리가 눕는다: 「채운 자리 4 → 5. 「…」 자리가 누웠어요.」', () => {
    const before = road(['A', 'B', 'C', 'D'], [cell('R1-D1'), cell('R3-D2')], 'R3-D2')
    const after = road(['A', 'B', 'C', 'D', 'R1-D1'], [cell('R3-D2', { name: '빈칸 · 함축 추론 · 난도 3' })], 'R3-D2')
    const m = saveSceneOf({ nos, wrong: [], before, after, sheets: [prev, thisSheet], seen: [] })
    expect(m.firstSheet).toBe(false)
    expect(m.laid).toHaveLength(1)
    expect(m.laid[0]).toBe('지시 추적 · 난도 1')
    expect(m.captions[3]).toBe('채운 자리 4 → 5. 「지시 추적 · 난도 1」이 누웠어요.')
    expect(m.captions[4]).toBe('오늘은 여기 — 「빈칸 · 함축 추론 · 난도 3」')
    expect(m.columns.find((c) => c.cell === 'R3-D2')!.prior).toBe(2)
    expect(m.columns.find((c) => c.cell === 'A')!.wasStable).toBe(true)
  })
  it('바뀐 것이 없으면 그 사실을 그대로 — 「이번엔 누운 자리가 없어요.」', () => {
    const b = road(['A', 'B', 'C', 'D'], [cell('R3-D2', { name: '중심 의미 · 난도 1' })], 'R3-D2')
    const m = saveSceneOf({ nos, wrong: [1], before: b, after: b, sheets: [prev, thisSheet], seen: [] })
    expect(m.captions[3]).toBe('채운 자리는 그대로 4. 이번엔 누운 자리가 없어요.')
  })
  it('다시 선 자리는 숨기지 않는다 · 누운 자리가 셋을 넘으면 이름 둘 + 「외 N자리」', () => {
    const before = road(['A', 'B'], [cell('C'), cell('D'), cell('E'), cell('F')], 'C')
    const after = road(['C', 'D', 'E', 'F', 'B'], [cell('A')], 'A')
    const m = saveSceneOf({ nos, wrong: [], before, after, sheets: [prev, thisSheet], seen: [] })
    expect(m.laid).toHaveLength(4)
    expect(m.restood).toHaveLength(1)
    expect(m.captions[3]).toBe('채운 자리 2 → 5. 「C」 · 「D」 외 2자리가 누웠어요. 「A 이름」이 다시 섰어요.')
  })
  it('바뀐 자리만 움직인다 — 눕기 단계 전에는 저장 전 상태로 그린다', () => {
    const before = road(['A', 'B'], [cell('C')], 'C')
    const after = road(['B', 'C'], [cell('A')], 'A')
    const html = renderToStaticMarkup(<SheetSaveScene input={{ nos, wrong: [], before, after, sheets: [prev, thisSheet], seen: [] }} onOpen={() => {}} />)
    expect(html).toBeTruthy()
    const m = saveSceneOf({ nos, wrong: [], before, after, sheets: [prev, thisSheet], seen: [] })
    expect(m.columns.map((c) => [c.cell, c.wasStable, c.stable])).toEqual([['B', true, true], ['C', false, true], ['A', true, false]])
  })
})

describe('자리 이름 뒤 조사', () => {
  it('받침 · 숫자', async () => {
    const { josa, changeSays } = await import('../SheetSaveScene')
    expect(josa('난도 3', '이', '가')).toBe('이')
    expect(josa('난도 2', '이', '가')).toBe('가')
    expect(josa('중심 의미', '이', '가')).toBe('가')
    expect(changeSays(4, 4, [], ['빈칸 · 난도 1'])).toBe('채운 자리는 그대로 4. 이번엔 누운 자리가 없어요. 「빈칸 · 난도 1」이 다시 섰어요.')
  })
})

describe('장면 그림', () => {
  it('응답 전: 점 45개가 남고 「저장 중」 글자가 없다 · 건너뛰기 있음', () => {
    const html = renderToStaticMarkup(<SheetSaveScene input={{ nos, wrong: null, before: null, after: null, sheets: [], seen: [] }} onOpen={() => {}} />)
    expect(html).toContain('data-ready="false"')
    expect(html.match(/data-dot=/g)).toHaveLength(45)
    expect((html.match(/data-good/g) ?? []).length).toBe(0)
    expect(html).not.toContain('저장 중')
    expect(html).toContain('data-testid="sheet-save-skip"')
    expect(html).toContain('답 45개')
  })
})
