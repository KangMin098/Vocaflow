// apps/web/src/lib/csat/cause-probe/__tests__/load-plan.test.ts
import { describe, expect, it } from 'vitest'
import { decideLoad, splitExisting } from '../load-plan'

describe('decideLoad — 검수 결과 → 적재 판정', () => {
  it('문항별 3 검수: 3명 모두 통과만 연다', () => {
    expect(decideLoad({ kind: 'vocab', votes: 3, stemOpen: false, closeFailed: false })).toEqual({ action: 'open', pass: true })
    expect(decideLoad({ kind: 'hint', votes: 3, stemOpen: false, closeFailed: true })).toEqual({ action: 'open', pass: true })
  })
  it('미통과는 기본은 건너뛰고, closeFailed 면 닫아서 싣는다(pass false)', () => {
    expect(decideLoad({ kind: 'sentence', votes: 2, stemOpen: true, closeFailed: false })).toMatchObject({ action: 'skip' })
    expect(decideLoad({ kind: 'sentence', votes: 2, stemOpen: true, closeFailed: true })).toEqual({ action: 'closed', pass: false })
    expect(decideLoad({ kind: 'contrast', votes: 0, stemOpen: true, closeFailed: true })).toEqual({ action: 'closed', pass: false })
  })
  it('검수 기록이 없으면 closeFailed 여도 싣지 않는다', () => {
    expect(decideLoad({ kind: 'ref', votes: null, stemOpen: true, closeFailed: true })).toEqual({ action: 'skip', reason: 'ref — 검수 기록 없음' })
  })
  it('발문: 묶음 표본 통과율로 열고 닫는다 · 표본에서 떨어진 문항은 closeFailed 일 때만 닫아서 싣는다', () => {
    expect(decideLoad({ kind: 'stem', votes: null, stemOpen: true, closeFailed: false })).toEqual({ action: 'open', pass: true })
    expect(decideLoad({ kind: 'stem', votes: 3, stemOpen: false, closeFailed: false })).toEqual({ action: 'closed', pass: false })
    expect(decideLoad({ kind: 'stem', votes: 1, stemOpen: true, closeFailed: false })).toMatchObject({ action: 'skip' })
    expect(decideLoad({ kind: 'stem', votes: 1, stemOpen: true, closeFailed: true })).toEqual({ action: 'closed', pass: false })
  })
})

describe('splitExisting — 기존 행 덮어쓰기 금지', () => {
  it('이미 있는 probe_id 는 새 행에서 뺀다', () => {
    const rows = [{ probe_id: 'a|vocab|-' }, { probe_id: 'b|hint|-' }, { probe_id: 'c|contrast|2' }]
    const r = splitExisting(rows, new Set(['b|hint|-']))
    expect(r.fresh.map((x) => x.probe_id)).toEqual(['a|vocab|-', 'c|contrast|2'])
    expect(r.existing.map((x) => x.probe_id)).toEqual(['b|hint|-'])
  })
})
