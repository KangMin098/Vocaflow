// apps/web/src/app/(main)/text/[id]/__tests__/layout-read-failure.test.tsx
// 지문 워크스페이스 layout — v_text_content 읽기 실패를 「없는 글(404)」로 보여 주지 않는다(T-0411).
//   오류 · 거부 → 정직한 읽기 실패 화면(role=alert · 없어진 것 아님 · 다시 불러오기 · 글 목록), children · provider · G2 상태 변경 없음.
//   오류 없이 null → 기존 notFound() 그대로. 성공 → children 그대로.
//   Supabase 서버 클라이언트 · G2 · 활성화 · 라우터는 대역(double)이다 — 실제 Auth · DB 요청 0.
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const st = vi.hoisted(() => ({
  mode: 'ok' as 'ok' | 'missing' | 'error' | 'throws',
  started: 0,
  activated: 0,
  refresh: 0,
}))

const ROW = {
  id: 't1', user_id: 'u1', title: 'My text', cefr_level: 'B1', status: 'reading', library_book_id: null, user_book_group_id: null,
  chapter_idx: null, chapter_title: null, content: 'Every reader encounters the same page differently.', paragraph_offsets: [0], sentence_offsets: [0], chapter_word_count: 7,
}

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
  useRouter: () => ({ refresh: () => { st.refresh++ }, push: () => {} }),
  usePathname: () => '/text/t1',
  useSearchParams: () => new URLSearchParams(),
}))

/** 모든 메서드를 이어 받는 조회 빌더 — await 하면 { data: null }. v_text_content 의 maybeSingle 만 상황별 */
function builder(table: string) {
  const b: Record<string, unknown> = {}
  for (const m of ['select', 'eq', 'in', 'order', 'limit', 'neq', 'is', 'not', 'gte', 'lte', 'filter', 'match']) b[m] = () => b
  b.maybeSingle = async () => {
    if (table !== 'v_text_content') return { data: null, error: null }
    if (st.mode === 'throws') throw new Error('fetch failed')
    if (st.mode === 'error') return { data: null, error: { message: 'canceling statement due to statement timeout', code: '57014' } }
    if (st.mode === 'missing') return { data: null, error: null }
    return { data: ROW, error: null }
  }
  b.single = b.maybeSingle
  b.then = (res: (v: unknown) => unknown) => res({ data: null, error: null })
  return b
}

vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ from: (t: string) => builder(t), auth: { getUser: async () => ({ data: { user: { id: 'u1' } }, error: null }) } }) }))
vi.mock('@/lib/library/mark-progress', () => ({ markChapterStarted: async () => { st.started++ } }))
vi.mock('@/lib/library/activate-chapter', () => ({ activateChapterLearning: async () => { st.activated++ } }))

import TextWorkspaceLayout from '../layout'
import { StoryAuthSourceContext, type StoryAuthSource } from '@/components/library/story/use-story-auth-guard'

/** 브라우저 신원(주입) — 서버 사용자 u1 과 같으면 ReaderViewerGate 가 개인 본문(children)을 보인다 */
const knownU1: StoryAuthSource = { subscribe: () => () => {}, currentUserId: async () => 'u1', testOnlyKnownUserId: () => 'u1' }

const CHILD = '<p data-child="true">reader child</p>'
async function render() {
  const el = await TextWorkspaceLayout({ children: <p data-child>reader child</p>, params: { id: 't1' } } as never)
  return renderToStaticMarkup(<StoryAuthSourceContext.Provider value={knownU1}>{el}</StoryAuthSourceContext.Provider>)
}

beforeEach(() => {
  st.started = 0
  st.activated = 0
  st.refresh = 0
})

describe('지문 layout — 본문 읽기 실패는 404 가 아니다', () => {
  it.each([
    ['resolved 오류(statement timeout)', 'error'],
    ['조회 거부(fetch failed)', 'throws'],
  ] as const)('%s → 읽기 실패 화면 · notFound 아님 · children · G2 변경 없음', async (_n, mode) => {
    st.mode = mode
    const html = await render()
    expect(html).toMatch(/role="alert"/)
    expect(html).toMatch(/글을 불러오지 못했어요/)
    expect(html).toMatch(/없어진 것은 아니에요/)
    expect(html).toMatch(/다시 불러오기/)
    expect(html).toMatch(/href="\/text"/)
    expect(html).not.toContain(CHILD)
    expect(st.started).toBe(0)
    expect(st.activated).toBe(0)
    expect(st.refresh).toBe(0) // 자동 재시도 없음
  })

  it('다시 불러오기 · 글 목록 — 44px 높이 클래스 · 보이는 포커스 클래스', async () => {
    st.mode = 'error'
    const html = await render()
    for (const re of [/<button[^>]*>/, /<a[^>]*href="\/text"[^>]*>/]) {
      const tag = re.exec(html)?.[0] ?? ''
      expect(tag).toMatch(/min-h-11/)
      expect(tag).toMatch(/focus-visible:ring/)
    }
  })

  it('오류 없이 null(없는 글 · 남의 글) → 기존 notFound() 그대로', async () => {
    st.mode = 'missing'
    await expect(render()).rejects.toThrow('NEXT_NOT_FOUND')
    expect(st.started).toBe(0)
  })

  it('성공 → children 그대로 · G2 시작 표시 1회', async () => {
    st.mode = 'ok'
    const html = await render()
    expect(html).toContain(CHILD)
    expect(html).not.toMatch(/글을 불러오지 못했어요/)
    expect(st.started).toBe(1)
  })
})

// ── PC 증거(실제 앱 CSS) — READER_LAYOUT_CSS 가 있을 때만. 없으면 실행하지 않는다(NOT_RUN — 통과로 세지 않는다) ──
//   실제 TextLayoutReadFailure 를 esbuild 로 묶어 chromium 에 마운트한다(라우터만 대역). 44px · 포커스 링 · 넘침 · 수동 다시 불러오기 1회.
describe.runIf(!!process.env.READER_LAYOUT_CSS)('읽기 실패 화면 — 실제 앱 CSS · PC 1280/1440', () => {
  it('44px · Tab 포커스 링 · 넘침 없음 · 마운트만으로 refresh 0 · 클릭하면 refresh 1', async () => {
    const fs = await import('node:fs')
    const os = await import('node:os')
    const path = await import('node:path')
    const { createRequire } = await import('node:module')
    const { fileURLToPath } = await import('node:url')
    const here = path.dirname(fileURLToPath(import.meta.url))
    const web = path.resolve(here, '../../../../../..')
    const req = createRequire(path.join(web, 'package.json'))
    const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
    const esbuild = createRequire(req.resolve('vite'))('esbuild') as { build: (o: Record<string, unknown>) => Promise<unknown> }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reader-layout-'))
    fs.writeFileSync(path.join(dir, 'nav.ts'), `const w = globalThis; w.__refresh = 0; const r = { refresh: () => { w.__refresh++ }, push: () => {} }; export function useRouter() { return r }`)
    fs.writeFileSync(path.join(dir, 'entry.tsx'), `import { createRoot } from 'react-dom/client'\nimport { TextLayoutReadFailure } from '@/app/(main)/text/[id]/layout-read-failure'\ncreateRoot(document.getElementById('root')).render(<main id="main-content"><TextLayoutReadFailure /></main>)\n`)
    await esbuild.build({
      entryPoints: [path.join(dir, 'entry.tsx')], bundle: true, outdir: dir, entryNames: 'app', format: 'esm', jsx: 'automatic', logLevel: 'error',
      banner: { js: 'globalThis.process ??= { env: {} };' }, define: { 'process.env.NODE_ENV': '"development"' },
      nodePaths: [path.join(web, 'node_modules')], alias: { 'next/navigation': path.join(dir, 'nav.ts'), '@': path.join(web, 'src') },
    })
    fs.copyFileSync(process.env.READER_LAYOUT_CSS as string, path.join(dir, 'tw.css'))
    const browser = await chromium.launch()
    try {
      for (const width of [1280, 1440]) {
        const page = await browser.newPage({ viewport: { width, height: 900 } })
        const js = fs.readFileSync(path.join(dir, 'app.js'), 'utf8')
        await page.setContent(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${fs.readFileSync(path.join(dir, 'tw.css'), 'utf8')}</style></head><body><div id="root"></div></body></html>`)
        await page.addScriptTag({ content: js, type: 'module' })
        await page.waitForSelector('[role="alert"]')
        await page.waitForFunction(() => {
          const b = document.querySelector('button')
          return !!b && getComputedStyle(b).backgroundColor !== 'rgba(0, 0, 0, 0)'
        }, undefined, { timeout: 5_000 })
        await page.waitForTimeout(400)
        for (const sel of ['button', 'a[href="/text"]']) {
          const b = await page.locator(sel).evaluate((el) => { const r = el.getBoundingClientRect(); return { h: r.height, right: r.right } })
          expect(b.h).toBeGreaterThanOrEqual(44)
          expect(b.right).toBeLessThanOrEqual(width)
        }
        expect(await page.evaluate(() => (globalThis as unknown as { __refresh: number }).__refresh)).toBe(0)
        await page.keyboard.press('Tab')
        await page.waitForTimeout(300)
        const f = await page.evaluate(() => { const el = document.activeElement as HTMLElement; const cs = getComputedStyle(el); return { tag: el.tagName, shadow: cs.boxShadow, outline: cs.outlineStyle } })
        expect(f.tag).toBe('BUTTON')
        expect(f.shadow !== 'none' || f.outline !== 'none').toBe(true)
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
        if (process.env.READER_LAYOUT_SHOTS) await page.screenshot({ path: path.join(process.env.READER_LAYOUT_SHOTS, `pc-${width}-read-failure-focus.png`) })
        await page.keyboard.press('Enter')
        await page.waitForTimeout(100)
        expect(await page.evaluate(() => (globalThis as unknown as { __refresh: number }).__refresh)).toBe(1)
        await page.close()
      }
    } finally {
      await browser.close()
    }
  }, 120_000)
})
