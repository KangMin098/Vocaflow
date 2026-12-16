// apps/web/src/components/kids/guide/__tests__/guide-clips.test.ts
import { describe, expect, it } from 'vitest'
import { guideBookClips, upcomingGuideBooks } from '../guide-clips'
import type { GuideBook } from '../guide-types'

const book = (id: string, guide = true) => ({
  id, pages: [{ audio: `/a/${id}-1.wav` }, { audio: null }, { audio: `/a/${id}-1.wav` }], meet: [{ sound: '/w/cat.wav' }],
  guide: guide ? { moments: { open: { clip: '/g/o.wav', pipClip: null }, point: { clip: '/g/p.wav' }, link: { clip: null } } } : null,
}) as unknown as GuideBook

describe('guide-clips (B5)', () => {
  it('lists each clip once, skipping empty', () => {
    expect(guideBookClips(book('b'))).toEqual(['/a/b-1.wav', '/w/cat.wav', '/g/o.wav', '/g/p.wav'])
  })
  it('today and tomorrow = first two unread guide books', () => {
    const list = [book('a'), book('x', false), book('b'), book('c'), book('d')]
    expect(upcomingGuideBooks(list, new Set(['a'])).map(b => b.id)).toEqual(['b', 'c'])
  })
})
