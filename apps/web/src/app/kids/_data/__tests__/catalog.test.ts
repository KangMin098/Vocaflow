// apps/web/src/app/kids/_data/__tests__/catalog.test.ts
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { courseAssets, isCourseReady } from '@/components/kids/contracts'
import { KIDS_COURSES } from '../catalog'

describe('published Kids content', () => {
  it('ships reviewed source words, all five activities and nonempty prerecorded media', () => {
    const manifest = JSON.parse(readFileSync(join(process.cwd(), '../../scripts/kids/sun-moon/media.json'), 'utf8'))
    const safeWords = new Set<string>(manifest.wordReviews.filter((word: { kid_safe: boolean }) => word.kid_safe).map((word: { word: string }) => word.word))
    expect(KIDS_COURSES.length).toBeGreaterThan(0)
    for (const course of KIDS_COURSES) {
      expect(isCourseReady(course, safeWords)).toBe(true)
      for (const asset of courseAssets(course)) {
        const file = join(process.cwd(), 'public', asset)
        expect(existsSync(file), asset).toBe(true)
        const bytes = readFileSync(file)
        expect(bytes.length).toBeGreaterThan(1000)
        if (asset.endsWith('.wav')) {
          expect(bytes.subarray(0, 4).toString()).toBe('RIFF')
          expect(bytes.subarray(8, 12).toString()).toBe('WAVE')
          expect(manifest.clips.some((clip: { id: string; text: string }) => asset.endsWith(`/${clip.id}.wav`) && clip.text.length > 0)).toBe(true)
        }
      }
    }
  })
})
