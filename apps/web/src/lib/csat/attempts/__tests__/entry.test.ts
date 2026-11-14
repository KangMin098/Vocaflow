// apps/web/src/lib/csat/attempts/__tests__/entry.test.ts
import { describe, expect, it } from 'vitest'

import { judgeFirstInScope, parseJudgeEntry } from '../entry'

const DX = '22222222-2222-4222-8222-222222222222'

describe('parseJudgeEntry', () => {
  it('dx 는 uuid 일 때만, 처음 판단에만', () => {
    expect(parseJudgeEntry({ dx: DX }, '2026-34')).toEqual({ dx: DX, phase: 'practice', src: null })
    expect(parseJudgeEntry({ dx: 'abc' }, '2026-34')).toEqual({ dx: null, phase: 'practice', src: null })
    expect(parseJudgeEntry({ dx: DX, phase: 'transfer', src: '2025-31' }, '2026-34')).toEqual({ dx: null, phase: 'transfer', src: '2025-31' })
  })
  it('적용 · 재확인은 원 문항이 있어야 한다 — 없거나 자기 자신이면 처음 판단', () => {
    expect(parseJudgeEntry({ phase: 'delayed', src: '2025-31' }, '2026-34').phase).toBe('delayed')
    expect(parseJudgeEntry({ phase: 'delayed' }, '2026-34')).toEqual({ dx: null, phase: 'practice', src: null })
    expect(parseJudgeEntry({ phase: 'transfer', src: '2026-34' }, '2026-34').phase).toBe('practice')
    expect(parseJudgeEntry({ phase: 'review', src: '2025-31' }, '2026-34')).toEqual({ dx: null, phase: 'practice', src: null })
  })
})

describe('judgeFirstInScope', () => {
  it('평가원 회차는 열고, 학력평가는 플래그가 켜졌을 때만', () => {
    expect(judgeFirstInScope('2026', undefined)).toBe(true)
    expect(judgeFirstInScope('H2609G2', undefined)).toBe(false)
    expect(judgeFirstInScope('H2609G2', '1')).toBe(true)
  })
})
