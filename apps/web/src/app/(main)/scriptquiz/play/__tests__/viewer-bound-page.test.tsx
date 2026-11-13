// apps/web/src/app/(main)/scriptquiz/play/__tests__/viewer-bound-page.test.tsx
import { isValidElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ getUser: vi.fn(), createClient: vi.fn(), chapter: vi.fn(), text: vi.fn(), passage: vi.fn() }))
vi.mock('@/lib/supabase/server', () => ({ createClient: mocks.createClient }))
vi.mock('@/lib/scriptquiz/questions', () => ({ fetchChapterQuizSession: mocks.chapter, fetchQuizSession: mocks.text }))
vi.mock('@/lib/scriptquiz/own-passage', async () => ({ ...await vi.importActual<typeof import('@/lib/scriptquiz/own-passage')>('@/lib/scriptquiz/own-passage'), readOwnPassage: mocks.passage }))
vi.mock('@/components/game/scriptquiz/ScriptQuiz', () => ({ ScriptQuiz: () => null }))
vi.mock('@/components/layout/ResourceContext', () => ({ ResourceContext: () => null }))
vi.mock('@/lib/scriptquiz/reader-anchor-context', () => ({ EvidenceReaderProvider: () => null }))
vi.mock('@/lib/library/content-storage', () => ({ getChapterContent: vi.fn() }))
import Page from '../page'
import { ScriptQuiz } from '@/components/game/scriptquiz/ScriptQuiz'
const textId = '11111111-1111-4111-8111-111111111111', bookId = '22222222-2222-4222-8222-222222222222'
function find(node: ReactNode): Record<string, unknown> | undefined {
  if (Array.isArray(node)) return node.map(find).find(Boolean)
  if (!isValidElement<{ children?: ReactNode }>(node)) return undefined
  if (node.type === ScriptQuiz) return node.props as Record<string, unknown>
  return find(node.props.children)
}
beforeEach(() => {
  vi.clearAllMocks(); mocks.createClient.mockResolvedValue({ auth: { getUser: mocks.getUser } })
  mocks.getUser.mockResolvedValue({ data: { user: { id: 'viewer-A' } }, error: null })
  const session = { textTitle: 'Supplied', source: { kind: 'text', textId }, questions: [] }
  mocks.text.mockResolvedValue(session); mocks.chapter.mockResolvedValue({ ...session, source: { kind: 'book', bookId, chapterIdx: 1 }, content: { type: 'book', id: bookId, chapter: 1 } })
  mocks.passage.mockImplementation(async (deps) => { expect(await deps.currentUserId()).toBe('viewer-A'); return 'Verified own passage.' })
})
describe('production ScriptQuiz page verified viewer once', () => {
  it.each([{}, { book: bookId, ch: '1' }, { text: textId }, { book: bookId, ch: '1', text: textId }])('passes verified viewer for scope %j', async (searchParams) => {
    const props = find(await Page({ searchParams })); expect(props?.viewerId).toBe('viewer-A'); expect(mocks.getUser).toHaveBeenCalledTimes(1); expect(mocks.createClient).toHaveBeenCalledTimes(1)
    if ('book' in searchParams) { expect(props?.textId).toBeUndefined(); expect((props?.session as {content?: unknown})?.content).toEqual({ type: 'book', id: bookId, chapter: 1 }) }
    if ('text' in searchParams && !('book' in searchParams)) expect(props?.textId).toBe(textId)
  })
  it('passes explicit null for confirmed anonymous sample without inventing another viewer', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null }); expect(find(await Page({}))?.viewerId).toBeNull(); expect(mocks.getUser).toHaveBeenCalledTimes(1)
  })
  it.each(['error', 'throw'])('Auth failure %s never becomes an anonymous sample', async (mode) => {
    if (mode === 'error') mocks.getUser.mockResolvedValue({ data: { user: null }, error: new Error('PRIVATE_AUTH_ERROR') }); else mocks.getUser.mockRejectedValue(new Error('PRIVATE_AUTH_ERROR'))
    const tree = await Page({}); expect(find(tree)).toBeUndefined(); const html = renderToStaticMarkup(tree); expect(html).toContain('로그인 상태를 확인하지 못했어요'); expect(html).not.toContain('PRIVATE_AUTH_ERROR'); expect(mocks.chapter).not.toHaveBeenCalled(); expect(mocks.text).not.toHaveBeenCalled()
  })
  it('anonymous personal scope stays empty instead of silently using sample', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null }); expect(find(await Page({ searchParams: { text: textId } }))).toBeUndefined(); expect(mocks.text).not.toHaveBeenCalled()
  })
  it('empty text quiz points back to the article practice menu instead of dead-ending (E03 #6)', async () => {
    mocks.text.mockResolvedValue(null)
    const html = renderToStaticMarkup(await Page({ searchParams: { text: textId } }))
    expect(html).toContain('이 글에는 아직 퀴즈가 없어요'); expect(html).toContain('다른 활동으로 이 글의 단어를 연습')
    expect(html).toContain(`href="/text/${textId}"`); expect(html).toContain('읽던 글에서 다른 연습 고르기')
  })
})
