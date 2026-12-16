// apps/web/src/lib/play-factory/__tests__/review-sheet.test.ts
import { describe, expect, it } from 'vitest'

import { NARRATION_SCHEMA } from '@/lib/play-content/narration'
import { buildReviewSheet, evidenceImage, pickSheetSounds } from '../review-sheet'

const clip = (url: string) => ({ url, sha256: 'a'.repeat(64), seconds: 1, model: 'm', voice: 'v', style: 's', made_at: '2026-12-16' })

const narration = {
  schema: NARRATION_SCHEMA,
  direction: {
    schema: NARRATION_SCHEMA, book_id: 'b1', title: 'T', flavor: 'funny', line: '', narrator: 'warm', pace: 'normal',
    characters: [{ id: 'c1', name: 'Gappu', voice: 'Puck' }],
    sentences: [
      { id: 'p01s1', page: 1, text: 'The sun is up.', say_text: '', kind: 'statement', speaker: 'narrator' },
      { id: 'p02s1', page: 2, text: 'I can dance!', say_text: '', kind: 'exclaim', speaker: 'c1' },
      { id: 'p03s1', page: 3, text: 'Gappu jumps.', say_text: '', kind: 'statement', speaker: 'narrator' },
    ],
    refrains: [], say_as: [], grade: 'A', status: 'draft', drafted_by: 'auto',
  },
  sentences: [
    { id: 'p03s1', page: 3, text: 'Gappu jumps.', speaker: 'narrator', clear: clip('c3') },
    { id: 'p01s1', page: 1, text: 'The sun is up.', speaker: 'narrator', story: clip('s1'), clear: clip('c1') },
    { id: 'p02s1', page: 2, text: 'I can dance!', speaker: 'c1' },
  ],
}

describe('pickSheetSounds', () => {
  it('narration_v2 가 없으면 셋 다 아직 없음', () => {
    const s = pickSheetSounds(null)
    expect(s.map((x) => x.kind)).toEqual(['first_page', 'directed', 'name'])
    expect(s.every((x) => x.url === null && x.text === null)).toBe(true)
  })
  it('첫 쪽(story 우선) · 인물 문장(소리 없으면 url null) · 이름 문장(clear)', () => {
    const [first, directed, name] = pickSheetSounds(narration as never)
    expect(first).toMatchObject({ page: 1, url: 's1' })
    expect(directed).toMatchObject({ page: 2, url: null, why: '인물 Gappu' })
    expect(name).toMatchObject({ page: 3, url: 'c3', why: 'Gappu' })
  })
})

describe('buildReviewSheet', () => {
  it('근거 쪽 그림·주석 수·AI 짚은 곳·거부 기록', () => {
    const elements = {
      release: 'dev',
      narration_v2: narration,
      guide: {
        version: 1, contentRevision: 3,
        page_notes: { page: 2, items: [{ label: 'a', x: 1, y: 1 }, { label: 'b', x: 2, y: 2 }], confirmed_by: 'ai:claude', confirmed_at: 't', confirmed_kind: 'ai_review',
          confirmations: [{ actor: 'ai:codex', kind: 'ai_review', at: 't', verdict: 'rejected', note: '셋째가 빠짐' }, { actor: 'ai:x', kind: 'ai_review', at: 't', verdict: 'confirmed' }] },
        reviews: [
          { role: 'english', actor: 'ai', at: 't', decision: 'changes_requested', revision: 3, changed: ['point.en'], note: '낱말 고침', reviewer_kind: 'ai_review' },
          { role: 'fact', actor: 'ai', at: 't', decision: 'approved', revision: 3, reviewer_kind: 'ai_review' },
        ],
      },
    }
    const s = buildReviewSheet({ id: 'x', book_id: 'b1', title: 'T', revision: 5, elements }, [{ illustration: 0, image: 'i0' }, { illustration: 2, image: 'i2' }])
    expect(s.evidence).toEqual({ page: 2, image: 'i2', noteCount: 2, confirmed: 'ai_review', aiConfirmations: 1, rejections: 1 })
    expect(s.flags).toHaveLength(1)
    expect(s.flags[0]).toMatchObject({ role: 'english', changed: ['point.en'], current: true })
    expect(s.noteRecords).toHaveLength(1)
    expect(s.sounds[0].url).toBe('s1')
  })
  it('evidenceImage — 번호 없으면 순번, 범위 밖 null', () => {
    expect(evidenceImage([{ illustration: 5, image: 'a' }], 0)).toBe('a')
    expect(evidenceImage([], 3)).toBeNull()
    expect(evidenceImage([{ illustration: 0, image: 'a' }], null)).toBeNull()
  })
})
