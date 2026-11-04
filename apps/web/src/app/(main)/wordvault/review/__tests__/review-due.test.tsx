// apps/web/src/app/(main)/wordvault/review/__tests__/review-due.test.tsx
// T-0525 — 실제 review page/query/client 연결, 고정 시각 · 격리 조회 대역. 실제 Auth/DB 호출 없음.
import type { SupabaseClient } from '@supabase/supabase-js'
import { chromium } from '@playwright/test'
import type { Database } from '@vocaflow/types'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { VocabRow } from '@/lib/wordvault/browse-queries'

const h = vi.hoisted(() => ({ rows: [] as VocabRow[], filters: [] as string[], owners: [] as string[], caps: [] as number[] }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), redirect: () => { throw Error('unexpected redirect') } }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => client() }))
vi.mock('@/components/wordvault/WordVaultBrowseClient', () => ({ WordVaultViewerGate: ({ children }: { children: ReactNode }) => children }))
vi.mock('@/components/wordvault/StudyMode', () => ({ StudyMode: ({ words }: { words: { word: string }[] }) => <div data-testid="rateable-words">{words.map((w) => w.word).join(',')}</div> }))
vi.mock('@/components/illustrations/Illustration', () => ({ Illustration: () => null }))

import Page from '../page'
import { vocabMapReturnHref } from '@/lib/csat/map-return'
import { fetchStudyVocabularies, STUDY_SESSION_CAP } from '@/lib/wordvault/study-queries'

const NOW = new Date('2026-11-04T12:00:00.000Z')
const row = (word: string, next_review_at: string | null): VocabRow => ({
  id: word, word, meaning: '뜻', next_review_at,
  example_sentence: null, pronunciation: null, pos: 'n', cefr_level: 'B1',
  difficulty: null, stability: null, last_review_at: null, module_history: [],
  review_count: 0, text_id: null, shared_set_id: null, created_at: '2026-01-01T00:00:00Z',
})
const fixtures = () => [row('new', null), row('past', '2026-11-04T11:59:59.999Z'), row('boundary', NOW.toISOString()), row('future', '2026-11-04T12:00:00.001Z')]

/** Supabase 조회 대역: 서버가 요청한 due 조건을 limit 전에 적용한다. 네트워크 없음. */
function client() {
  let rows = [...h.rows]
  const query = {
    select: () => query,
    eq: (column: string, owner: string) => { expect(column).toBe('user_id'); h.owners.push(owner); return query },
    order: () => query,
    or: (filter: string) => {
      h.filters.push(filter)
      const prefix = 'next_review_at.is.null,next_review_at.lte.'
      expect(filter.startsWith(prefix)).toBe(true)
      const cutoff = new Date(filter.slice(prefix.length)).getTime()
      rows = rows.filter((r) => r.next_review_at === null || new Date(r.next_review_at).getTime() <= cutoff)
      return query
    },
    limit: async (cap: number) => { h.caps.push(cap); return { data: rows.slice(0, cap), error: null } },
  }
  return { auth: { getUser: async () => ({ data: { user: { id: 'owner-a' } }, error: null }) }, from: (table: string) => { expect(table).toBe('vocabularies'); return query } }
}
const db = () => client() as unknown as SupabaseClient<Database>
const renderPage = async (searchParams = {}) => renderToStaticMarkup(await Page({ searchParams }))

beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(NOW)
  h.rows = fixtures(); h.filters = []; h.owners = []; h.caps = []
})
afterEach(() => { vi.useRealTimers() })

describe('일반 review — due + new', () => {
  it('실제 페이지는 신규 · 과거 · 동일 경계를 포함하고 미래를 제외한다', async () => {
    const html = await renderPage()
    expect(html).toContain('new,past,boundary</div>')
    expect(html).not.toContain('future')
    expect(h.filters).toEqual([`next_review_at.is.null,next_review_at.lte.${NOW.toISOString()}`])
    expect(h.owners).toEqual(['owner-a'])
    expect(h.caps).toEqual([STUDY_SESSION_CAP])
  })

  it('미래 단어만 있으면 실제 client 의 기존 빈 복습 화면 · 단어 목록 링크를 그린다', async () => {
    h.rows = [fixtures()[3]]
    const html = await renderPage()
    expect(html).toContain('지금 복습할 단어가 없어요')
    expect(html).toContain('href="/wordvault/browse"')
    expect(html).not.toContain('data-testid="rateable-words"')
    expect(html).not.toContain('vocab-load-failed')
  })

  it('필터는 cap 전에 적용하고 주입한 now 를 쓴다', async () => {
    vi.setSystemTime('2030-01-01T00:00:00Z')
    h.rows = [...Array.from({ length: STUDY_SESSION_CAP }, (_, i) => row(`future${i}`, '2026-11-05T00:00:00Z')), ...fixtures().slice(0, 3)]
    const rows = await fetchStudyVocabularies(db(), 'owner-a', null, NOW, true)
    expect(rows.map((r) => r.word)).toEqual(['new', 'past', 'boundary'])
    expect(h.filters).toEqual([`next_review_at.is.null,next_review_at.lte.${NOW.toISOString()}`])
  })

  it('Chromium 에서 실제 빈 복습 component 의 안내와 키보드 목록 복귀를 확인한다(SSR, hydration 없음)', async () => {
    h.rows = [fixtures()[3]]
    const html = await renderPage()
    vi.useRealTimers()
    const browser = await chromium.launch({ headless: true })
    try {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
      await page.setContent(html)
      expect(await page.getByRole('heading', { name: '지금 복습할 단어가 없어요' }).isVisible()).toBe(true)
      const back = page.getByRole('link', { name: '단어 둘러보기 →' })
      expect(await back.getAttribute('href')).toBe('/wordvault/browse')
      await page.keyboard.press('Tab')
      expect(await back.evaluate((el) => el === document.activeElement)).toBe(true)
      expect(await page.getByTestId('rateable-words').count()).toBe(0)
    } finally {
      await browser.close()
    }
  })
})

describe('기존 전체 단어 계약', () => {
  it('전체 study 조회는 미래 단어도 유지한다', async () => {
    expect((await fetchStudyVocabularies(db(), 'owner-a', null, NOW)).map((r) => r.word)).toEqual(['new', 'past', 'boundary', 'future'])
    expect(h.filters).toEqual([])
  })

  it('지도 review 는 미래 단어와 같은 지도 복귀 주소를 유지한다', async () => {
    const sp = { from: 'map', task: 'vocab' }
    const html = await renderPage(sp)
    expect(html).toContain('new,past,boundary,future</div>')
    expect(html).toContain('data-testid="vocab-map-return"')
    expect(html).toContain(`href="${vocabMapReturnHref(sp)!.replaceAll('&', '&amp;')}"`)
    expect(h.filters).toEqual([])
  })
})
