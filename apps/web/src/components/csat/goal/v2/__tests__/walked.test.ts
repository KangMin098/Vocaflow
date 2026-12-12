// apps/web/src/components/csat/goal/v2/__tests__/walked.test.ts
import { describe, expect, it } from 'vitest'
import { rememberWalked, takeWalked, WALKED_KEY } from '../walked'

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) }, removeItem: (k: string) => { m.delete(k) }, m } }

describe('방금 걸은 자리 — 한 번만 넘긴다', () => {
  it('남긴 자리를 한 번 읽고 지운다', () => {
    const st = mem()
    rememberWalked('R3-D2', st)
    expect(st.m.get(WALKED_KEY)).toBe('R3-D2')
    expect(takeWalked(st)).toBe('R3-D2')
    expect(takeWalked(st)).toBeNull()
  })
  it('저장소가 없으면 조용히 null', () => {
    expect(takeWalked(null)).toBeNull()
    expect(() => rememberWalked('x', null)).not.toThrow()
  })
})
