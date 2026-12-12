// apps/web/src/app/kids/_data/__tests__/open-videos.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ authorize: vi.fn(), list: vi.fn() }))
vi.mock('../published-stories', () => ({ authorizePlayStories: mocks.authorize }))
vi.mock('@/lib/play-video-sources/lesson-server', () => ({ listPublishedOpenVideoLessons: mocks.list }))
import { loadOpenVideoLessons } from '../open-videos'
const childId = '00000000-0000-4000-8000-000000000001'
beforeEach(() => { vi.resetAllMocks(); mocks.authorize.mockResolvedValue(undefined); mocks.list.mockResolvedValue([{ id: 'l1' }]) })
describe('open video lessons loader', () => {
  it('authorizes the guardian and child before listing lessons', async () => {
    expect(await loadOpenVideoLessons(childId)).toEqual({ status: 'ok', lessons: [{ id: 'l1' }] })
    expect(mocks.authorize).toHaveBeenCalledWith(childId)
    expect(mocks.authorize.mock.invocationCallOrder[0]).toBeLessThan(mocks.list.mock.invocationCallOrder[0])
  })
  it('returns ok with an empty list when nothing is published', async () => {
    mocks.list.mockResolvedValueOnce([])
    expect(await loadOpenVideoLessons(childId)).toEqual({ status: 'ok', lessons: [] })
  })
  it('never lists after a denied account or foreign child', async () => {
    mocks.authorize.mockRejectedValueOnce(new Error('denied'))
    expect(await loadOpenVideoLessons(childId)).toEqual({ status: 'unavailable', lessons: [] })
    expect(mocks.list).not.toHaveBeenCalled()
  })
  it('reports a database failure as unavailable instead of throwing', async () => {
    mocks.list.mockRejectedValueOnce(new Error('db down'))
    expect(await loadOpenVideoLessons(childId)).toEqual({ status: 'unavailable', lessons: [] })
  })
})
