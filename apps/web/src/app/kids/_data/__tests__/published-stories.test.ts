// apps/web/src/app/kids/_data/__tests__/published-stories.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
const mocks = vi.hoisted(() => ({ guardian: vi.fn(), owned: vi.fn(), catalog: vi.fn(), single: vi.fn() }))
vi.mock('../profiles', () => ({ guardianClient: mocks.guardian, ownedChild: mocks.owned }))
vi.mock('@/lib/play-factory/story-publication', () => ({ listPublishedStories: mocks.catalog }))
import { authorizePlayStories, loadPublishedPlayStories, projectPublishedStory } from '../published-stories'
import { PLAY_STORIES, playStoryWordsAllowed } from '@/lib/play-content/stories'
import type { PublishedStory } from '@/lib/play-factory/story-publication'
import { projectPlayMagazine } from '../magazine'
import { KIDS_COURSES } from '../catalog'
import { CONTENT_WORDS } from '../content-words'
const child = '00000000-0000-4000-8000-000000000001'
const publication = { id: 'pip-snack', revision: 2, publicationHash: 'a'.repeat(64), briefHash: 'b'.repeat(64), title: 'Published story', scenes: Array.from({ length: 4 }, (_, index) => ({ id: `scene-${index + 1}`, x: index % 2, y: Math.floor(index / 2), description: 'Owned scene', caption: 'Bread. Cup.', words: ['bread', 'cup'] })) } satisfies PublishedStory
beforeEach(() => {
  vi.resetAllMocks()
  mocks.guardian.mockResolvedValue({ guardianId: 'guardian', db: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.single }) }) }) } })
  mocks.single.mockResolvedValue({ data: { status: 'active' }, error: null })
  mocks.owned.mockResolvedValue(undefined)
  mocks.catalog.mockResolvedValue({ stories: [], managedIds: [] })
})
describe('published learner story projection', () => {
  it('preserves unmanaged built-ins when no catalog publications exist', async () => { expect(await loadPublishedPlayStories(child)).toEqual(PLAY_STORIES) })
  it('shadows the built-in using the current published revision and closed media locator', async () => {
    mocks.catalog.mockResolvedValue({ stories: [publication], managedIds: ['pip-snack'] })
    const stories = await loadPublishedPlayStories(child), story = stories.find(item => item.id === 'pip-snack')!
    expect(stories.map(item => item.id)).toEqual(['pip-picnic', 'pip-snack'])
    expect(story.revision).toBe(2); expect(story.captionWordPlayback).toBe(false)
    expect(story.scenes.every(scene => scene.words.length === 0)).toBe(true)
    const locator = new URL(story.scenes[3].audio, 'https://example.test').searchParams
    expect(Object.fromEntries(locator)).toEqual({ childId: child, id: publication.id, revision: '2', publicationHash: publication.publicationHash, file: 'scene-4' })
    expect(story).not.toHaveProperty('briefHash'); expect(story).not.toHaveProperty('reviewerId')
  })
  it('does not resurrect legacy content when a managed publication is withdrawn', async () => {
    mocks.catalog.mockResolvedValue({ stories: [], managedIds: ['pip-snack'] })
    expect((await loadPublishedPlayStories(child)).map(story => story.id)).toEqual(['pip-picnic'])
  })
  it.each(['auth', 'ownership', 'catalog', 'status'])('fails closed on %s failure', async kind => {
    if (kind === 'auth') mocks.guardian.mockRejectedValue(new Error('sign in'))
    if (kind === 'ownership') mocks.owned.mockRejectedValue(new Error('foreign child'))
    if (kind === 'catalog') mocks.catalog.mockRejectedValue(new Error('corruption'))
    if (kind === 'status') mocks.single.mockResolvedValue({ data: { status: 'suspended' }, error: null })
    expect(await loadPublishedPlayStories(child)).toEqual([])
    if (kind !== 'catalog') expect(mocks.catalog).not.toHaveBeenCalled()
  })
  it('uses a real authenticated guardian and child ownership for authorization', async () => {
    await authorizePlayStories(child)
    expect(mocks.owned).toHaveBeenCalledWith(expect.any(Object), 'guardian', child)
  })
  it('checks every raw source word despite intentionally empty individual-word recordings', () => {
    const story = projectPublishedStory(publication, child)
    expect(playStoryWordsAllowed(story, new Set(['bread']))).toBe(false)
    expect(playStoryWordsAllowed(story, new Set(['bread', 'cup']))).toBe(true)
    expect(playStoryWordsAllowed({ ...story, sourceWords: [] }, new Set())).toBe(false)
  })
  it('projects the magazine from the same current story collection, including explicit empty state', () => {
    const books = KIDS_COURSES.flatMap(course => course.activities.flatMap(activity => activity.kind === 'book' ? [{ courseId: course.id, revision: course.revision, activity }] : []))
    const words = [...Object.values(CONTENT_WORDS), ...PLAY_STORIES.flatMap(story => story.scenes.flatMap(scene => [...scene.words]))]
    const now = new Date('2026-12-08T03:00:00Z'), stories = [projectPublishedStory(publication, child)]
    const issue = projectPlayMagazine(books, words, undefined, now, stories)
    expect(issue.available && issue.storyId).toBe(publication.id)
    const empty = projectPlayMagazine(books, words, undefined, now, [])
    expect(empty.available && empty.storyId).toBeNull()
  })
})
