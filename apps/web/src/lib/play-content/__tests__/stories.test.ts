// apps/web/src/lib/play-content/__tests__/stories.test.ts
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { PLAY_STORIES, PLAY_SNACK_STORY } from '../stories'
import { validatePlayBundle } from '@/app/kids/_data/bundles'
const root = path.resolve(process.cwd(), '../..')
const read = (file: string) => readFileSync(path.join(root, file))
const hash = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
const media = JSON.parse(read('scripts/kids/expansion/media.json').toString()) as { clips: { id: string; text: string; lang: string }[] }
const hashes = JSON.parse(read('scripts/kids/expansion/audio-hashes.json').toString()) as { clips: { asset: string; sha256: string }[] }
const bundle = validatePlayBundle(JSON.parse(read('scripts/kids/expansion/island-one.bundle.json').toString()))
describe('original reviewed picture narratives', () => {
  it('preserves the picnic and adds one distinct four-scene story from source words', () => {
    expect(PLAY_STORIES.map(story => story.id)).toEqual(['pip-picnic','pip-snack'])
    const source = new Set(bundle.units.flatMap(unit => [...unit.wordIds]))
    for (const story of PLAY_STORIES) {
      expect(story.scenes).toHaveLength(4)
      expect(new Set(story.scenes.map(scene => `${scene.x}:${scene.y}`)).size).toBe(4)
      for (const scene of story.scenes) {
        expect(scene.x).toBeGreaterThanOrEqual(0); expect(scene.x).toBeLessThan(2)
        expect(scene.y).toBeGreaterThanOrEqual(0); expect(scene.y).toBeLessThan(2)
        expect(scene.words.every(word => source.has(word.word))).toBe(true)
        const clip = media.clips.find(clip => `${clip.id}.wav` === path.basename(scene.audio))!
        expect(clip.lang).toBe(story.id === 'pip-snack' ? 'en' : 'ko'); expect(clip.text.endsWith(scene.caption)).toBe(true)
        expect(scene.caption.toLowerCase().replace(/[.]/g, '').trim()).toBe(scene.words.map(word => word.word).join(' '))
        const bytes = read(`apps/web/public${scene.audio}`)
        expect(bytes.subarray(0,4).toString()).toBe('RIFF'); expect(bytes.subarray(8,12).toString()).toBe('WAVE')
        expect(bytes.length).toBeGreaterThan(1000)
        expect(hash(bytes)).toBe(hashes.clips.find(clip => clip.asset === scene.audio)?.sha256)
      }
    }
  })
  it('records the generated image, prompt and reference without changing original art', () => {
    const record = JSON.parse(read('scripts/kids/expansion/story-snack-v1.production.json').toString())
    expect(record.storyId).toBe(PLAY_SNACK_STORY.id)
    expect(record.width).toBe(record.height * 2)
    expect(record.width).toBeGreaterThanOrEqual(1600)
    expect(hash(read(record.asset))).toBe(record.imageSha256)
    expect(hash(read(record.promptFile))).toBe(record.promptSha256)
    expect(hash(read(record.referenceAsset))).toBe(record.referenceSha256)
    expect(PLAY_SNACK_STORY.scenes.every(scene => scene.motion === 'none')).toBe(true)
  })
  it('binds independent scene review to the actual prompt, image and all four WAV files', () => {
    const production = JSON.parse(read('scripts/kids/expansion/story-snack-v1.production.json').toString())
    const review = JSON.parse(read('scripts/kids/expansion/story-snack-v1.review.json').toString())
    expect(review.kind).toBe('ai_review'); expect(review.producerId).not.toBe(review.reviewerId)
    expect(review.storyId).toBe(PLAY_SNACK_STORY.id); expect(review.imageSha256).toBe(production.imageSha256)
    expect(review.promptSha256).toBe(production.promptSha256)
    expect(Object.values(review.checks).every(value => value === true)).toBe(true)
    expect(review.clips).toHaveLength(4)
    for (const clip of review.clips) expect(hash(read(`apps/web/public/kids/media/expansion/${clip.asset}`))).toBe(clip.sha256)
    expect(review.notes.join(' ')).not.toMatch(/\?{3,}|\uFFFD/)
  })
})
