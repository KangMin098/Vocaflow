// apps/web/src/app/kids/_data/__tests__/media.test.ts
import { describe, expect, it } from 'vitest'
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { KIDS_COURSES } from '../catalog'
import { KIDS_UNIT_QUIZZES } from '../quiz-catalog'
import { courseAssets, quizAssets } from '@/components/kids/contracts'
import { TRACE_GUIDES } from '@/components/kids/trace-guides'
import { vi } from 'vitest'
vi.mock('server-only', () => ({}))

describe('reviewed local Kids curriculum media', () => {
  it('has unique clip ids so a book instruction cannot replace the English word book', () => {
    const manifest = JSON.parse(readFileSync(resolve(process.cwd(), '../../scripts/kids/curriculum/media.json'), 'utf8')) as { clips: { id: string; lang: string; text: string }[] }
    expect(new Set(manifest.clips.map(clip => clip.id)).size).toBe(manifest.clips.length)
    expect(manifest.clips.find(clip => clip.id === 'book')).toMatchObject({ lang: 'en', text: 'book.' })
    expect(manifest.clips.find(clip => clip.id === 'guide-book')?.lang).toBe('ko')
  })
  it('has every published asset and authored trace path, with opaque quiz prompt paths', () => {
    for (const course of KIDS_COURSES) {
      for (const asset of courseAssets(course)) expect(existsSync(resolve(process.cwd(), 'public', `.${asset}`)), asset).toBe(true)
      for (const activity of course.activities) if (activity.kind === 'trace') expect(TRACE_GUIDES[activity.letter], activity.letter).toBeDefined()
    }
    for (const quiz of KIDS_UNIT_QUIZZES) {
      for (const asset of quizAssets(quiz)) expect(existsSync(resolve(process.cwd(), 'public', `.${asset}`)), asset).toBe(true)
      for (const question of quiz.questions) {
        expect(question.promptAudio).not.toContain(`quiz-${question.answer}.wav`)
        expect(existsSync(resolve(process.cwd(), 'public/kids/media/curriculum', `quiz-${question.answer}.wav`))).toBe(false)
      }
    }
  })
})
