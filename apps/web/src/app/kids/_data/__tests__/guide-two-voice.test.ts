// apps/web/src/app/kids/_data/__tests__/guide-two-voice.test.ts
// S1: narration_v2 를 쪽마다 문장 두 벌로 읽는다 — 해시·길이 없는 클립은 버리고, clear 빠짐을 표시한다.
import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({}) }))
import { bundleToGuideBook } from '../guide-server'
import { dictationPage, dictationSources, judgeDictation } from '@/lib/play-content/guide-dictation'

const clip = (n: string, sha = 'a'.repeat(64)) => ({ url: `https://store/${n}.wav`, sha256: sha, seconds: 2, model: 'm', voice: 'v', style: '', made_at: '2026-12-16' })
const row = (sentences: unknown[]) => ({ book_id: 'b', status: 'draft', revision: 1, elements: { level: 1, narration_v2: { schema: 'vocaflow/play-narration@2', direction: {}, sentences } } })
const book = { id: 'b', title: 'Sleep', illustrations: [{ url: '/1.jpg', alt: 'Hello bird. I fly.', idx: 0 }, { url: '/2.jpg', alt: 'Night.', idx: 1 }] }

describe('bundleToGuideBook — narration_v2', () => {
  it('keeps the script numbering across a wordless insert and rejects a missing illustration', () => {
    const input = row([{ id: 's2', page: 2, text: 'Night.', clear: clip('night') }])
    const inserted = { ...book, illustrations: [...book.illustrations, { idx: 0.5, alt: ' ', url: '/extra' }] }
    const output = bundleToGuideBook(input, inserted, true)!
    expect(output.pages).toHaveLength(2)
    expect(output.pages[1]).toMatchObject({ image: '/2.jpg', voice: [{ text: 'Night.' }] })
    expect(bundleToGuideBook(input, { ...book, illustrations: [{ alt: 'Hello bird. I fly.' }, book.illustrations[1]] }, true)).toBeNull()
  })
  it('does not play an incomplete script against the original page', () => {
    const output = bundleToGuideBook(row([{ id: 's1', page: 1, text: 'Hello bird.', clear: clip('bird') }]), book, true)!
    expect(output.pages[0].voice).toBeUndefined()
    expect(output.clearMissing).toBe(true)
  })
  it('grades the same short clear sentence heard on a multi-sentence page without legacy audio', () => {
    const input = row([
      { id: 'a', page: 1, text: 'Look at me.', story: clip('a') },
      { id: 'b', page: 1, text: 'A little bird flies.', clear: clip('b') },
      { id: 'c', page: 1, text: 'It flies away.', clear: clip('c') },
    ])
    const output = bundleToGuideBook(input, { ...book, illustrations: [{ url: '/1', alt: 'Look at me. A little bird flies. It flies away.' }] }, true)!
    const sources = dictationSources([...output.pages, { text: 'One two three.', audio: '/legacy' }], output.twoVoice)
    const target = sources[dictationPage(sources)]
    expect(sources[1].audio).toBeNull()
    expect(target).toEqual({ text: 'It flies away.', audio: clip('c').url })
    expect(judgeDictation('build-sentence', target.text, ['It', 'flies', 'away'])).toBe(true)
    expect(judgeDictation('build-sentence', target.text, ['Look', 'at', 'me'])).toBe(false)
    expect(dictationSources([{ text: 'One two three.', audio: '/legacy' }])[0].audio).toBe('/legacy')
  })
  it('groups sentences per page with story/clear, keeps old page audio absent', () => {
    const out = bundleToGuideBook(row([
      { id: 'p01s1', page: 1, text: 'Hello bird.', speaker: 'narrator', story: clip('s1'), clear: clip('c1') },
      { id: 'p01s2', page: 1, text: 'I fly.', speaker: 'c1', clear: clip('c2') },
      { id: 'p02s1', page: 2, text: 'Night.', speaker: 'narrator', story: clip('s3'), clear: clip('c3') },
    ]) as never, book, true)!
    expect(out.twoVoice).toBe(true)
    expect(out.clearMissing).toBe(false)
    expect(out.narrationMissing).toBe(false)
    // 계약 판 9 §25: 이야기 벌이 일부 문장에만 있고 또렷한 벌은 모든 문장 → 듣기도 또렷한 벌(이야기 클립을 섞지 않는다)
    expect(out.pages[0].voice).toEqual([
      { text: 'Hello bird.', story: null, clear: { url: 'https://store/c1.wav', sha256: 'a'.repeat(64), seconds: 2 } },
      { text: 'I fly.', story: null, clear: { url: 'https://store/c2.wav', sha256: 'a'.repeat(64), seconds: 2 } },
    ])
  })
  it('이야기 벌이 모든 문장에 있으면 이야기 클립을 남긴다', () => {
    const out = bundleToGuideBook(row([
      { id: 'p01s1', page: 1, text: 'Hello bird.', speaker: 'narrator', story: clip('s1'), clear: clip('c1') },
      { id: 'p01s2', page: 1, text: 'I fly.', speaker: 'c1', story: clip('s2'), clear: clip('c2') },
      { id: 'p02s1', page: 2, text: 'Night.', speaker: 'narrator', story: clip('s3'), clear: clip('c3') },
    ]) as never, book, true)!
    expect(out.pages.flatMap(p => p.voice ?? []).map(v => v.story?.url)).toEqual(['https://store/s1.wav', 'https://store/s2.wav', 'https://store/s3.wav'])
  })
  it('a sentence with no clip leaves the page unvoiced; missing clear is flagged', () => {
    const out = bundleToGuideBook(row([
      { id: 'p01s1', page: 1, text: 'Hello bird.', speaker: 'narrator', story: clip('s1') },
      { id: 'p02s1', page: 2, text: 'Night.', speaker: 'narrator' },
    ]) as never, book, true)!
    expect(out.clearMissing).toBe(true)
    expect(out.narrationMissing).toBe(true)
  })
  it('clips without a valid hash are dropped (contract: unverifiable clip = no sound)', () => {
    const out = bundleToGuideBook(row([{ id: 'p01s1', page: 1, text: 'Hello bird. I fly.', speaker: 'narrator', clear: clip('c1', 'nothex') }]) as never, book, true)!
    expect(out.pages[0].voice?.[0].clear).toBeNull()
  })
  it('without narration_v2 the book reads as before (no twoVoice)', () => {
    const out = bundleToGuideBook({ book_id: 'b', status: 'draft', revision: 1, elements: { level: 1, narration: [{ page: 1, audio: '/a1' }, { page: 2, audio: '/a2' }] } } as never, book, true)!
    expect(out.twoVoice).toBeUndefined()
    expect(out.pages[0].voice).toBeUndefined()
    expect(out.narrationMissing).toBe(false)
  })
})
