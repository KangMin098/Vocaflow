// apps/web/src/lib/play-content/__tests__/letter-island-audio.test.ts
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { letterIslandAudioManifest } from '../letter-island'

// letterIslandAudioManifest() lists every referenced letter-island wav (present or not), so the check is file-by-file.
const publicFile = (url: string) => join(process.cwd(), 'public', url.replace(/^\//, ''))
const clips = letterIslandAudioManifest()

describe('글자 섬 음성 파일', () => {
  it('lists every clip once with a transcript', () => {
    expect(clips.length).toBeGreaterThan(0)
    expect(new Set(clips.map((clip) => clip.path)).size).toBe(clips.length)
    for (const clip of clips) expect(clip.text.trim().length, clip.id).toBeGreaterThan(0)
  })

  it('has a non-trivial wav on disk for every manifest entry', () => {
    for (const clip of clips) {
      const file = publicFile(clip.path)
      expect(existsSync(file), clip.path).toBe(true)
      expect(statSync(file).size, clip.path).toBeGreaterThan(1000)
    }
  })

  it('matches the exported generator manifest (scripts/kids/letter-island/media.json)', () => {
    const exported = JSON.parse(readFileSync(join(process.cwd(), '..', '..', 'scripts', 'kids', 'letter-island', 'media.json'), 'utf8')) as { clips: typeof clips }
    const byId = (list: typeof clips) => [...list].sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0))
    expect(byId(exported.clips)).toEqual(byId(clips))
  })
})
