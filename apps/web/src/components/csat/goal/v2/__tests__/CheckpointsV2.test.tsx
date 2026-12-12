// apps/web/src/components/csat/goal/v2/__tests__/CheckpointsV2.test.tsx
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { validateGuideLecture } from '@/lib/csat/lecture/validate'
import { cardLine, cardLines, CheckpointsV2, l6Of, nextOpen, sortCards, summaryOf } from '../CheckpointsV2'
import { viewOf } from './fixture'

const cp = (cell: string, outcome: string, proposals: { kind: string; label: string; method?: string }[] = []) => ({
  cell, dueOn: '2026-11-16', since: '2026-11-02T00:00:00.000Z', method: 'basic', execution: { weeks: 2, done: 1 },
  result: { cell, outcome, message: `${cell} 결과`, proposals, before: {}, after: {}, newItems: [0, 0] },
})
const keep = { kind: 'keep_basic', label: '같은 방법으로 이어 가기' }
const cards = [cp('R5-D1', 'filled'), cp('R2-D3', 'collecting', [keep]), cp('R3-D2', 'not_filled', [{ kind: 'other_method', label: '방법 바꾸기', method: 'sentence' }, keep]), cp('R4-D2', 'collecting', [keep]), cp('R1-D1', 'insufficient', [keep])]
const view = viewOf({ checkDue: true, checkpoints: cards })
const noop = () => {}

describe('CheckpointsV2', () => {
  it('급한 것 먼저 · 요약 셈', () => {
    expect(sortCards(cards as never).map((c) => c.result.outcome)).toEqual(['not_filled', 'insufficient', 'collecting', 'collecting', 'filled'])
    expect(summaryOf(cards as never)).toEqual({ filled: 1, more: 1, collecting: 3 })
    expect(cardLine(cards[2] as never)).toBe('지난 2주: 1주 연습했어요. 시험 결과를 넣으면 이 자리가 채워졌는지 알 수 있어요.')
    expect(cardLines({ ...(cards[2] as object), result: { ...(cards[2] as { result: object }).result, newItems: [0, 0], message: '이번 주기에 넣은 응답지가 아직 없어요 — 칸이 채워졌는지는 응답지로만 봐요' } } as never)).toEqual(['지난 2주: 1주 연습했어요.', '시험 결과를 넣으면 이 자리가 채워졌는지 알 수 있어요.'])
  })
  it('요약 머리 · 첫 카드만 펼침 · 주 행동 하나 + 다른 방법 접힘 · 한꺼번에 단추', () => {
    const html = renderToString(<CheckpointsV2 view={view} lessons={{}} busy={false} onChoose={noop} onKeepAll={noop} />)
    expect(html).toMatch(/data-testid="chk-sum-more" data-count="1"/)
    expect(html).toMatch(/data-testid="chk-sum-collecting" data-count="3"/)
    expect((html.match(/data-testid="checkpoint-v2-body"/g) ?? []).length).toBe(1)
    expect(html).toMatch(/data-cell="R3-D2" data-outcome="not_filled" data-open="true"/)
    expect(html).toContain('propose-R3-D2-other_method-sentence')
    expect(html).toContain('다른 방법 1가지')
    expect(html).toContain('문항 모으는 중 2자리 같은 방법으로 이어 가기')
    expect(html).toContain('min-h-[44px]')
    expect(html).not.toContain('실행 점검')
  })
  it('카드 머리 누르기 — 펼침/접힘 전환', () => {
    expect(nextOpen('R3-D2|x', 'R1-D1|x')).toBe('R1-D1|x')
    expect(nextOpen('R1-D1|x', 'R1-D1|x')).toBeNull()
    expect(nextOpen(null, 'R1-D1|x')).toBe('R1-D1|x')
  })
  it('길 강의 L6 — 「더 해야 해요」 · 새 문항 있음 · 펼친 카드에서만 · 카드 수와 같은 말', () => {
    const nf = { ...cards[2], result: { ...cards[2].result, newItems: [1, 3] } }
    const v = viewOf({ checkDue: true, checkpoints: [nf, cards[1]] })
    const html = renderToString(<CheckpointsV2 view={v} lessons={{}} busy={false} onChoose={noop} onKeepAll={noop} />)
    expect(html).toContain('data-testid="lecture-l6-R3-D2"')
    expect(html).toContain('data-lecture-target="check:card:R3-D2"')
    expect(html).toContain('data-lecture-target="check:options"')
    const l = l6Of(nf as never)!
    expect(l.lecture.cues[0].segments[0].text).toContain('1주 연습했고, 새 시험에서 3문제 중에 1개.')
    expect(validateGuideLecture(l.lecture, l.present).issues).toEqual([])
    // 새 문항이 없거나(시험 결과가 더 필요) 다른 결과면 내지 않는다
    expect(l6Of(cards[2] as never)).toBeNull()
    expect(l6Of({ ...cards[4], result: { ...cards[4].result, newItems: [1, 3] } } as never)).toBeNull()
    expect(renderToString(<CheckpointsV2 view={view} lessons={{}} busy={false} onChoose={noop} onKeepAll={noop} />)).not.toContain('lecture-l6')
  })
  it('점검이 없으면 그리지 않는다', () => {
    expect(renderToString(<CheckpointsV2 view={viewOf({ checkDue: false, checkpoints: [] })} lessons={{}} busy={false} onChoose={noop} onKeepAll={noop} />)).toBe('')
  })
})
