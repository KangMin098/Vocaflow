// apps/web/src/app/(main)/wordvault/__tests__/source-study-page.test.tsx
// /wordvault/study 출처 세션 RSC + Browse 진입: 범위 · 0개 ≠ 실패 · 잘못된 주소 · 같은 목록 복귀 · 계정 guard · state: 경로 보존. DB 없음
import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import type { ComponentProps, ReactElement } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const TA = '00000000-0000-4000-8000-0000000000a1'
const SA = '00000000-0000-4000-8000-00000000000a'
const h = vi.hoisted(() => ({
  rows: [] as Array<Record<string, unknown>>,
  fail: false,
  membership: null as unknown,
  stateCalls: [] as unknown[],
  search: '',
  signedOut: false,
}))
vi.mock('next/navigation', () => ({
  redirect: (u: string) => { throw new Error(`redirect:${u}`) },
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {} }),
  useSearchParams: () => new URLSearchParams(h.search),
  usePathname: () => '/wordvault/study',
}))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: h.signedOut ? null : { id: 'u1' } } }) } }) }))
vi.mock('@/lib/wordvault/study-queries', async (orig) => ({
  ...(await orig<typeof import('@/lib/wordvault/study-queries')>()),
  fetchAllStudyVocabulariesOrdered: async () => { if (h.fail) throw new Error('read failed'); return h.rows },
  fetchStudyVocabularies: async (_s: unknown, _u: unknown, key: unknown) => { h.stateCalls.push(key); return [] },
  fetchDueFirstVocabularies: async () => { h.stateCalls.push(null); return [] },
}))
vi.mock('@/lib/wordvault/set-membership-query', () => ({ loadArticleSetMembership: async () => h.membership }))
vi.mock('@/lib/wordvault/set-membership-actions', () => ({ fetchArticleSetMembership: async () => null }))

import StudyPage from '../study/page'
import { StoryAuthSourceContext, type StoryAuthSource } from '@/components/library/story/use-story-auth-guard'
import { WordVaultBrowseClient } from '@/components/wordvault/WordVaultBrowseClient'
import { StudyDoneScreen, WordVaultStudyClient } from '@/components/wordvault/WordVaultStudyClient'
import { StoryVaultReturnBar } from '@/components/library/story/StoryVaultReturn'
import { resolveSessionReturnHref } from '@/lib/layout/session-return'
import { vocabRowToWord } from '@/lib/wordvault/browse-queries'
import { parseStudyFilter, studyReopenHref } from '@/lib/wordvault/source-study'

const knownAs = (uid: string | null): StoryAuthSource => ({ subscribe: () => () => {}, currentUserId: async () => uid, testOnlyKnownUserId: () => uid })
const render = async (sp: Record<string, string | string[]>, uid: string | null = 'u1') =>
  renderToStaticMarkup(<StoryAuthSourceContext.Provider value={knownAs(uid)}>{await StudyPage({ searchParams: sp })}</StoryAuthSourceContext.Provider>)
const row = (id: string, word: string, text_id: string | null, shared_set_id: string | null) => ({ id, word, meaning: `${word}-뜻`, example_sentence: null, pronunciation: null, pos: 'n', cefr_level: 'B1', difficulty: null, stability: null, last_review_at: null, next_review_at: null, module_history: [], review_count: 0, text_id, shared_set_id, created_at: '2026-01-01' })
const back = `/wordvault/browse?filter=text%3A${TA}&q=zzz`

beforeEach(() => {
  h.rows = [row('r1', 'canyon', 'other', null), row('r2', 'orbit', TA, null), row('r3', 'flooding', null, SA), row('r4', 'harvest', null, 'setB')]
  h.fail = false
  h.membership = null
  h.stateCalls = []
  h.search = ''
})

describe('/wordvault/study 출처 세션', () => {
  it('글 범위의 내 단어만 · 자기 평가 안내', async () => {
    const html = await render({ filter: `text:${TA}`, from: back })
    expect(html).toContain('vocab-source-study-scope')
    expect(html).toContain('orbit')
    expect(html).not.toContain('canyon')
    expect(html).toContain('스스로 매기는 연습')
  })
  it('세트 A 는 다른 세트에서 먼저 가진 정본 낱말도 포함', async () => {
    h.membership = { setId: SA, words: ['flooding', 'harvest'] }
    const html = await render({ filter: `set:${SA}` })
    expect(html).toContain('flooding')
    expect(html).toContain('내 단어 2개') // flooding(origin) + harvest(다른 세트에서 먼저 가짐)
    expect(html).toContain('1 / 2')
    expect(html).not.toContain('orbit')
  })
  it('확인된 0개 = 빈 안내 + 같은 목록 복귀', async () => {
    const html = await render({ filter: `text:${TA}`, q: 'zzz', from: back })
    expect(html).toContain('vocab-source-study-empty')
    expect(html).toContain(`href="${back.replace('&', '&amp;')}"`)
  })
  it('membership 실패 · 단어 조회 실패 = 서로 다른 실패(0개 아님)', async () => {
    h.membership = { setId: SA, error: true }
    expect(await render({ filter: `set:${SA}` })).toContain('data-reason="membership"')
    h.membership = null
    h.fail = true
    const html = await render({ filter: `text:${TA}`, from: back })
    expect(html).toContain('data-reason="load"')
    expect(html).not.toContain('vocab-source-study-empty')
  })
  it.each([['text'], ['set:'], ['garbage'], ['text:not-a-uuid'], [[`text:${TA}`, `text:${TA}`]]])('잘못된 필터 %j = 실패 화면, 전체 단어 조회 안 함', async (filter) => {
    const html = await render({ filter })
    expect(html).toContain('data-reason="invalid"')
    expect(h.stateCalls).toEqual([])
    expect(html).not.toContain('canyon')
  })
  it('외부 from 은 버리고 그 출처 목록으로', async () => {
    h.fail = true
    const html = await render({ filter: `text:${TA}`, from: 'https://evil.example' })
    expect(html).toContain(`href="/wordvault/browse?filter=text%3A${TA}"`)
    expect(html).not.toContain('evil.example')
  })
  it('state: · 필터 없음 경로는 기존 그대로', async () => {
    await render({ filter: 'state:new' })
    await render({})
    expect(h.stateCalls).toEqual(['new', null])
  })
  it('계정이 바뀐 브라우저에서는 개인 단어를 그리지 않는다(기존 guard)', async () => {
    const html = renderToString(<StoryAuthSourceContext.Provider value={knownAs('u2')}>{await StudyPage({ searchParams: { filter: `text:${TA}` } })}</StoryAuthSourceContext.Provider>)
    expect(html).not.toContain('orbit')
    expect(html).not.toContain('vocab-source-study-scope')
  })
})

describe('기사 단어장 완료 선택의 RSC 결속', () => {
  const articleId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'
  const props = async (sp: Record<string, string | string[]>) => {
    const tree = await StudyPage({ searchParams: sp })
    return (tree.props as { children: ReactElement<ComponentProps<typeof WordVaultStudyClient>> }).children.props
  }
  it('성공한 정확한 세트 payload의 기사 UUID만 정규화해 전달한다', async () => {
    h.membership = { setId: SA, articleId: articleId.toUpperCase(), words: ['flooding', 'harvest'] }
    const p = await props({ filter: `set:${SA}`, from: back })
    expect(p.articleContext).toEqual({ setId: SA, articleId })
    expect(p.words.map(w => w.word)).toEqual(['flooding', 'harvest'])
    expect(p.backHref).toBe(back)
  })
  it.each([
    null,
    { setId: SA, error: true },
    { setId: TA, articleId, words: ['flooding'] },
    { setId: SA, words: ['flooding'] },
    { setId: SA, articleId: 'not-a-uuid', words: ['flooding'] },
  ])('미확인·실패·다른 세트·잘못된 기사 metadata는 전달하지 않는다: %j', async payload => {
    h.membership = payload
    expect((await props({ filter: `set:${SA}` })).articleContext).toBeNull()
  })
  it('범위 조회가 실패하면 유효한 metadata가 있어도 완료 선택에 쓰지 않는다', async () => {
    h.membership = { setId: SA, articleId, words: ['flooding'] }
    h.fail = true
    const p = await props({ filter: `set:${SA}` })
    expect(p.articleContext).toBeNull()
    expect(p.source?.error).toBe('load')
  })
  it.each([`text:${TA}`, 'all', 'state:new'])('다른 범위 %s에는 기사 문맥을 주입하지 않는다', async filter => {
    h.membership = { setId: SA, articleId, words: ['flooding'] }
    expect((await props({ filter })).articleContext ?? null).toBeNull()
  })
  it('from/Reader 주소의 기사 UUID를 metadata 대신 추정하지 않는다', async () => {
    h.membership = null
    const p = await props({ filter: `set:${SA}`, from: `/wordvault/browse?filter=set%3A${SA}&article=${articleId}` })
    expect(p.articleContext).toBeNull()
  })
})

describe('로그인 전 · 다시 열기: 잘못된 요청은 잘못된 채로', () => {
  const nextOf = async (sp: Record<string, string | string[]>) => {
    h.signedOut = true
    const msg = await StudyPage({ searchParams: sp }).then(() => '', (e: Error) => e.message)
    h.signedOut = false
    expect(msg.startsWith('redirect:/login?next=')).toBe(true)
    return new URL(decodeURIComponent(msg.slice('redirect:/login?next='.length)), 'http://x')
  }
  it.each([
    [{ filter: [`text:${TA}`, `text:${SA}`] }],
    [{ filter: `text:${TA}`, q: ['a', 'b'] }],
    [{ filter: `text:${TA}`, level: ['a', 'b'] }],
  ])('%j → 로그인 뒤에도 invalid(전체 · 더 넓은 범위 아님)', async (sp) => {
    const u = await nextOf(sp)
    expect(u.pathname).toBe('/wordvault/study')
    expect(parseStudyFilter(u.searchParams.get('filter'), u.searchParams.get('q') ?? undefined, u.searchParams.get('level') ?? undefined).kind).toBe('invalid')
  })
  it('유효한 출처 · state · 없음의 next 는 그대로', async () => {
    const u = await nextOf({ filter: `text:${TA}`, q: 'orb', level: 'b' })
    expect(u.searchParams.get('filter')).toBe(`text:${TA}`)
    expect(u.searchParams.get('q')).toBe('orb')
    expect(u.searchParams.get('level')).toBe('b')
    expect((await nextOf({ filter: 'state:new' })).searchParams.get('filter')).toBe('state:new')
    expect((await nextOf({})).search).toBe('')
  })
  it('다시 열기 주소(계정 guard reopenHref) 빌더도 invalid 를 유지한다 — 직접 검사', () => {
    const cases: Array<[unknown, unknown, unknown]> = [[[`text:${TA}`, `text:${SA}`], undefined, undefined], [`text:${TA}`, ['a', 'b'], undefined], [`text:${TA}`, undefined, ['a', 'b']], ['garbage', undefined, undefined]]
    for (const [f, q, l] of cases) {
      const href = studyReopenHref(parseStudyFilter(f, q, l), f, l, '/wordvault/browse')
      const u = new URL(href, 'http://x')
      expect(u.pathname).toBe('/wordvault/study')
      expect(u.searchParams.get('filter')).toBe('invalid')
      expect(parseStudyFilter(u.searchParams.get('filter')).kind).toBe('invalid')
    }
    const ok = new URL(studyReopenHref(parseStudyFilter(`text:${TA}`, 'orb', 'b'), `text:${TA}`, 'b', null), 'http://x')
    expect([ok.searchParams.get('filter'), ok.searchParams.get('q'), ok.searchParams.get('level')]).toEqual([`text:${TA}`, 'orb', 'b'])
    expect(studyReopenHref(parseStudyFilter('state:new'), 'state:new', undefined, null)).toBe('/wordvault/study?filter=state%3Anew')
    expect(studyReopenHref(parseStudyFilter(undefined), undefined, undefined, null)).toBe('/wordvault/study')
  })
})

describe('기억 상태 목록 + 검색 · 난이도 세션', () => {
  const stateBack = '/wordvault/browse?filter=state%3Anew&q=orb&level=b'
  const withLevel = (r: Record<string, unknown>, cefr: string) => ({ ...r, cefr_level: cefr })
  it('state:new · q=orb · level=b → orbit 만 · 실제 조건 안내 · 같은 목록 복귀', async () => {
    h.rows = [row('r1', 'canyon', null, null), row('r2', 'orbit', null, null), withLevel(row('r3', 'orbiter', null, null), 'C1')]
    const html = await render({ filter: 'state:new', q: 'orb', level: 'b', from: stateBack })
    expect(html).toContain('orbit')
    expect(html).not.toContain('canyon')
    expect(html).not.toContain('orbiter')
    expect(html).toContain('지금 기준')
    expect(html).toContain('내 단어 1개')
    expect(h.stateCalls).toEqual([])
  })
  it('0개 = 빈 안내 + 같은 목록 · 조회 실패 = load(0개 아님)', async () => {
    const empty = await render({ filter: 'state:new', q: 'zzz', from: stateBack })
    expect(empty).toContain('vocab-source-study-empty')
    expect(empty).toContain(`href="${stateBack.replaceAll('&', '&amp;')}"`)
    h.fail = true
    const failed = await render({ filter: 'state:new', q: 'orb', from: stateBack })
    expect(failed).toContain('data-reason="load"')
    expect(failed).toContain(`href="${stateBack.replaceAll('&', '&amp;')}"`)
  })
  it('반복 q/level = invalid · 전체 조회 안 함', async () => {
    const html = await render({ filter: 'state:new', q: ['orb', 'x'] })
    expect(html).toContain('data-reason="invalid"')
    expect(h.stateCalls).toEqual([])
  })
  it('로그인 전: 조건 · 목록 주소 보존 · 반복 조건은 invalid', async () => {
    h.signedOut = true
    const next = async (sp: Record<string, string | string[]>) => {
      const m = await StudyPage({ searchParams: sp }).then(() => '', (e: Error) => e.message)
      return new URL(decodeURIComponent(m.slice('redirect:/login?next='.length)), 'http://x')
    }
    const ok = await next({ filter: 'state:new', q: 'orb', level: 'b', from: stateBack })
    expect([ok.searchParams.get('filter'), ok.searchParams.get('q'), ok.searchParams.get('level'), ok.searchParams.get('from')]).toEqual(['state:new', 'orb', 'b', stateBack])
    expect((await next({ filter: 'state:new', level: ['b', 'c'] })).searchParams.get('filter')).toBe('invalid')
    h.signedOut = false
  })
  it('계정이 바뀐 브라우저에서는 그리지 않는다(기존 guard)', async () => {
    const html = renderToString(<StoryAuthSourceContext.Provider value={knownAs('u2')}>{await StudyPage({ searchParams: { filter: 'state:new', q: 'orb', from: stateBack } })}</StoryAuthSourceContext.Provider>)
    expect(html).not.toContain('orbit')
  })
  it('목록 주소 없는 예전 state: 링크 · 필터 없음은 기존 경로', async () => {
    await render({ filter: 'state:new' })
    await render({})
    expect(h.stateCalls).toEqual(['new', null])
  })
})

describe('Browse 출처 목록의 진입', () => {
  const words = () => h.rows.map((r, i) => vocabRowToWord(r as never, i))
  const browse = (extra: Partial<Parameters<typeof WordVaultBrowseClient>[0]> = {}) => renderToStaticMarkup(<WordVaultBrowseClient words={words()} textChips={[{ id: `text:${TA}`, label: '글 A', count: 1 }]} setChips={[]} {...extra} />)
  const entry = (html: string) => {
    const marker = html.indexOf('data-testid="vocab-source-recall-start"')
    if (marker < 0) return null
    const start = html.lastIndexOf('<a', marker)
    const tag = html.slice(start, html.indexOf('>', start))
    return new URL(tag.match(/href="([^"]+)"/)![1].replaceAll('&amp;', '&'), 'http://x')
  }
  it('text: 목록 = 출처 · 검색 · 난이도 · 같은 목록 복귀를 실은 44px 진입', () => {
    h.search = `filter=text:${TA}&q=orb&level=b`
    const html = browse()
    const start = html.lastIndexOf('<a', html.indexOf('data-testid="vocab-source-recall-start"'))
    const tag = html.slice(start, html.indexOf('>', start))
    expect(tag).toContain('min-h-[44px]')
    expect(tag).toContain('focus-visible:outline')
    const u = new URL(tag.match(/href="([^"]+)"/)![1].replaceAll('&amp;', '&'), 'http://x')
    expect(u.pathname).toBe('/wordvault/study')
    expect(u.searchParams.get('filter')).toBe(`text:${TA}`)
    expect(u.searchParams.get('q')).toBe('orb')
    expect(u.searchParams.get('level')).toBe('b')
    expect(u.searchParams.get('from')).toBe(`/wordvault/browse?filter=text%3A${TA}&q=orb&level=b`)
  })
  it('state: 목록의 「이 단어로 학습 시작」 = 상태 · 검색 · 난이도 · 같은 목록 주소', () => {
    h.search = 'filter=state:new&q=orb&level=b'
    const html = browse()
    const start = html.lastIndexOf('<a', html.indexOf('data-testid="vocab-state-study-start"'))
    const tag = html.slice(start, html.indexOf('>', start))
    expect(tag).toContain('min-h-[44px]')
    const u = new URL(tag.match(/href="([^"]+)"/)![1].replaceAll('&amp;', '&'), 'http://x')
    expect([u.pathname, u.searchParams.get('filter'), u.searchParams.get('q'), u.searchParams.get('level')]).toEqual(['/wordvault/study', 'state:new', 'orb', 'b'])
    expect(u.searchParams.get('from')).toBe('/wordvault/browse?filter=state%3Anew&q=orb&level=b')
  })
  it('기본 전체 목록은 한 번 진입하고 state: 목록은 기존 별도 진입을 쓴다', () => {
    h.search = ''
    const html = browse()
    expect(html.match(/data-testid="vocab-source-recall-start"/g)).toHaveLength(1)
    expect(entry(html)?.searchParams.get('filter')).toBe('all')
    h.search = 'filter=state:new'
    expect(browse()).not.toContain('vocab-source-recall')
  })
  it.each([1, 50, 51])('기본 전체 %i개: 선택 없이 전체 범위 한 진입 · 검색/난이도 없음', (count) => {
    h.rows = Array.from({ length: count }, (_, i) => row(`r${i}`, `word${i}`, null, null))
    const html = browse()
    const href = entry(html)!
    expect(html.match(/data-testid="vocab-source-recall-start"/g)).toHaveLength(1)
    expect(href.pathname).toBe('/wordvault/study')
    expect(href.searchParams.get('filter')).toBe('all')
    expect(href.searchParams.has('q')).toBe(false)
    expect(href.searchParams.has('level')).toBe(false)
    expect(href.searchParams.get('from')).toBe('/wordvault/browse?filter=all')
    expect(html.includes('중 복습이 급한 50개')).toBe(count > 50)
  })
  it('0개에는 기본 전체 진입을 만들지 않는다', () => {
    h.rows = []
    expect(entry(browse())).toBeNull()
  })
  it.each(['q=orb', 'level=b', 'q=orb&level=b'])('기존 검색/난이도 전체 진입 %s는 중복되지 않는다', (search) => {
    h.search = search
    const html = browse()
    const href = entry(html)!
    expect(html.match(/data-testid="vocab-source-recall-start"/g)).toHaveLength(1)
    expect(href.searchParams.get('filter')).toBe('all')
    for (const [key, value] of new URLSearchParams(search)) expect(href.searchParams.get(key)).toBe(value)
  })
  it('공백 검색/유효하지 않은 레벨은 기본 전체로, 0개 검색 결과에는 진입 없음', () => {
    h.search = 'q=%20%20&level=invalid'
    const href = entry(browse())!
    expect(href.searchParams.has('q')).toBe(false)
    expect(href.searchParams.has('level')).toBe(false)
    h.search = 'q=not-present'
    expect(entry(browse())).toBeNull()
  })
  it('기본 지도·도서 문맥에는 새 전체 진입을 더하지 않는다', () => {
    expect(entry(browse({ mapBack: '/csat?from=map' }))).toBeNull()
    expect(entry(browse({ bookContext: { bookId: 'book-a', bookTitle: 'Book A', chapterIdx: 0, currentTextId: null, chapters: [] } }))).toBeNull()
    h.search = 'q=orb'
    expect(entry(browse({ mapBack: '/csat?from=map' }))?.searchParams.get('q')).toBe('orb')
  })
  it.each([`text:${TA}`, `set:${SA}`])('기존 %s 출처 진입도 한 번만 남는다', (filter) => {
    h.search = new URLSearchParams({ filter }).toString()
    const html = browse()
    expect(html.match(/data-testid="vocab-source-recall-start"/g)).toHaveLength(1)
    expect(entry(html)?.searchParams.get('filter')).toBe(filter)
  })
  it('Story 문맥은 실제 전체 진입의 중첩 from → 완료 복귀 → 같은 Story 링크에 남는다', () => {
    const releaseKey = `lsr_${'a'.repeat(32)}`
    h.search = new URLSearchParams({ story_release: releaseKey, story_unit: '1' }).toString()
    const href = entry(browse())!
    const from = href.searchParams.get('from')!
    const backHref = resolveSessionReturnHref(from, null, '/wordvault')
    const back = new URL(backHref, 'http://x')
    expect(back.searchParams.get('story_release')).toBe(releaseKey)
    expect(back.searchParams.get('story_unit')).toBe('1')
    expect(back.searchParams.get('filter')).toBe('all')
    const done = renderToStaticMarkup(<StudyDoneScreen count={1} screenName="학습" backHref={backHref} mapBack={null} source={null} />)
    expect(done).toContain(`href="${backHref.replaceAll('&', '&amp;')}"`)
    const returned = renderToStaticMarkup(<StoryVaultReturnBar state={{ status: 'ok', releaseKey, unitIndex: 1, unitCount: 2, title: 'Synthetic Story' }} />)
    expect(returned).toContain(`href="/library/stories/${releaseKey}?unit=1"`)
  })
})
