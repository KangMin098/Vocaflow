// apps/web/src/lib/csat/cause-probe/__tests__/availability.test.ts
import { describe, expect, it } from 'vitest'

import { foldFollowups, openRows, probeAvailability, projectProbes, type CauseAttemptRow, type ProbeRow } from '../availability'

const row = (over: Partial<ProbeRow> & Pick<ProbeRow, 'kind'>): ProbeRow => ({
  probe_id: `X#31|${over.kind}|${over.target_option ?? '-'}`,
  item_id: 'X#31',
  analysis_version: 5,
  probe_rev: 'probe-3',
  state: 'open',
  content: { stem: `${over.kind} 발문`, options: ['가', '나', '다', '라'], target: over.kind === 'sentence' ? { sentence: 3 } : over.kind === 'ref' ? { expr: 'this', sentence_index: 4 } : {} },
  answer: 2,
  target_option: null,
  review: { method: 'per_item_3', reviewer: 'ai', pass: true, votes: 3 },
  ...over,
})
const hint = (steps: number): ProbeRow => row({ kind: 'hint', answer: null, content: { steps: Array.from({ length: steps }, (_, i) => ({ n: i + 1, text: `힌트 ${i + 1}` })), last_step: steps } })
const rows = [row({ kind: 'vocab' }), row({ kind: 'sentence' }), row({ kind: 'contrast', target_option: 2 }), row({ kind: 'stem', answer: 1, review: { method: 'batch_sample', reviewer: 'ai', pass: true } }), row({ kind: 'ref', answer: 3 }), hint(5)]

describe('probeAvailability', () => {
  it('열린 미니 문항이 있으면 가능 — 발문이 맨 앞, 대조는 고른 오답을 겨냥한 것만', () => {
    expect(probeAvailability(rows, 5, 2)).toEqual({ kinds: ['stem', 'vocab', 'sentence', 'ref', 'contrast'], hintSteps: 5, available: true, hintOnly: false })
    expect(probeAvailability(rows, 5, 4).kinds).toEqual(['stem', 'vocab', 'sentence', 'ref']) // 4번을 골랐으면 2번을 겨냥한 대조는 내지 않는다
  })
  it('분석 판본이 다르면 · 닫힌 행이면 · 검수 통과가 아니면 불가', () => {
    expect(probeAvailability(rows, 6, 2).available).toBe(false)
    expect(probeAvailability(rows, null, 2).available).toBe(false)
    expect(probeAvailability([row({ kind: 'vocab', state: 'closed' }), row({ kind: 'sentence', review: { method: 'per_item_3', reviewer: 'ai', pass: false } })], 5, 2).available).toBe(false)
  })
  it('관문 = 검수 3명 모두 통과 — 2명 통과 행 · 관문으로 닫힌 행은 열리지 않고 화면 투영에도 없다(S8)', () => {
    const two = row({ kind: 'sentence', review: { method: 'per_item_3', reviewer: 'ai', pass: true, votes: 2 } })
    const noVotes = row({ kind: 'ref', review: { method: 'per_item_3', reviewer: 'ai', pass: true } })
    const gated = row({ kind: 'contrast', target_option: 2, state: 'closed', review: { method: 'per_item_3', reviewer: 'ai', pass: true, votes: 2 } })
    const twoHint = { ...hint(5), review: { method: 'per_item_3', reviewer: 'ai', pass: true, votes: 2 } }
    expect(openRows([two, noVotes, gated, twoHint], 5, 2)).toEqual([])
    expect(projectProbes([two, noVotes, gated, twoHint], 5, 2)).toBeNull()
    // 같은 문항에 3명 통과 미니 문항이 남아 있으면 그것만 열린다 — 닫힌 힌트는 단계 수 0
    const v = projectProbes([row({ kind: 'vocab' }), two, gated, twoHint], 5, 2)!
    expect(v.minis.map((m) => m.kind)).toEqual(['vocab'])
    expect(v.hintSteps).toBe(0)
    // 발문은 묶음 표본 방식 그대로 — 표 수 없이 열린다
    expect(openRows([row({ kind: 'stem', review: { method: 'batch_sample', reviewer: 'ai', pass: true } })], 5, 2)).toHaveLength(1)
  })
  it('근거(닫힌 종류)는 행이 있어도 열리지 않는다 · 힌트만 있으면 「힌트만」', () => {
    expect(openRows([row({ kind: 'evidence' })], 5, 2)).toEqual([])
    expect(probeAvailability([hint(4)], 5, 2)).toEqual({ kinds: [], hintSteps: 4, available: false, hintOnly: true })
    // probe-4: 3단계 힌트도 다시 풀기를 연다 · 2단계 이하는 열지 않는다
    expect(probeAvailability([hint(3)], 5, 2)).toEqual({ kinds: [], hintSteps: 3, available: false, hintOnly: true })
    expect(probeAvailability([hint(2)], 5, 2).hintSteps).toBe(0)
  })
})

describe('projectProbes', () => {
  it('정답 · 표시 · 검수 기록 · 힌트 글이 화면 투영에 없다', () => {
    const v = projectProbes(rows.map((r) => ({ ...r, flags: { depth: true, mode: 'OPPOSITE' } }) as ProbeRow), 5, 2)!
    const text = JSON.stringify(v)
    expect(text).not.toMatch(/"answer"|"flags"|"review"|"target_option"|힌트 \d|OPPOSITE|"depth"/)
    expect(Object.keys(v.minis[0]).sort()).toEqual(['kind', 'options', 'probeId', 'seam', 'sentence', 'stem'])
    expect(v.minis.find((m) => m.kind === 'sentence')?.sentence).toBe(3)
    expect(v.minis.find((m) => m.kind === 'ref')?.sentence).toBe(4)
    expect(v.hintSteps).toBe(5)
  })
  it('불가 문항은 null', () => {
    expect(projectProbes([hint(5)], 5, 2)).toBeNull()
    expect(projectProbes(rows, 4, 2)).toBeNull()
  })
})

describe('foldFollowups', () => {
  const at = (s: number) => `2026-11-15T01:00:${String(s).padStart(2, '0')}.000Z`
  const a = (task_key: string, response: Record<string, unknown>, is_correct: boolean, s: number, item = 'X#31', mutation = 'm1'): CauseAttemptRow => ({ task_key, item_ref: item, is_correct, answered_at: at(s), response: { takenAt: at(s), enteredAt: at(s), dxSession: null, answerMutation: mutation, ...response } })
  it('미니 문항 정오 · 처음 맞힌 힌트 단계 · 건너뜀을 문항별로 접는다', () => {
    const out = foldFollowups(
      [
        a('cause-probe', { probe_id: 'X#31|vocab|-', kind: 'vocab' }, false, 1),
        a('cause-probe', { probe_id: 'X#31|vocab|-', kind: 'vocab' }, true, 2), // 같은 미니 문항의 두 번째 답은 쓰지 않는다
        a('cause-probe', { probe_id: 'X#31|sentence|-', kind: 'sentence' }, true, 3),
        a('cause-retry', { step: 1 }, false, 4),
        a('cause-retry', { step: 2 }, false, 5),
        a('cause-retry', { step: 3 }, true, 6),
        a('item-answer', {}, false, 0),
      ],
      [{ itemRef: 'X#31', mutationId: 'm1', wrongChoice: 2, confidence: 'unsure' }, { itemRef: 'Y#20', mutationId: 'm2', wrongChoice: 4, confidence: null }],
    )
    expect(out[0]).toMatchObject({ itemRef: 'X#31', wrongChoice: 2, confidence: 'unsure', minis: { vocab: { ok: false }, sentence: { ok: true } }, solvedAtStep: 3, lastRetryStep: 3, skipped: false, takenAt: at(1) })
    expect(out[1]).toMatchObject({ itemRef: 'Y#20', skipped: true, minis: {}, solvedAtStep: null, lastRetryStep: 0 })
  })
  it('끝까지 못 맞혔으면 solvedAtStep 은 null 이고 마지막 단계가 남는다', () => {
    const out = foldFollowups([a('cause-retry', { step: 1 }, false, 1), a('cause-retry', { step: 2 }, false, 2)], [{ itemRef: 'X#31', mutationId: 'm1', wrongChoice: 2, confidence: 'guess' }])
    expect(out[0]).toMatchObject({ solvedAtStep: null, lastRetryStep: 2, skipped: false, confidence: 'guess' })
  })
})
