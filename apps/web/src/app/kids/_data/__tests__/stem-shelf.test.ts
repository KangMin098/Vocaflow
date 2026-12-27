// apps/web/src/app/kids/_data/__tests__/stem-shelf.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import trial from '@/lib/play-factory/__fixtures__/handoff/exploration-unit.json'
import reading from '@/lib/play-factory/__fixtures__/handoff/find-count.json'
import { finishStemTrial, loadGuideBooksFor } from '../guide-actions'

const { save, context, owner, admin, learned } = vi.hoisted(() => ({
  save: vi.fn(), context: vi.fn(), owner: vi.fn(), admin: vi.fn(), learned: vi.fn(),
}))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: admin }))
vi.mock('../profiles', () => ({
  UUID: /^[a-f0-9-]{36}$/, guardianClient: async () => ({ db: {}, guardianId: 'guardian' }), ownedChild: owner,
}))
vi.mock('../guide-moments-store', () => ({ guideMomentsStore: () => ({ save }) }))
vi.mock('../curriculum-server', () => ({ kidsCurriculumContext: context }))
// 6차 이끎 책장 거르기: 섬 1~2 읽어 주기는 배운 낱말 바닥(80%)을 지난 책만 — 시험 책의 쪽 글은 「Water.」.
vi.mock('../today-book-server', () => ({ learnedWordsOf: learned }))

const child = '00000000-0000-4000-8000-000000000099'
const unit = trial.curation_metadata.play_stem_unit
const response = { revision: 3, wonder: 9, find: [13, 17, 18], really: [18], writing: unit.steps.say_write.options }
const islands = Array.from({ length: 6 }, (_, i) => ({ levels: [{ unitIds: [`u${i + 1}`] }] }))
const at = (unitId: string | null) => ({ state: { unitId }, catalog: { islands } })

beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'development')
  vi.stubEnv('PLAY_DEV_GUIDE_CHILD_IDS', child)
  context.mockResolvedValue(at('u6'))
  learned.mockResolvedValue(['water'])
  const row = { book_id: trial.bookId, status: 'draft', revision: 2,
    elements: { level: 1, release: 'dev', guide: reading.elements.guide } }
  const book = { id: trial.bookId, title: 'Pilot', stem: unit,
    illustrations: Array.from({ length: 18 }, (_, i) => ({ url: `/page-${i}.jpg`, alt: 'Water.' })) }
  admin.mockReturnValue({ from: (table: string) => {
    const query = {
      select: () => query, order: () => query, not: () => query,
      in: () => table === 'library_books' ? { data: [book] } : query,
      range: async () => ({ data: [row] }),
    }
    return query
  } })
})
afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks() })

describe('탐험은 책의 일반 읽기 단계와 별개로 현재 학습자 섬에 맞춘다', () => {
  it('opens the higher-level trial without changing the original reading or sending answers', async () => {
    const [book] = await loadGuideBooksFor(child)
    expect(book.guide?.island).toBe(1)
    expect(book.exploration?.island).toBe(6)
    expect(JSON.stringify(book.exploration)).not.toMatch(/answer|pages|reviews|parent/)
    await expect(finishStemTrial(child, trial.bookId, response)).resolves.toEqual({
      findCorrect: true, reallyCorrect: true, writingMatched: true,
      evidence: { find: unit.steps.find_out.pages, really: unit.steps.really.pages },
    })
    expect(save).toHaveBeenCalledOnce()
    expect(save.mock.calls[0][0].moments.exploration).toMatchObject({ writingMatched: true })
  })
  it('rechecks curriculum before saving and preserves ordinary books if the island cannot be resolved', async () => {
    expect((await loadGuideBooksFor(child))[0].exploration).toBeDefined()
    for (const id of ['u1', 'u4', null, 'unknown']) {
      context.mockResolvedValue(at(id))
      const [book] = await loadGuideBooksFor(child)
      expect(book.guide).toBeTruthy()
      expect(book.exploration).toBeUndefined()
      await expect(finishStemTrial(child, trial.bookId, response)).rejects.toThrow()
    }
    // 7차: 교육과정을 못 읽으면 섬 1·배운 낱말 없음으로 보고 거른다 — 맞는지 모르는 새 책은 내지 않는다.
    context.mockRejectedValue(new Error('offline'))
    expect(await loadGuideBooksFor(child)).toEqual([])
    expect(save).not.toHaveBeenCalled()
  })
  it('섬 1 아이에게는 배운 낱말 80% 미만인 새 이끎 책을 내지 않는다(6차)', async () => {
    context.mockResolvedValue(at('u1'))
    learned.mockResolvedValue([])
    expect(await loadGuideBooksFor(child)).toEqual([])
    learned.mockResolvedValue(['water'])
    expect((await loadGuideBooksFor(child)).map(book => book.id)).toEqual([trial.bookId])
  })
  it('requires ownership and the existing development branch before any trial lookup', async () => {
    owner.mockRejectedValueOnce(new Error('denied'))
    await expect(loadGuideBooksFor(child)).rejects.toThrow('denied')
    expect(admin).not.toHaveBeenCalled()
    vi.stubEnv('NODE_ENV', 'production')
    expect(await loadGuideBooksFor(child)).toEqual([])
    vi.stubEnv('NODE_ENV', 'development')
    vi.stubEnv('PLAY_DEV_GUIDE_CHILD_IDS', '')
    expect(await loadGuideBooksFor(child)).toEqual([])
    await expect(finishStemTrial(child, trial.bookId, response)).rejects.toThrow()
    expect(context).not.toHaveBeenCalled()
    expect(save).not.toHaveBeenCalled()
  })
})

it('reports failed shelf queries without exposing database details', async () => {
  const query = {
    select: () => query, in: () => query, order: () => query,
    range: async () => ({ data: null, error: { message: 'internal failure' } }),
  }
  admin.mockReturnValue({ from: () => query })
  await expect(loadGuideBooksFor(child)).rejects.toThrow('책장을 불러오지 못했어요.')
})
