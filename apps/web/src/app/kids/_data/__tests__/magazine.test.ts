// apps/web/src/app/kids/_data/__tests__/magazine.test.ts
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { projectPlayMagazine } from '../magazine'
import { KIDS_COURSES } from '../catalog'
import { CONTENT_WORDS } from '../content-words'
import { PLAY_PICNIC_STORY, PLAY_STORIES } from '@/lib/play-content/stories'
const books = KIDS_COURSES.flatMap(course => course.activities.flatMap(activity => activity.kind === 'book' ? [{ courseId: course.id, revision: course.revision, activity }] : []))
const words = [...Object.values(CONTENT_WORDS), ...PLAY_PICNIC_STORY.scenes.flatMap(scene => [...scene.words])]
const now = new Date('2026-12-08T03:00:00Z')
const project = (date = now) => projectPlayMagazine(books, words, { available: true, units: [] }, date)
describe('weekly selection from reviewed Play sources', () => {
  it('rotates complete reviewed stories on Monday while keeping each week stable', () => {
    const allWords = [...words, ...PLAY_STORIES.flatMap(story => story.scenes.flatMap(scene => [...scene.words]))]
    const select = (date: string, source = allWords) => projectPlayMagazine(books, source, undefined, new Date(date))
    const first = select('2026-12-08T03:00:00Z'), sunday = select('2026-12-13T14:59:59Z'), monday = select('2026-12-13T15:00:00Z')
    expect(first.available && first.storyId).toBe('pip-picnic')
    expect(sunday).toEqual(first)
    expect(monday.available && monday.storyId).toBe('pip-snack')
    const reversed = select('2026-12-08T03:00:00Z', [...allWords].reverse())
    expect(reversed.available && reversed.storyId).toBe(first.available && first.storyId)
    const beforeEpoch = select('2025-12-29T03:00:00Z')
    expect(beforeEpoch.available && beforeEpoch.storyId).toBe('pip-snack')
  })
  it('falls back only to another fully vetted story and omits the story when neither is safe', () => {
    const allWords = [...words, ...PLAY_STORIES.flatMap(story => story.scenes.flatMap(scene => [...scene.words]))]
    const missingBread = projectPlayMagazine(books, allWords.filter(word => word.word !== 'bread'), undefined, new Date('2026-12-14T03:00:00Z'))
    expect(missingBread.available && missingBread.storyId).toBe('pip-picnic')
    const missingFamily = projectPlayMagazine(books, allWords.filter(word => word.word !== 'family'), undefined, now)
    expect(missingFamily.available && missingFamily.storyId).toBeNull()
    expect(missingFamily.available && missingFamily.story).toBe(false)
  })
  it('selects two distinct existing books and reviewed chant words without changing source data', () => {
    const before = JSON.stringify(books), issue = project()
    expect(issue.available).toBe(true); if (!issue.available) return
    expect(issue.books).toHaveLength(2); expect(new Set(issue.books.map(book => book.courseId)).size).toBe(2)
    expect(issue.words.length).toBeGreaterThanOrEqual(2); expect(issue.words.every(word => words.some(item => item.word === word.word))).toBe(true)
    expect(issue.story).toBe(true); expect(issue.from).toBe('2026-12-07'); expect(issue.to).toBe('2026-12-13')
    expect(JSON.stringify(books)).toBe(before); expect(issue).not.toHaveProperty('mastery')
  })
  it('keeps one issue throughout the KST week and changes at Monday midnight', () => {
    const sunday = project(new Date('2026-12-13T14:59:59Z')), monday = project(new Date('2026-12-13T15:00:00Z'))
    expect(sunday).toEqual(project()); expect(monday.available).toBe(true)
    if (sunday.available && monday.available) { expect(monday.from).toBe('2026-12-14'); expect(monday.id).not.toBe(sunday.id); expect(monday.theme).not.toBe(sunday.theme) }
  })
  it.each(['2027-01-01T00:00:00Z', '2025-12-31T16:00:00Z'])('handles the year boundary at %s', value => {
    const issue = project(new Date(value)); expect(issue.available).toBe(true)
    if (issue.available) { expect(issue.from).toMatch(/^202[56]-12-/); expect(Date.parse(issue.to) - Date.parse(issue.from)).toBe(6 * 86400000) }
  })
  it('deduplicates reused books before satisfying the two-book requirement', () => {
    expect(projectPlayMagazine([books[0], { ...books[0], courseId: 'copy' }], words, undefined, now)).toEqual({ available: false })
  })
  it('never fills missing books or words with unreviewed content', () => {
    expect(projectPlayMagazine([], words, undefined, now)).toEqual({ available: false })
    expect(projectPlayMagazine(books, [], undefined, now)).toEqual({ available: false })
    expect(project(new Date('invalid'))).toEqual({ available: false })
  })
  it('does not expose a story unless every story word passed the source gate', () => {
    const issue = projectPlayMagazine(books, words.filter(word => word.word !== 'family'), undefined, now)
    expect(issue.available).toBe(true); if (issue.available) expect(issue.story).toBe(false)
  })
  it('keeps unavailable and unpublished worksheets out of content references', () => {
    const unavailable = projectPlayMagazine(books, words, { available: false, units: [] }, now), preparing = project()
    expect(unavailable.available && unavailable.worksheetStatus).toBe('unavailable')
    expect(preparing.available && preparing.worksheetStatus).toBe('preparing')
    expect(preparing.available && preparing.worksheet).toBeNull()
  })
  it('uses only the worksheet loader publication result', () => {
    const issue = projectPlayMagazine(books, words, { available: true, units: [{ id: 'approved-r1', title: '하늘', unitId: 'sky', unitRevision: '1', artifactRevision: '1', pages: 2, parentGuide: [] }] }, now)
    expect(issue.available && issue.worksheet).toEqual({ id: 'approved-r1', title: '하늘' })
    expect(issue.available && issue.worksheetStatus).toBe('ready')
  })
  it('uses stable selection independent of library order', () => {
    const unique = books.filter((book, index) => books.findIndex(item => item.activity.pages[0].image === book.activity.pages[0].image) === index)
    expect(projectPlayMagazine(unique, words, undefined, now)).toEqual(projectPlayMagazine([...unique].reverse(), words, undefined, now))
  })
  it('ships four immutable native-decoded guidance files with transcript and hash evidence', () => {
    const repo = path.resolve(process.cwd(), '../..'), source = JSON.parse(readFileSync(path.join(repo, 'scripts/kids/expansion/media.json'), 'utf8'))
    const hashes = JSON.parse(readFileSync(path.join(repo, 'scripts/kids/expansion/audio-hashes.json'), 'utf8')).clips as { asset: string; sha256: string }[]
    for (const theme of ['sky', 'family', 'colors', 'nature']) {
      const id = `magazine-${theme}-v1`, asset = `/kids/media/expansion/${id}.wav`
      expect(source.clips.find((clip: { id: string }) => clip.id === id)?.text).toContain('보호자와 함께')
      const bytes = readFileSync(path.join(repo, 'apps/web/public', asset))
      expect(bytes.toString('ascii', 0, 4)).toBe('RIFF'); expect(bytes.toString('ascii', 8, 12)).toBe('WAVE'); expect(bytes.length).toBeGreaterThan(1000)
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(hashes.find(row => row.asset === asset)?.sha256)
    }
  })
})
