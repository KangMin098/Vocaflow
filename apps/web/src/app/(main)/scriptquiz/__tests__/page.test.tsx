// apps/web/src/app/(main)/scriptquiz/__tests__/page.test.tsx
// ScriptQuiz 진입면 서버 페이지 읽기 상태 — 대기열 · 카탈로그 · 인증 조회가 실패하면
// 「읽은 챕터가 없어요」 · 「준비된 퀴즈가 없어요」 · 샘플 체험으로 말하지 않는다.
// Supabase 클라이언트 · 대기열 · 카탈로그 로더는 이중(double)이다 — 실제 Auth · DB 요청 0.
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { QuizQueue } from '@/lib/scriptquiz/queue'

const st: {
  user: { id: string } | null
  authErr: { name: string; message: string } | null
  authThrows: boolean
  queue: QuizQueue | Error
  catalog: unknown[] | Error
  queueCalls: (string | null)[]
} = { user: null, authErr: null, authThrows: false, queue: { books: [], next: null, unconfirmed: 0, readTotal: 0 }, catalog: [], queueCalls: [] }

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => {
        if (st.authThrows) throw new Error('auth down')
        return { data: { user: st.user }, error: st.authErr }
      },
    },
  }),
}))
vi.mock('@/lib/scriptquiz/queue', () => ({
  fetchScriptQuizQueue: async (_c: unknown, userId: string | null) => {
    st.queueCalls.push(userId)
    if (st.queue instanceof Error) throw st.queue
    return st.queue
  },
}))
vi.mock('@/lib/scriptquiz/questions', () => ({
  fetchChapterQuizCatalog: async () => {
    if (st.catalog instanceof Error) throw st.catalog
    return st.catalog
  },
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {}, push: () => {} }) }))

import ScriptQuizHubPage from '../page'

const EMPTY: QuizQueue = { books: [], next: null, unconfirmed: 0, readTotal: 0 }
const CH = { chapterIdx: 2, chapterTitle: 'Chapter 2', questionCount: 8, readAt: '2026-10-20T00:00:00Z', attemptedAt: null, lastAccuracy: null }
const POPULATED: QuizQueue = {
  books: [{ bookId: 'book-1', bookTitle: 'Pride and Prejudice', bookVLevel: 8, readChapters: [CH], confirmed: 0, nextToRead: null, unreadHidden: 3 }],
  next: { bookId: 'book-1', bookTitle: 'Pride and Prejudice', chapter: CH },
  unconfirmed: 1,
  readTotal: 1,
}
const FAILED = '확인 대기열을 불러오지 못했어요'
const FALSE_EMPTY = ['아직 읽은 챕터가 없어요', '준비된 챕터 퀴즈가 없어요', '읽은 챕터를 다 확인했어요', '샘플 체험', '/scriptquiz/play']
const render = async () => renderToStaticMarkup(await ScriptQuizHubPage())

beforeEach(() => {
  st.user = { id: 'user-a' }
  st.authErr = null
  st.authThrows = false
  st.queue = EMPTY
  st.catalog = [{ bookId: 'book-1' }]
  st.queueCalls = []
})

function expectFailure(html: string) {
  expect(html).toContain(FAILED)
  expect(html).toContain('다시 불러오기')
  expect(html).toContain('href="/library/books"')
  for (const s of FALSE_EMPTY) expect(html).not.toContain(s)
  expect(html).not.toContain('Pride and Prejudice')
  expect(html).not.toContain('읽은 1챕터')
}

describe('ScriptQuiz 진입면 읽기 상태', () => {
  it('대기열만 실패 → 읽기 실패(빈 상태 · 샘플 아님)', async () => {
    st.queue = new Error('pagedSelect failed')
    expectFailure(await render())
  })

  it('카탈로그만 실패 → 성공한 대기열을 완전한 것처럼 보이지 않는다', async () => {
    st.queue = POPULATED
    st.catalog = new Error('rpc failed')
    expectFailure(await render())
  })

  it('getUser 오류 · throw → 읽기 실패, 다른 사람(null)로 조회하지 않는다', async () => {
    st.user = null
    st.authErr = { name: 'AuthRetryableFetchError', message: 'fetch failed' }
    expectFailure(await render())
    st.authErr = null
    st.authThrows = true
    expectFailure(await render())
    expect(st.queueCalls).toEqual([])
  })

  it('비로그인(세션 없음)은 기존 공개 흐름 그대로', async () => {
    st.user = null
    st.authErr = { name: 'AuthSessionMissingError', message: 'Auth session missing!' }
    const html = await render()
    expect(html).not.toContain(FAILED)
    expect(html).toContain('아직 읽은 챕터가 없어요')
    expect(st.queueCalls).toEqual([null])
  })

  it('진짜 빈 대기열(카탈로그 있음)은 기존 빈 상태', async () => {
    const html = await render()
    expect(html).not.toContain(FAILED)
    expect(html).toContain('아직 읽은 챕터가 없어요')
    expect(st.queueCalls).toEqual(['user-a'])
  })

  it('카탈로그가 정말 없으면 기존 샘플 안내', async () => {
    st.catalog = []
    const html = await render()
    expect(html).not.toContain(FAILED)
    expect(html).toContain('준비된 챕터 퀴즈가 없어요')
    expect(html).toContain('/scriptquiz/play')
  })

  it('채워진 대기열은 그대로', async () => {
    st.queue = POPULATED
    const html = await render()
    expect(html).not.toContain(FAILED)
    expect(html).toContain('읽은 1챕터 · 확인 안 한 1개')
    expect(html).toContain('/scriptquiz/play?book=book-1&amp;ch=2')
  })
})
