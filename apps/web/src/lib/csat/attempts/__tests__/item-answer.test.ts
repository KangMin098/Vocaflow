// apps/web/src/lib/csat/attempts/__tests__/item-answer.test.ts
import { describe, expect, it } from 'vitest'

import type { ExposureRow } from '../../bridge/exposure-consumer'
import { itemStateOf, loadItemAnswers, nextReviewAt, parseItemAnswerResponse, type ItemAnswer } from '../item-answer'

const NOW = new Date('2026-11-14T12:00:00Z')
const a = (p: Partial<ItemAnswer>): ItemAnswer => ({
  attemptId: '1', itemRef: '2026#34', phase: 'practice', isCorrect: false, choice: 2, evidenceSentence: 3,
  evidenceMatch: null, origin: 'app', src: null, answeredAt: '2026-11-10T00:00:00Z', ...p,
})
const ex = (itemRef: string, receivedAt: string): ExposureRow => ({ itemRef, kind: 'answer_direct', source: 'theater', receivedAt, clockSuspect: false, analysisVersion: null })

describe('itemStateOf', () => {
  it('기록이 없으면 풀지 않음, 노출만 있으면 해설 먼저', () => {
    expect(itemStateOf('2026#34', [], [], NOW)).toBe('unattempted')
    expect(itemStateOf('2026#34', [], [ex('2026#34', '2026-11-09T00:00:00Z')], NOW)).toBe('viewed_first')
  })
  it('틀림 → 시도 뒤 노출이면 대조함', () => {
    expect(itemStateOf('2026#34', [a({})], [], NOW)).toBe('wrong_uncontrasted')
    expect(itemStateOf('2026#34', [a({})], [ex('2026#34', '2026-11-10T00:01:00Z')], NOW)).toBe('contrasted')
  })
  it('맞힘 · 적용 · 재확인 통과', () => {
    expect(itemStateOf('2026#34', [a({ isCorrect: true })], [], NOW)).toBe('correct')
    const t = a({ attemptId: '2', itemRef: '2025#33', phase: 'transfer', src: '2026#34', answeredAt: '2026-11-10T00:05:00Z' })
    expect(itemStateOf('2026#34', [a({}), t], [], NOW)).toBe('applied')
    const d = a({ attemptId: '3', itemRef: '2024#31', phase: 'delayed', src: '2026#34', isCorrect: true, answeredAt: '2026-11-12T00:00:00Z' })
    expect(itemStateOf('2026#34', [a({}), t, d], [], NOW)).toBe('delayed_passed')
  })
  it('주입한 now 이후의 기록은 보지 않는다', () => {
    expect(itemStateOf('2026#34', [a({ answeredAt: '2026-11-20T00:00:00Z' })], [], NOW)).toBe('unattempted')
  })
})

describe('nextReviewAt', () => {
  it('틀림 1일 · 근거 불일치 3일 · 근거 일치 7일', () => {
    expect(nextReviewAt('2026#34', [a({})])).toBe('2026-11-11T00:00:00.000Z')
    expect(nextReviewAt('2026#34', [a({ isCorrect: true, evidenceMatch: false })])).toBe('2026-11-13T00:00:00.000Z')
    expect(nextReviewAt('2026#34', [a({ isCorrect: true, evidenceMatch: true })])).toBe('2026-11-17T00:00:00.000Z')
    expect(nextReviewAt('2026#34', [])).toBeNull()
  })
})

describe('parseItemAnswerResponse', () => {
  it('모양이 어긋나면 null', () => {
    expect(parseItemAnswerResponse({ choice: 6, origin: 'app' })).toBeNull()
    expect(parseItemAnswerResponse({ choice: 3, origin: 'web' })).toBeNull()
    expect(parseItemAnswerResponse({ choice: 3, origin: 'exam', evidenceSentence: null, dxSession: null })?.origin).toBe('exam')
  })
})

describe('loadItemAnswers — 끝까지 읽기', () => {
  type R = Record<string, unknown>
  const fake = (first: R[], opts: { failPage?: number } = {}) => {
    const pages: number[] = []
    return {
      pages,
      db: {
        from: (table: string) => {
          let after = 0
          let ids: string[] | null = null
          const q: Record<string, unknown> = {
            select: () => q, eq: () => q, order: () => q,
            gt: (_c: string, v: number) => { after = Number(v); return q },
            in: (_c: string, v: string[]) => { ids = v; return q },
            limit: async (n: number) => {
              pages.push(after)
              if (opts.failPage === pages.length) return { data: null, error: { code: 'XX' } }
              return { data: first.filter((r) => Number(r.attempt_id) > after).slice(0, n), error: null }
            },
            then: (ok: (v: unknown) => unknown) => ok({ data: (ids ?? []).map((id) => ({ id, response: { choice: 2, evidenceSentence: null, origin: 'app', dxSession: null } })), error: null }),
          }
          return table === 'learning_first_attempts' ? q : q
        },
      } as never,
    }
  }
  const row = (i: number, over: R = {}): R => ({ attempt_id: i, item_ref: `X${i}#1`, phase: 'practice', is_correct: i % 2 === 0, help_level: 'independent', answered_at: `2026-11-${String(1 + (i % 9)).padStart(2, '0')}T00:00:00Z`, ...over })

  it('1,000행을 넘으면 커서로 다음 쪽을 읽어 전부 돌려준다', async () => {
    const f = fake(Array.from({ length: 1003 }, (_, i) => row(i + 1)))
    const r = await loadItemAnswers(f.db, 'u1')
    expect(f.pages).toEqual([0, 1000])
    expect(r.status).toBe('ok')
    if (r.status === 'ok') expect(r.answers).toHaveLength(1003)
  })
  it('독립 시도가 아닌 줄은 빼고, 중간 쪽이 실패하면 빈 목록이 아니라 error', async () => {
    const ok = await loadItemAnswers(fake([row(1), row(2, { help_level: 'viewed_first' })]).db, 'u1')
    expect(ok.status === 'ok' && ok.answers.map((a) => a.attemptId)).toEqual(['1'])
    const bad = await loadItemAnswers(fake(Array.from({ length: 1003 }, (_, i) => row(i + 1)), { failPage: 2 }).db, 'u1')
    expect(bad).toEqual({ status: 'error' })
  })
})
