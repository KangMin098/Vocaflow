// apps/web/src/lib/play-content/__tests__/content-review.test.ts
import { createHash } from 'node:crypto'
import { readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import { buildIslandOne, islandOneSpecs } from '../island-one'
import { EXPANSION_DEFINITIONS, PLAY_WORDS } from '../words'
import { PLAY_PICNIC_STORY } from '../stories'
import { KIDS_COURSES, KIDS_UNITS } from '@/app/kids/_data/catalog'
import { activityWords, courseAssets, quizAssets, isCourseReady, isQuizReady } from '@/components/kids/contracts'
import { validatePlayBundle } from '@/app/kids/_data/bundles'
const root = path.resolve(process.cwd(), '../..')
const media = JSON.parse(readFileSync(path.join(root, 'scripts/kids/expansion/media.json'), 'utf8')) as { voices: { en: string; quiz: string }; clips: { id: string; text: string; lang: string }[] }
type Artwork = { sha256: string; width: number; height: number; bytes: number }
const illustrations = JSON.parse(readFileSync(path.join(root, 'scripts/kids/expansion/illustrations.json'), 'utf8')) as { images: (Artwork & { asset: string; delivery?: Artwork })[] }
const bundle = buildIslandOne()
const specs = islandOneSpecs()
const safe = new Set(Object.keys(PLAY_WORDS)) // Authored-shape check only; actual DB kid_safe remains a separate server gate.
const clean = (s: string) => s.toLowerCase().replace(/[.?!]/g, '').trim()
describe('independent island-one content contracts (not child usability)', () => {
  it('reviews the same generated bundle bytes that will be used for the seed publication', () => {
    const persisted = JSON.parse(readFileSync(path.join(root, 'scripts/kids/expansion/island-one.bundle.json'), 'utf8').replace(/^\uFEFF/, ''))
    expect(persisted).toEqual(bundle)
  })
  it('contains exactly five V0 content positions, six units each, and 150 days', () => {
    expect(validatePlayBundle(bundle)).toBe(bundle)
    expect(bundle.islands).toHaveLength(1)
    expect(bundle.islands[0].levels).toHaveLength(5)
    expect(bundle.islands[0].levels.every(l => l.vLevel === 0 && l.unitIds.length === 6)).toBe(true)
    expect(bundle.units).toHaveLength(30); expect(bundle.courses).toHaveLength(150)
  })
  it('preserves every legacy content address, body and first twenty ordinals', () => { expect(bundle.units.slice(0, 4)).toEqual(KIDS_UNITS); expect(bundle.courses.slice(0, 20)).toEqual(KIDS_COURSES) })
  it('contains actual differentiated word contrasts rather than renamed course clones', () => {
    const signatures = specs.map(s => JSON.stringify(s.dayPlans!.map(d => d.activities.map(a => ({ kind: a.kind, words: activityWords(a).map(w => w.word) })))))
    expect(new Set(signatures).size).toBe(specs.length)
    expect(bundle.courses.every(c => isCourseReady(c, safe))).toBe(true)
    expect(bundle.quizzes.every(q => isQuizReady(q, safe))).toBe(true)
  })
  it('never has an all-middle or otherwise fixed-position new quiz', () => {
    for (const unit of bundle.units.slice(4)) {
      const quiz = bundle.quizzes.find(q => q.unitId === unit.id)!
      const positions = quiz.questions.map(q => q.choices.findIndex(w => w.word === q.answer))
      expect(new Set(positions).size, `${unit.id}: predictable correct position`).toBeGreaterThan(1)
    }
  })
  it('has exactly one keyed choice and an exact authored prompt transcript per new question', () => {
    const clips = new Map(media.clips.map(c => [c.id, c]))
    for (const quiz of bundle.quizzes.slice(4)) for (const q of quiz.questions) {
      expect(q.choices.filter(w => w.word === q.answer)).toHaveLength(1)
      const id = path.basename(q.promptAudio, '.wav')
      expect(clean(clips.get(id)?.text ?? ''), q.id).toBe(q.answer)
      expect(clips.get(id)?.lang).toBe('quiz')
    }
    expect(media.voices.en).not.toBe(media.voices.quiz)
  })
  it('does not reveal new quiz answers through prompt filenames or public named source recordings', () => {
    for (const quiz of bundle.quizzes.slice(4)) for (const question of quiz.questions) {
      const file = path.basename(question.promptAudio, '.wav')
      expect(file, question.id).not.toBe(`quiz-${question.answer}`)
      expect(file, question.id).toMatch(/^check-[a-z0-9-]+-\d+$/)
      const transcript = media.clips.find(clip => clip.id === file)
      expect(clean(transcript?.text ?? ''), question.id).toBe(question.answer)
    }
    for (const word of Object.keys(PLAY_WORDS)) expect(existsSync(path.join(root, `apps/web/public/kids/media/expansion/quiz-${word}.wav`)), `public named answer source: ${word}`).toBe(false)
  })
  it('uses genuinely different object illustrations for new-unit transfer checks', () => {
    for (const quiz of bundle.quizzes.slice(4)) for (const q of quiz.questions) for (const word of q.choices) {
      if (word.picture) expect(word.picture.src, `${q.id}:${word.word}`).not.toBe(PLAY_WORDS[word.word].picture?.src)
    }
  })
  it('has an actual nonempty local asset for every authored course and quiz reference', () => {
    const assets = new Set([...bundle.courses.flatMap(courseAssets), ...bundle.quizzes.flatMap(quizAssets)])
    for (const asset of assets) {
      const file = path.join(root, 'apps/web/public', asset)
      expect(existsSync(file), asset).toBe(true)
      expect(readFileSync(file).length, asset).toBeGreaterThan(0)
      if (asset.endsWith('.wav')) { const header = readFileSync(file); expect(header.subarray(0, 4).toString(), asset).toBe('RIFF'); expect(header.subarray(8, 12).toString(), asset).toBe('WAVE') }
    }
  })
  it('matches delivered illustration hashes and preserves original resolution requirements', () => {
    expect(illustrations.images.length).toBeGreaterThanOrEqual(3)
    for (const image of illustrations.images) {
      const bytes = readFileSync(path.join(root, image.asset))
      const delivered = image.delivery ?? image
      expect(createHash('sha256').update(bytes).digest('hex'), image.asset).toBe(delivered.sha256)
      expect(bytes.length).toBe(delivered.bytes)
      if (image.delivery) {
        expect(delivered.width * image.height).toBe(delivered.height * image.width)
        expect(delivered.width).toBeGreaterThanOrEqual(768)
      }
      if (image.asset.endsWith('/story-picnic.webp')) { expect(image.width).toBeGreaterThanOrEqual(1600); expect(image.height).toBeGreaterThanOrEqual(800) }
      else { expect(image.width).toBeGreaterThan(1000); expect(image.height).toBeGreaterThan(1000) }
    }
  })
  it('uses unique in-bounds image tiles for each new primary meaning', () => {
    const addresses = EXPANSION_DEFINITIONS.map(([word]) => { const w = PLAY_WORDS[word]; expect(w.picture).toBeDefined(); expect(w.picture!.x).toBeLessThan(4); expect(w.picture!.y).toBeLessThan(4); return `${w.picture!.src}:${w.picture!.x}:${w.picture!.y}` })
    expect(new Set(addresses).size).toBe(EXPANSION_DEFINITIONS.length)
  })
  it('covers every new primary word with an exact training transcript', () => {
    for (const [word] of EXPANSION_DEFINITIONS) {
      const clip = media.clips.find(c => c.id === word)
      expect(clean(clip?.text ?? ''), `missing training transcript: ${word}`).toBe(word)
      expect(clip?.lang).toBe('en')
    }
  })
  it('speaks the exact pair displayed on each new picture-book page', () => {
    for (const course of bundle.courses.slice(20)) for (const activity of course.activities) if (activity.kind === 'book') for (const page of activity.pages) {
      const clip = media.clips.find(c => c.id === path.basename(page.audio, '.wav'))
      expect(clean(clip?.text ?? ''), `${course.id}:${page.audio}`).toBe(page.words.map(w => w.word).join(' '))
    }
  })
  it('uses neutral or matching authored book art rather than unrelated legacy sky-things art', () => {
    for (const course of bundle.courses.slice(20)) for (const activity of course.activities) if (activity.kind === 'book') for (const page of activity.pages) expect(page.image, course.id).not.toBe('/kids/media/curriculum/things.webp')
  })
  it('matches all four native story scenes to recorded narration, known V0 words and real files', () => {
    expect(PLAY_PICNIC_STORY.scenes).toHaveLength(4)
    expect(existsSync(path.join(root, 'apps/web/public', PLAY_PICNIC_STORY.image))).toBe(true)
    const introduced = new Set(bundle.units.flatMap(u => [...u.wordIds]))
    for (const scene of PLAY_PICNIC_STORY.scenes) {
      const clip = media.clips.find(c => c.id === path.basename(scene.audio, '.wav'))
      expect(clip?.text.endsWith(scene.caption), scene.id).toBe(true)
      expect(scene.words.every(word => introduced.has(word.word)), scene.id).toBe(true)
      const bytes = readFileSync(path.join(root, 'apps/web/public', scene.audio))
      expect(bytes.subarray(0, 4).toString(), scene.id).toBe('RIFF')
      expect(bytes.length, scene.id).toBeGreaterThan(1000)
    }
  })
  it('samples every preceding theme in each sixth-unit review rather than introducing unrelated new vocabulary', () => {
    for (const level of bundle.islands[0].levels) {
      const units = level.unitIds.map(id => bundle.units.find(u => u.id === id)!)
      const review = new Set(units[5].wordIds)
      for (const unit of units.slice(0, 5)) expect(unit.wordIds.some(w => review.has(w)), `${level.id}: review missing theme ${unit.id}`).toBe(true)
      const reviewOrdinal = bundle.units.findIndex(u => u.id === units[5].id)
      const previous = new Set(bundle.units.slice(0, reviewOrdinal).flatMap(u => [...u.wordIds]))
      expect(units[5].wordIds.every(w => previous.has(w)), `${level.id}: review introduces previously unseen vocabulary`).toBe(true)
    }
  })
})
