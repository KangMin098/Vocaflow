// apps/web/src/lib/play-world/friends/__tests__/island-travel.test.ts
import { afterEach, describe, expect, it, vi } from 'vitest'
import { islandTravel } from '../island-travel'
import { scenesToShow, sceneMediaAhead } from '../scenes'

const origin = 'https://play.example.test'
const clips = (level: number, seen: string[] = []) =>
  scenesToShow(level, seen).filter(s => s.id.endsWith('-film'))

describe('island completion and crossing', () => {
  afterEach(() => { vi.unstubAllEnvs() })

  it('adds a closing film and a crossing at each boundary except the final one', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', origin + '/')
    for (let i = 1; i <= 6; i++) {
      const ids = [`i${i}-close-film`]
      if (i < 6) ids.push(`i${i}-sail-film`)
      const done = i * 5
      expect(clips(done - 1)).toEqual([])
      expect(clips(done).map(s => s.id)).toEqual(ids)
      expect(clips(done, [ids[0]]).map(s => s.id)).toEqual(ids.slice(1))
      expect(clips(done, ids)).toEqual([])
      const closing = clips(done)[0]
      const queue = scenesToShow(done, [])
      const firstNext = queue.findIndex(s => s.kind === 'island-open')
      if (firstNext >= 0) expect(queue.slice(firstNext - ids.length, firstNext).map(s => s.id)).toEqual(ids)
      expect(closing.media?.video).toBe(`${origin}/storage/v1/object/public/play-story-anim/island-close/v1/isl${i}.mp4`)
      expect(closing.media?.still).toContain(`book-reader-assets/play-motion/v1/island-close/isl${i}.jpg`)
      if (i < 6) {
        expect(clips(done)[1].media?.video).toContain(`play-story-anim/island-sail/v1/sail${i}.mp4`)
        expect(clips(done)[1].media?.still).toContain(`book-reader-assets/play-motion/v1/island-sail/sail${i}.jpg`)
      }
      for (const film of clips(done)) expect(sceneMediaAhead(done - 1)).toContain(film.media?.still)
    }
  })

  it('leaves custom lists and unavailable storage alone', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '')
    expect(clips(5)).toEqual([])
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', origin)
    for (const n of [0, 7, 1.5, NaN]) expect(islandTravel(n)).toEqual([])
    expect(scenesToShow(5, [], [])).toEqual([])
    expect(sceneMediaAhead(5, [])).toEqual([])
  })
})
