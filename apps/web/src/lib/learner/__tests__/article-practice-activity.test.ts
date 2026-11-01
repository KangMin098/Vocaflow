// apps/web/src/lib/learner/__tests__/article-practice-activity.test.ts
// T-0336 — 기사 연습 시도 투영(순수): 검증된 (기사 → 문항) 과 제목이 모두 있을 때만 「읽기 연습」 + 다시 연습 링크.
import { describe, expect, it } from 'vitest'

import { candidateArticleIds, projectArticlePractice, rpcItemIds, type AttemptRow } from '../article-practice-activity'

const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
const at = (id: string, text: string | null, item: string | null, ok = true, t = '2026-11-01T08:00:00+00:00'): AttemptRow => ({
  id,
  text_id: text,
  dcp_item_id: item,
  is_correct: ok,
  responded_at: t,
})

describe('candidateArticleIds', () => {
  it('서로 다른 UUID 기사만 · 시도 순서대로 · 문항 없는 시도 · UUID 아닌 text_id 제외', () => {
    expect(candidateArticleIds([at('1', A, 'i1'), at('2', A, 'i2'), at('3', 'not-a-uuid', 'i3'), at('4', B, null), at('5', B, 'i5')])).toEqual([A, B])
  })
})

describe('rpcItemIds', () => {
  it('행 배열에서 id 만 — payload 는 버린다', () => {
    const ids = rpcItemIds([{ id: 'i1', type: 't', paragraph_idx: 0, payload: { answer: 3 } }, { id: 'i2' }])
    expect([...ids!]).toEqual(['i1', 'i2'])
  })
  it('배열이 아니면(객체 래퍼 등) 검증 실패 null', () => {
    expect(rpcItemIds({ items: [{ id: 'i1' }] })).toBeNull()
    expect(rpcItemIds(null)).toBeNull()
  })
})

describe('projectArticlePractice', () => {
  const valid = new Map([[A, new Set(['i1', 'i2'])], [B, new Set(['i9'])]])
  const titles = new Map([[A, 'Lincoln at Gettysburg']])

  it('시도 하나 = 칸 하나 · 검증 + 제목이면 읽기 연습 · 링크 · 정오 보존', () => {
    const out = projectArticlePractice([at('1', A, 'i1', true), at('2', A, 'i2', false)], valid, titles)
    expect(out).toEqual([
      { id: 'pa:1', kind: 'reading_practice', articleTitle: 'Lincoln at Gettysburg', href: `/practice/article/${A}`, isCorrect: true, respondedAt: '2026-11-01T08:00:00+00:00' },
      { id: 'pa:2', kind: 'reading_practice', articleTitle: 'Lincoln at Gettysburg', href: `/practice/article/${A}`, isCorrect: false, respondedAt: '2026-11-01T08:00:00+00:00' },
    ])
  })

  it('null · 고아 · 문항 불일치 · 제목 없음 → 연습 기록(제목 · 링크 없음)', () => {
    const out = projectArticlePractice(
      [at('n', null, null), at('o', A, null), at('m', A, 'other'), at('t', B, 'i9'), at('u', '33333333-3333-4333-8333-333333333333', 'i1')],
      valid,
      titles,
    )
    for (const o of out) {
      expect(o.kind).toBe('practice_record')
      expect(o.href).toBeNull()
      expect(o.articleTitle).toBeNull()
    }
    expect(out.map((o) => o.id)).toEqual(['pa:n', 'pa:o', 'pa:m', 'pa:t', 'pa:u'])
  })
})
