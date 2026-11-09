// apps/web/src/hooks/__tests__/useTexts-resume-extracted.test.ts
// 허브 「이어 학습」(workspaceHref → nextTextId)의 재개 대상 — 단어 추출(extracted)은 독서 완료가 아니라 읽던 장이다.
//   lib/library/resume-queries(81426fb76) · complete-chapter(54efd183a) · scriptquiz(9e8901a1e)와 같은 우선순위:
//   읽던 장(in_progress · extracted, 가장 낮은 chapter_idx) → not_started → 모두 완료면 첫 장. 판정은 reading-lifecycle 정본을 쓴다.
//   전에는 status === 'in_progress' 만 봐서 추출된 장을 건너뛰고 다음 not_started 장으로 보냈다(허브 링크만 다른 화면과 어긋남).
import { beforeEach, describe, expect, it, vi } from 'vitest'

const order = vi.hoisted(() => vi.fn())
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ from: () => ({ select: () => ({ eq: () => ({ order }) }) }) }) }))
import { fetchTexts } from '../useTexts'

const BOOK = { id: 'b1', title: 'Synthetic Book', author: 'A. Writer', cefr_level: 'B1', cefr_band: 'B1', book_v_level: 5, chapter_count: 3, cover_from: null, cover_to: null, lexical_coverage: null, cover_image_url: null, is_picture_book: false }
const ch = (id: string, idx: number, status: string | null, progress = 0, extra: Record<string, unknown> = {}) => ({
  id, user_id: 'u1', title: 'Synthetic Book', author: 'A. Writer', cefr_level: 'B1', content: 'one two three', status, progress_percent: progress,
  chapter_idx: idx, chapter_title: `Ch ${idx}`, library_book_id: 'b1', user_book_group_id: null, source: 'library', source_url: null,
  created_at: '2026-11-01T00:00:00Z', last_opened: null, is_bookmarked: false, cover_from: null, cover_to: null, library_books: BOOK, ...extra,
})

beforeEach(() => order.mockReset())

describe('My Library resume target treats extracted chapters as reading in progress', () => {
  it('extracted 장이 있으면 그 장이 이어 학습 대상이다(다음 not_started 장이 아니다)', async () => {
    order.mockResolvedValue({ data: [ch('t1', 1, 'completed', 100), ch('t2', 2, 'extracted'), ch('t3', 3, 'not_started')], error: null })
    const [book] = await fetchTexts('u1')
    expect(book?.nextTextId).toBe('t2')
    expect(book?.readingLifecycle).toBe('in_progress')
  })

  it('읽던 장이 여럿이면 가장 낮은 chapter_idx — 행 순서와 무관', async () => {
    order.mockResolvedValue({ data: [ch('t3', 3, 'in_progress'), ch('t2', 2, 'extracted'), ch('t1', 1, 'completed', 100)], error: null })
    const [book] = await fetchTexts('u1')
    expect(book?.nextTextId).toBe('t2')
  })

  it('in_progress → not_started → 첫 장 순서는 그대로(회귀)', async () => {
    order.mockResolvedValue({ data: [ch('t1', 1, 'completed', 100), ch('t2', 2, 'in_progress'), ch('t3', 3, 'not_started')], error: null })
    expect((await fetchTexts('u1'))[0]?.nextTextId).toBe('t2')
    order.mockResolvedValue({ data: [ch('t1', 1, 'completed', 100), ch('t2', 2, null), ch('t3', 3, 'not_started')], error: null })
    expect((await fetchTexts('u1'))[0]?.nextTextId).toBe('t2')
    order.mockResolvedValue({ data: [ch('t1', 1, 'completed', 100), ch('t2', 2, 'completed', 100)], error: null })
    expect((await fetchTexts('u1'))[0]?.nextTextId).toBe('t1')
  })

  it('내 책 그룹(user_book_group_id)도 같은 규칙', async () => {
    const group = (id: string, idx: number, status: string, progress = 0) => ch(id, idx, status, progress, { library_book_id: null, user_book_group_id: 'g1', library_books: null })
    order.mockResolvedValue({ data: [group('g-1', 1, 'completed', 100), group('g-2', 2, 'extracted'), group('g-3', 3, 'not_started')], error: null })
    const [book] = await fetchTexts('u1')
    expect(book?.userBookGroupId).toBe('g1')
    expect(book?.nextTextId).toBe('g-2')
  })
})
