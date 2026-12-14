// apps/web/src/components/library/vocab/__tests__/VocabSetGrid-toggle-reject.test.tsx
//
// T-0450 — 공용 단어장 그리드의 추가 · 제외 요청이 **던지면**(네트워크 끊김 · 서버 액션 실패) 카드가 조용히 되돌아가지 않는다.
//   T-0450 r2(F01) — 던짐은 응답 유실일 수 있다: 「못 했다」 가 아니라 「결과를 확인하지 못했다」 · 상태 추측 없음.
//   T-0450 r2(F02) — 기본(묶음 · 선반) 진입에서도 세트별 오류가 보인다: (g) 추가 거부 (h) 제외 거부 (i) 해결 거부는 기존 문구.
//   (a) 추가 요청이 던짐 → 카드 오류 문구 · 추가 안 된 상태 그대로 · 토스트 없음 · 요청 1회
//   (b) 제외(확인 뒤) 요청이 던짐 → 오류 문구 · 구독 상태 그대로
//   (c) 추가가 { ok:false, reason:'error' } 로 해결 → 기존 문구 그대로(회귀)
//   (d) 추가 성공 → 구독 · 토스트 · 오류 없음(회귀)
//   (e) (a) 뒤 같은 단추를 다시 누르고 성공 → 오류가 지워지고 구독(수동 재시도 · 자동 재시도 없음)
//   (f) PC 1280 · 1440: 오류 상태 카드 — 실제 앱 CSS · 가로 넘침 0 · 단추 44px · 초점 링(+ 화면 저장)
// 실제 VocabSetGrid(+ 실제 VocabSetCard 등)를 esbuild 로 묶어 chromium 에 마운트한다. 대역은 경계만:
//   서버 액션 모듈(window 로 결과 지정) · next/navigation · next/link · next/image · 계측. 외부 요청 0.
//   GRID_SRC 로 기준 커밋 원본을 넣으면 같은 시나리오로 기준선을 잰다. APP_CSS(컴파일된 앱 CSS) · SHOTS(화면 저장) 선택.
//   평탄 그리드 경로를 쓴다(?sort=most_words) — 카드가 errorMessage 를 그리는 경로.
import fs from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../../..')
const TARGET = 'src/components/library/vocab/VocabSetGrid.tsx'
const vitestRequire = createRequire(createRequire(resolve(WEB, 'package.json')).resolve('vitest/package.json'))
interface Resolved { path?: string; namespace?: string }
interface PluginBuild {
  onResolve(o: { filter: RegExp; namespace?: string }, cb: (a: { path: string; kind: string }) => Resolved | Promise<Resolved>): void
  onLoad(o: { filter: RegExp; namespace: string }, cb: (a: { path: string }) => { contents: string; loader: string; resolveDir?: string }): void
  resolve(p: string, o: { resolveDir: string; kind: string }): Promise<Resolved>
}
const esbuild = createRequire(vitestRequire.resolve('vite'))('esbuild') as {
  build(o: Record<string, unknown> & { plugins: { name: string; setup(b: PluginBuild): void }[] }): Promise<{ outputFiles: { text: string }[] }>
}

const STUBS: Record<string, string> = {
  actions: `
    function next(kind) {
      const w = window.__act; w.calls.push(kind)
      const mode = w[kind]
      if (mode === 'reject') return Promise.reject(new Error('Failed to fetch'))
      if (mode === 'fail') return Promise.resolve({ ok: false, reason: 'error', message: '서버가 거절했어요' })
      return Promise.resolve(kind === 'sub' ? { ok: true, importedCount: 12, alreadyOwnedCount: 0, totalWords: 12 } : { ok: true })
    }
    export function subscribeSet() { return next('sub') }
    export function unsubscribeSet() { return next('unsub') }`,
  navigation: `
    export function useRouter() { return { push: (u) => { window.__pushed.push(u) }, replace() {}, refresh() {} } }
    export function usePathname() { return '/library/vocab' }
    export function useSearchParams() { return new URLSearchParams(window.location.search) }`,
  link: `import { createElement } from 'react'
    export default function Link({ href, prefetch, ...p }) { return createElement('a', { href: typeof href === 'string' ? href : '#', ...p }) }`,
  image: `import { createElement } from 'react'
    export default function Image({ src, alt, fill, priority, sizes, ...p }) { return createElement('img', { src: typeof src === 'string' ? src : '', alt, ...p }) }`,
  analytics: `export function track() {}`,
  supabase: `export function createClient() { return { from() { const q = { select: () => q, eq: () => q, not: () => q, order: () => q, limit: () => Promise.resolve({ data: [], error: null }) }; return q } } }`,
}

function set(id: string, title: string, wordCount: number) {
  return {
    id, title, description: `${title} 설명`, category: 'themed', categoryNode: null, additionalCategoryIds: [],
    cefrLevel: 'B1', coverEmoji: null, sortOrder: 0, wordCount, subscriberCount: 3, createdAt: '2026-10-01T00:00:00Z',
    kind: null, coverImageUrl: null, coverImageMeta: null, brandFingerprint: null, ladderStep: null, brandFamily: null,
    brandLockup: null, slug: null, imprintCode: null, qa: null, level: null,
  }
}
const SETS = [set('11111111-1111-4111-8111-111111111111', '항해 단어', 40), set('22222222-2222-4222-8222-222222222222', '시장 단어', 30)]
const ENTRY = `import { createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { VocabSetGrid } from '@/components/library/vocab/VocabSetGrid'
window.__act = window.__act || { calls: [], sub: 'ok', unsub: 'ok' }
window.__pushed = []
window.confirm = () => true
const params = new URLSearchParams(window.location.search)
const props = (subbed) => ({ sets: ${JSON.stringify(SETS)}, subscribedIds: subbed, isLoggedIn: true, userVLevel: 0, recommended: [] })
let root = createRoot(document.getElementById('root'))
window.__remount = (subbed) => { root.unmount(); root = createRoot(document.getElementById('root')); root.render(h('main', { style: { padding: 24 } }, h(VocabSetGrid, props(subbed)))) }
root.render(h('main', { style: { padding: 24 } },
  h(VocabSetGrid, { sets: ${JSON.stringify(SETS)}, subscribedIds: params.get('subbed') === 'all' ? ${JSON.stringify(SETS.map((x) => x.id))} : params.get('subbed') ? [${JSON.stringify(SETS[0].id)}] : [], isLoggedIn: true, userVLevel: 0, recommended: [] })))
window.__ready = true`

async function build(css: string): Promise<string> {
  const override = process.env.GRID_SRC
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true, write: false, format: 'iife', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts', '.css': 'empty', '.module.css': 'empty' },
    plugins: [{
      name: 'alias',
      setup(b) {
        const stub = (k: string) => ({ path: k, namespace: 'stub' })
        b.onResolve({ filter: /^@\/app\/\(main\)\/library\/vocab\/actions$/ }, () => stub('actions'))
        b.onResolve({ filter: /^next\/navigation$/ }, () => stub('navigation'))
        b.onResolve({ filter: /^next\/link$/ }, () => stub('link'))
        b.onResolve({ filter: /^next\/image$/ }, () => stub('image'))
        b.onResolve({ filter: /^@\/lib\/analytics\/client$/ }, () => stub('analytics'))
        b.onResolve({ filter: /^@\/lib\/supabase\/client$/ }, () => stub('supabase'))
        b.onLoad({ filter: /.*/, namespace: 'stub' }, (a) => ({ contents: STUBS[a.path], loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => {
          const rel = 'src/' + a.path.slice(2)
          if (override && (rel === TARGET || rel + '.tsx' === TARGET)) return { path: resolve(override) }
          return b.resolve('./' + rel, { resolveDir: WEB, kind: a.kind })
        })
      },
    }],
  })
  const js = out.outputFiles[0].text
  return `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="root"></div><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

const CSS = process.env.APP_CSS ? fs.readFileSync(resolve(process.env.APP_CSS), 'utf8') : ''
const SHOTS = process.env.SHOTS ? resolve(process.env.SHOTS) : null
let browser: Browser
let page: Page
let server: http.Server
let origin = ''
let external = 0
const pageErrors: string[] = []

beforeAll(async () => {
  const html = await build(CSS)
  server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  browser = await chromium.launch()
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  page.on('pageerror', (e) => pageErrors.push(String(e)))
  await page.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : (external++, r.abort())))
}, 120_000)
afterAll(async () => {
  await browser?.close()
  server?.close()
  expect(external).toBe(0)
})
beforeEach(() => {
  pageErrors.length = 0
})

async function open(act: { sub?: string; unsub?: string }, subbed = false, grouped = false) {
  await page.addInitScript((a) => { (window as unknown as { __act: unknown }).__act = { calls: [], sub: 'ok', unsub: 'ok', ...a } }, act)
  await page.goto(`${origin}/?${grouped ? '' : 'sort=most_words'}${subbed ? (grouped ? '&subbed=all' : '&subbed=1') : ''}`)
  await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready)
  if (grouped) await page.locator('[data-vocab-action]').first().waitFor()
  else await page.locator('article').first().waitFor()
}
const card = () => page.locator('article', { hasText: '항해 단어' }).first()
const addBtn = () => page.getByRole('button', { name: '항해 단어 내 단어장에 추가' })
const removeBtn = () => page.getByRole('button', { name: '항해 단어 내 학습에서 제외' })
const alertText = async () => ((await card().locator('[role="alert"]').count()) ? (await card().locator('[role="alert"]').innerText()).trim() : null)
const calls = () => page.evaluate(() => (window as unknown as { __act: { calls: string[] } }).__act.calls)
const toastShown = () => page.getByText('단어가 추가됐어요').count()
async function settle() {
  await page.waitForFunction(() => !document.querySelector('article button[disabled]'))
  await page.waitForTimeout(50)
}

describe('추가 · 제외 요청이 던지면 카드가 말한다', () => {
  it('(a) 추가 요청이 던짐 → 오류 문구 · 추가 안 됨 · 토스트 없음 · 요청 1회', async () => {
    await open({ sub: 'reject' })
    await addBtn().focus()
    await page.keyboard.press('Enter')
    await settle()
    expect(await alertText()).toBe('추가 요청의 결과를 확인하지 못했어요 — 새로고침하면 실제 상태를 볼 수 있어요')
    expect(await addBtn().count()).toBe(1)
    expect(await removeBtn().count()).toBe(0)
    expect(await toastShown()).toBe(0)
    expect(await calls()).toEqual(['sub'])
  })

  it('(b) 제외 요청이 던짐(확인 뒤) → 오류 문구 · 구독 그대로', async () => {
    await open({ unsub: 'reject' }, true)
    await removeBtn().focus()
    await page.keyboard.press('Enter')
    await settle()
    expect(await alertText()).toBe('제외 요청의 결과를 확인하지 못했어요 — 새로고침하면 실제 상태를 볼 수 있어요')
    expect(await removeBtn().count()).toBe(1)
    expect(await calls()).toEqual(['unsub'])
  })

  it('(c) 추가가 { ok:false, reason:error } 로 해결 → 기존 문구 그대로', async () => {
    await open({ sub: 'fail' })
    await addBtn().click()
    await settle()
    expect(await alertText()).toBe('서버가 거절했어요')
    expect(await addBtn().count()).toBe(1)
  })

  it('(d) 추가 성공 → 구독 · 토스트 · 오류 없음', async () => {
    await open({ sub: 'ok' })
    await addBtn().click()
    await settle()
    expect(await removeBtn().count()).toBe(1)
    expect(await alertText()).toBeNull()
    expect(await toastShown()).toBe(1)
  })

  it('(e) (a) 뒤 다시 눌러 성공 → 오류가 지워지고 구독 · 요청은 누를 때만', async () => {
    await open({ sub: 'reject' })
    await addBtn().click()
    await settle()
    expect(await alertText()).toBe('추가 요청의 결과를 확인하지 못했어요 — 새로고침하면 실제 상태를 볼 수 있어요')
    await page.waitForTimeout(300)
    expect(await calls()).toEqual(['sub']) // 자동 재시도 없음
    await page.evaluate(() => { (window as unknown as { __act: { sub: string } }).__act.sub = 'ok' })
    await addBtn().click()
    await settle()
    expect(await alertText()).toBeNull()
    expect(await removeBtn().count()).toBe(1)
    expect(await calls()).toEqual(['sub', 'sub'])
  })
})

const shelfAction = () => page.locator('[data-vocab-action]').first()
const shelfTitle = async () => (await page.locator('[data-vocab-wall] h2').first().innerText()).trim()
const groupedAlert = () => page.locator('[data-testid="vocab-toggle-errors"][role="alert"]')

describe('기본(묶음 · 선반) 진입에서도 세트별 오류가 보인다 — F02', () => {
  it('(g) 선반 「내 단어장에 추가」 가 던짐 → 세트 제목 + 결과 미확인 문구 alert · 추가 안 된 표시 그대로 · 요청 1회', async () => {
    await open({ sub: 'reject' }, false, true)
    const title = await shelfTitle()
    await shelfAction().focus()
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => !document.querySelector('[data-vocab-action][disabled]'))
    await page.waitForTimeout(80)
    expect(await groupedAlert().count()).toBe(1)
    const t = await groupedAlert().innerText()
    expect(t).toContain(title)
    expect(t).toContain('추가 요청의 결과를 확인하지 못했어요 — 새로고침하면 실제 상태를 볼 수 있어요')
    expect((await shelfAction().innerText()).trim()).toBe('내 단어장에 추가')
    expect(await calls()).toEqual(['sub'])
  })

  it('(h) 선반 제외가 던짐 → 결과 미확인 제외 문구 · 추가됨 표시 그대로', async () => {
    await open({ unsub: 'reject' }, true, true)
    await page.locator('[data-vocab-action]', { hasText: '추가됨' }).first().waitFor()
    const btn = page.locator('[data-vocab-action]', { hasText: '추가됨' }).first()
    await btn.click()
    await page.waitForFunction(() => !document.querySelector('[data-vocab-action][disabled]'))
    await page.waitForTimeout(80)
    expect(await groupedAlert().innerText()).toContain('제외 요청의 결과를 확인하지 못했어요 — 새로고침하면 실제 상태를 볼 수 있어요')
    expect(await page.locator('[data-vocab-action]', { hasText: '추가됨' }).count()).toBe(1)
    expect(await calls()).toEqual(['unsub'])
  })

  it('(i) 선반 추가가 { ok:false } 로 해결 → 기존 서버 문구가 같은 자리에', async () => {
    await open({ sub: 'fail' }, false, true)
    await shelfAction().click()
    await page.waitForFunction(() => !document.querySelector('[data-vocab-action][disabled]'))
    await page.waitForTimeout(80)
    expect(await groupedAlert().innerText()).toContain('서버가 거절했어요')
    expect(pageErrors.filter((e) => !/Failed to fetch/.test(e))).toEqual([])
  })
})

describe.runIf(!!CSS)('(f) PC — 실제 앱 CSS 오류 상태 카드', () => {
  for (const width of [1280, 1440]) {
    it(`${width}px — 오류 문구 보임 · 가로 넘침 0 · 단추 44px · 초점 링 · 페이지 오류 0`, async () => {
      await page.setViewportSize({ width, height: 900 })
      await open({ sub: 'reject' })
      await addBtn().focus()
      await page.keyboard.press('Enter')
      await settle()
      await addBtn().focus()
      await page.waitForTimeout(400)
      const m = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement
        const r = el.getBoundingClientRect()
        const cs = getComputedStyle(el)
        const alert = document.querySelector('article [role="alert"]') as HTMLElement | null
        const ar = alert?.getBoundingClientRect()
        return {
          label: el.getAttribute('aria-label'), w: r.width, h: r.height,
          ring: cs.boxShadow !== 'none' || (cs.outlineStyle !== 'none' && cs.outlineWidth !== '0px'),
          alertVisible: !!ar && ar.width > 0 && ar.height > 0 && getComputedStyle(alert!).visibility !== 'hidden',
          overflow: document.documentElement.scrollWidth > window.innerWidth,
        }
      })
      console.log(`[pc ${width}]`, JSON.stringify(m))
      expect(m.label).toBe('항해 단어 내 단어장에 추가')
      expect(m.w).toBeGreaterThanOrEqual(44)
      expect(m.h).toBeGreaterThanOrEqual(44)
      expect(m.ring).toBe(true)
      expect(m.alertVisible).toBe(true)
      expect(m.overflow).toBe(false)
      expect(pageErrors.filter((e) => !/Failed to fetch/.test(e))).toEqual([])
      if (SHOTS) {
        fs.mkdirSync(SHOTS, { recursive: true })
        await page.screenshot({ path: resolve(SHOTS, `vocab-toggle-reject-${width}.png`), fullPage: false })
      }
    }, 60_000)

    it(`${width}px 기본(선반) 진입 — 세트별 오류 alert 보임 · 가로 넘침 0 · 담기 단추 44 · 초점 링`, async () => {
      await page.setViewportSize({ width, height: 900 })
      await open({ sub: 'reject' }, false, true)
      await shelfAction().focus()
      await page.keyboard.press('Enter')
      await page.waitForFunction(() => !document.querySelector('[data-vocab-action][disabled]'))
      await shelfAction().focus()
      await page.waitForTimeout(400)
      const m = await page.evaluate(() => {
        const btn = document.activeElement as HTMLElement
        const r = btn.getBoundingClientRect()
        const cs = getComputedStyle(btn)
        const al = document.querySelector('[data-testid="vocab-toggle-errors"]') as HTMLElement | null
        const ar = al?.getBoundingClientRect()
        return {
          action: btn.hasAttribute('data-vocab-action'), h: r.height,
          ring: cs.boxShadow !== 'none' || (cs.outlineStyle !== 'none' && cs.outlineWidth !== '0px'),
          alertVisible: !!ar && ar.width > 0 && ar.height > 0,
          overflow: document.documentElement.scrollWidth > window.innerWidth,
        }
      })
      console.log(`[pc-grouped ${width}]`, JSON.stringify(m))
      expect(m.action).toBe(true)
      expect(m.h).toBeGreaterThanOrEqual(44)
      expect(m.ring).toBe(true)
      expect(m.alertVisible).toBe(true)
      expect(m.overflow).toBe(false)
      if (SHOTS) {
        fs.mkdirSync(SHOTS, { recursive: true })
        await page.locator('[data-testid="vocab-toggle-errors"]').scrollIntoViewIfNeeded()
        await page.screenshot({ path: resolve(SHOTS, `vocab-toggle-reject-grouped-${width}.png`), fullPage: false })
      }
    }, 60_000)
  }
})

describe('기본(묶음 · 선반) 진입의 담기 성공 — 2026-11-11 실환경 J03 에서 토스트가 관찰되지 않아 잠근다', () => {
  it('(j) 선반 「내 단어장에 추가」 성공 → 단추 「추가됨」 · 성공 토스트(role=status · 추가 완료) 1개 · 오류 없음', async () => {
    await open({ sub: 'ok' }, false, true)
    const title = await shelfTitle()
    await shelfAction().click()
    await page.waitForFunction(() => !document.querySelector('[data-vocab-action][disabled]'))
    await page.waitForTimeout(80)
    expect((await shelfAction().innerText()).trim()).toBe('추가됨')
    expect(await groupedAlert().count()).toBe(0)
    const toast = page.getByRole('status').filter({ hasText: '추가 완료' })
    expect(await toast.count()).toBe(1)
    expect(await toast.first().innerText()).toContain(title)
    expect(await toastShown()).toBe(1)
    expect(await calls()).toEqual(['sub'])
  })
})

describe('담기 성공 토스트는 그리드 리마운트를 넘겨 살아남는다 — 2026-11-11 실브라우저 실측(revalidatePath 리마운트로 0.3초 만에 사라짐)', () => {
  it('(k) 선반 담기 성공 → 리마운트(구독 반영된 props) → 토스트가 다시 떠 있고 단추는 「추가됨」 · 닫으면 다시 마운트해도 안 뜬다', async () => {
    await open({ sub: 'ok' }, false, true)
    await shelfAction().click()
    await page.waitForFunction(() => !document.querySelector('[data-vocab-action][disabled]'))
    await page.waitForTimeout(80)
    expect(await toastShown()).toBe(1)
    const subbed = [SETS[0].id]
    await page.evaluate((ids) => { (window as unknown as { __remount: (s: string[]) => void }).__remount(ids) }, subbed)
    await page.locator('[data-vocab-action]').first().waitFor()
    await page.waitForTimeout(80)
    expect(await toastShown(), '리마운트 뒤 토스트가 사라졌다').toBe(1)
    expect(await page.getByRole('status').filter({ hasText: '추가 완료' }).count()).toBe(1)
    expect((await shelfAction().innerText()).trim()).toBe('추가됨')
    // 닫기 → 기억도 지워져 다음 리마운트에서 다시 뜨지 않는다
    await page.getByRole('status').filter({ hasText: '추가 완료' }).getByRole('button').last().click()
    await page.waitForTimeout(50)
    expect(await toastShown()).toBe(0)
    await page.evaluate((ids) => { (window as unknown as { __remount: (s: string[]) => void }).__remount(ids) }, subbed)
    await page.locator('[data-vocab-action]').first().waitFor()
    await page.waitForTimeout(80)
    expect(await toastShown()).toBe(0)
  })
})
