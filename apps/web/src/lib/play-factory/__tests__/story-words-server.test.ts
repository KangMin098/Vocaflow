// apps/web/src/lib/play-factory/__tests__/story-words-server.test.ts
// 관문·편집기·개발 발행이 같은 storyWords(loadStoryWords)를 써서 굴절형(coconuts)이 관문 원형(coconut)과 맞는지.
import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => { throw new Error('no admin client in test') } }))
import type { SupabaseClient } from '@supabase/supabase-js'
import { loadStoryWords } from '../book-shelf-server'
import { islandEnglishCheck, type PlayGuidePack } from '../guide-pack'

function fakeClient(core: string[]) {
  const asked: string[][] = []
  const client = {
    from: (table: string) => ({
      select: () => ({
        in: async (_col: string, words: string[]) => {
          expect(table).toBe('dictionary_kid_core')
          asked.push(words)
          return { data: words.filter((w) => core.includes(w)).map((word) => ({ word })), error: null }
        },
      }),
    }),
  }
  return { client: client as unknown as SupabaseClient, asked }
}

describe('loadStoryWords', () => {
  it('looks up base forms and returns the book forms that pass the gate', async () => {
    const { client, asked } = fakeClient(['coconut', 'machine'])
    const words = await loadStoryWords(['Ammachi picks coconuts.', 'Her machines hum.'], client)
    expect(asked.flat()).toEqual(expect.arrayContaining(['coconuts', 'coconut', 'machines', 'machine']))
    expect(words.sort()).toEqual(['coconuts', 'machines'])
  })

  it('a gated base word lets inflected guide English pass (coconuts, singular book word too)', async () => {
    const g = { island: 1, moments: { open: { en: 'How many coconuts?' }, point: { en: 'One coconut.' } } } as unknown as PlayGuidePack
    for (const page of ['She has coconuts.', 'She has a coconut.']) {
      const { client } = fakeClient(['coconut'])
      const story = await loadStoryWords([page], client)
      expect(islandEnglishCheck(g, [page], story).blocking).toEqual([])
    }
  })

  it('without storyWords the same guide is blocked as story_word_ungated (the old caller bug)', () => {
    const g = { island: 1, moments: { open: { en: 'How many coconuts?' } } } as unknown as PlayGuidePack
    expect(islandEnglishCheck(g, ['She has coconuts.']).blocking).toEqual(['story_word_ungated:coconuts'])
  })

  it('a book word missing from the gate stays blocked', async () => {
    const { client } = fakeClient([])
    const story = await loadStoryWords(['She has coconuts.'], client)
    const g = { island: 1, moments: { open: { en: 'How many coconuts?' } } } as unknown as PlayGuidePack
    expect(islandEnglishCheck(g, ['She has coconuts.'], story).blocking).toEqual(['story_word_ungated:coconuts'])
  })
})
