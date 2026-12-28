// apps/web/src/lib/play-content/__tests__/island2-speech-practice.test.ts
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { KidsCourse, KidsWord } from '@/components/kids/contracts'
import { island2CompletedCourses, speechPracticeActivities } from '../island2-speech-practice'

const word: KidsWord = { word: 'sun', ko: '해', kind: 'shape', value: 'sun', audio: '/kids/media/test/sun.wav', picture: { src: '/kids/media/test/words.webp', x: 0, y: 0, columns: 4, rows: 4 } }
const course: KidsCourse = { id: 'c1', revision: '2', title: 'unit', unitId: 'u1', welcomeAudio: word.audio, completeAudio: word.audio, activities: [{ id: 'a', kind: 'listen', target: word, choices: [word], instruction: 'listen', instructionAudio: word.audio }] }
const islands = [{ id: 'letter-island', levels: [{ unitIds: ['u1'] }] }, { id: 'other', levels: [{ unitIds: ['u2'] }] }]

describe('island 2 speaking practice eligibility', () => {
  it('requires completion in the island and the exact published course revision', () => {
    const courses = [course, { ...course, id: 'c2' }, { ...course, id: 'c3', unitId: 'u2' }, { ...course, id: 'c4' }]
    const progress = [{ course_id: 'c1', revision: '2', completed_at: '2026-01-01' }, { course_id: 'c2', revision: '1', completed_at: '2026-01-01' }, { course_id: 'c3', revision: '2', completed_at: '2026-01-01' }, { course_id: 'c4', revision: '2', completed_at: null }]
    expect(island2CompletedCourses(islands, courses, progress)).toEqual([{ id: 'c1', revision: '2' }])
    expect(island2CompletedCourses([], courses, progress)).toEqual([])
  })
  it('builds only local illustrated words and never marks a practice result as evidence', () => {
    const missing = { ...word, word: 'cat', picture: undefined }
    const remote = { ...word, word: 'dog', audio: 'https://example.org/dog.wav' }
    const input: KidsCourse = { ...course, activities: [{ id: 'p', kind: 'picture-card', words: [word, word, missing, remote], instruction: 'see', instructionAudio: word.audio }] }
    expect(speechPracticeActivities(input, [{ id: 'c1', revision: '1' }])).toEqual([])
    expect(speechPracticeActivities(input, [{ id: 'c1', revision: '2' }])).toEqual([{ id: 'speak-practice:c1:sun', kind: 'say-picture', target: word, instruction: 'Look and say.', instructionAudio: '' }])
    expect(speechPracticeActivities({ ...input, id: 'x'.repeat(120) }, [{ id: 'x'.repeat(120), revision: '2' }])).toEqual([])
  })
  it('offers practice from each completed course in the actual island 2 candidate', () => {
    const candidate = JSON.parse(readFileSync(resolve(process.cwd(), '../../scripts/play/bundle/dev-channel/letter-island-release.sense-fix.manifest.json'), 'utf8')) as { islands: typeof islands; courses: KidsCourse[] }
    const units = new Set(candidate.islands.find(island => island.id === 'letter-island')!.levels.flatMap(level => level.unitIds))
    const courses = candidate.courses.filter(item => item.unitId && units.has(item.unitId))
    expect(courses).toHaveLength(150)
    const progress = courses.map(item => ({ course_id: item.id, revision: item.revision, completed_at: '2026-01-01' }))
    const eligible = island2CompletedCourses(candidate.islands, courses, progress)
    expect(eligible).toHaveLength(150)
    for (const item of courses) {
      const exercises = speechPracticeActivities(item, eligible)
      expect(exercises.length, item.id).toBeGreaterThan(0)
      expect(exercises.every(activity => activity.kind === 'say-picture' && activity.instructionAudio === '')).toBe(true)
    }
  })
})
