// apps/web/src/lib/play-content/__tests__/guardian-preview.test.ts
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { projectGuardianPreview } from '../guardian-preview'
import type { PlayCatalog } from '@/app/kids/_data/bundles'

const catalog = JSON.parse(readFileSync(resolve(process.cwd(), '../../scripts/kids/expansion/island-one.bundle.json'), 'utf8')) as PlayCatalog
describe('answer-free guardian preview projection', () => {
  it('derives all five published bundles and thirty units with real course and word counts', () => {
    const preview = projectGuardianPreview(catalog)
    expect(preview[0].levels).toHaveLength(5)
    expect(preview.flatMap(island => island.levels.flatMap(level => level.units))).toHaveLength(30)
    const unit = preview[0].levels.flatMap(level => level.units).find(item => item.id === 'my-room')!
    expect(unit.courseCount).toBe(5); expect(unit.words.length).toBeGreaterThan(0)
    expect(new Set(unit.words.map(word => word.word)).size).toBe(unit.words.length)
    expect(unit.books.every(book => book.pageCount > 0)).toBe(true)
    const serialized = JSON.stringify(preview)
    for (const key of ['"answer"', '"choices"', '"promptAudio"', '"quizzes"', '"instructionAudio"']) expect(serialized).not.toContain(key)
  })
  it('does not list a book without an explicit kids age classification', () => {
    const changed = structuredClone(catalog)
    for (const course of changed.courses) for (const activity of course.activities) if (activity.kind === 'book') delete activity.ageBand
    expect(projectGuardianPreview(changed).flatMap(island => island.levels.flatMap(level => level.units.flatMap(unit => unit.books)))).toEqual([])
  })
})
