// apps/web/src/app/(main)/comics/adapted/[bookId]/__tests__/read-failure.pc.test.tsx
// @vitest-environment node
// T-0403 — PC 1280/1440 화면 확인. 실제 page 가 그린 HTML 을 실제 앱 CSS(globals.css + Tailwind, CD_CSS)와 함께 chromium 에 띄워
// 키보드 Tab 순서 · 보이는 초점 · 44px · 가로 넘침을 잰다. 조회 대역은 read-failure.test 와 같다(실제 Auth · DB 없음).
// CD_CSS 가 없으면 건너뛴다(skip 은 통과가 아니다 — 보고에 NOT_RUN 으로 적는다).
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

const ITEM = { bookId: 'b1', title: 'Treasure Island', author: 'Stevenson', panelsTotal: 40, vLevel: 4, bookChapterCount: 3, readingMinutes: 90, lexicalCoverage: null, isPictureBook: false, hasAudio: false }
const st = vi.hoisted(() => ({ catalog: { items: [] as unknown[], failed: true }, textsError: null as null | { message: string } }))

vi.mock('server-only', () => ({}))
vi.mock('react', async (orig) => ({ ...(await orig<typeof import('react')>()), cache: <T,>(f: T) => f }))
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('NEXT_NOT_FOUND') } }))
vi.mock('next/image', () => ({ default: () => null }))
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }))
vi.mock('@/lib/comic/catalog', () => ({ fetchComicCatalogResult: async () => st.catalog, fetchComicPreview: async () => [] }))
vi.mock('@/lib/library/publish-gate', () => ({ applyBookReadGate: (q: unknown) => q }))
// 프레임 · 탭은 실제 레일 대신 본문만(이 계약의 화면은 본문 안 안내다)
vi.mock('@/components/library/LibraryBrowseFrame', () => ({ LibraryBrowseFrame: ({ children }: { children: React.ReactNode }) => <main className="mx-auto max-w-[1200px] px-6">{children}</main> }))
vi.mock('@/components/library/ReferenceBookImage', () => ({ ReferenceBookImage: () => null }))
vi.mock('@/components/comic/ComicsTabs', () => ({ ComicsTabs: () => null }))
vi.mock('@/components/comic/ComicFormatChoice', () => ({ ComicFormatChoice: () => <section data-testid="format-choice" /> }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => {
    const one = (data: unknown, error: unknown = null) => {
      const q: Record<string, unknown> = {}
      for (const k of ['select', 'eq', 'order']) q[k] = () => q
      q.maybeSingle = async () => ({ data, error })
      q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data, error }).then(ok)
      return q
    }
    return {
      auth: { getUser: async () => ({ data: { user: { id: 'u1' } }, error: null }) },
      from: (t: string) => (t === 'library_books' ? one({ title: 'Treasure Island', author: 'Stevenson', chapter_count: 3, reading_minutes: 90, lexical_coverage: null, is_picture_book: false, librivox_audio: null }) : t === 'texts' ? one(null, st.textsError) : one(null)),
    }
  },
}))

import ComicDetailPage from '../page'

const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, '../../../../../../..')
const req = createRequire(path.join(web, 'package.json'))
const CSS = process.env.CD_CSS
const SHOTS = process.env.CD_SHOTS

describe.skipIf(!CSS)('만화 상세 조회 실패 화면 — PC 1280 · 1440 (실제 CSS)', () => {
  const cases = [
    { name: 'catalog-unavailable', setup: () => { st.catalog = { items: [], failed: true }; st.textsError = null }, links: ['다시 열기', '만화 목록'] },
    { name: 'resume-unknown', setup: () => { st.catalog = { items: [ITEM], failed: false }; st.textsError = { message: 'timeout' } }, links: ['만화 목록', '다시 열기'] },
  ]
  for (const width of [1280, 1440]) {
    for (const c of cases) {
      it(`${width} · ${c.name}: Tab 순서 · 초점 · 44px · 넘침 없음`, async () => {
        c.setup()
        const body = renderToString(await ComicDetailPage({ params: { bookId: 'b1' } }))
        const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
        const browser = await chromium.launch()
        const page = await browser.newPage({ viewport: { width, height: 900 } })
        await page.setContent(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${fs.readFileSync(CSS!, 'utf8')}</style></head><body>${body}</body></html>`)
        const seen: { text: string; h: number; ring: boolean }[] = []
        for (let i = 0; i < c.links.length; i++) {
          await page.keyboard.press('Tab')
          seen.push(
            await page.evaluate(() => {
              const el = document.activeElement as HTMLElement
              const cs = getComputedStyle(el)
              return { text: el.textContent?.trim() ?? '', h: el.getBoundingClientRect().height, ring: el.matches(':focus-visible') && (cs.boxShadow !== 'none' || cs.outlineStyle !== 'none') }
            }),
          )
          if (SHOTS && i === c.links.length - 1) await page.screenshot({ path: path.join(SHOTS, `pc-${width}-${c.name}.png`), fullPage: true })
        }
        expect(seen.map((s) => s.text)).toEqual(c.links)
        for (const s of seen) {
          expect(s.h).toBeGreaterThanOrEqual(44)
          expect(s.ring).toBe(true)
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
        await browser.close()
      }, 60_000)
    }
  }
})
