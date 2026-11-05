// apps/web/src/components/wordvault/__tests__/set-membership-retry.test.tsx
// T-0392 — 실제 WordVaultBrowseClient 를 chromium 에 마운트해 기사 단어장 정본 조회가 실패한 **지금 세트**를 같은 조건으로 다시 읽는지 본다.
// 선언한 대역: fetchMembership(지연 Promise · 호출 기록 — 컴포넌트의 기존 주입 prop) · next/navigation(라우터 기록 · URL 고정) · next/link ·
//   @/lib/wordvault/set-membership-actions · @/lib/supabase/client(불리면 던짐). 실제 Auth · 서버 · DB · 네트워크 0.
// 합성 자료 — /dev/wordvault-membership 하네스와 같은 네 행 · 기사 A/B 정본.
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../..')
const SRC = process.env.BROWSE_SRC ? resolve(process.env.BROWSE_SRC) : resolve(WEB, 'src/components/wordvault/WordVaultBrowseClient.tsx')
const APP_CSS = process.env.BROWSE_CSS ? readFileSync(process.env.BROWSE_CSS, 'utf8') : ''
const SHOTS = process.env.BROWSE_SHOTS

const vitestRequire = createRequire(createRequire(resolve(WEB, 'package.json')).resolve('vitest/package.json'))
interface Resolved { path: string; namespace?: string }
interface PluginBuild {
  onResolve(o: { filter: RegExp }, cb: (a: { path: string; kind: string }) => Resolved | Promise<Resolved>): void
  onLoad(o: { filter: RegExp; namespace: string }, cb: (a: { path: string }) => { contents: string; loader: string; resolveDir: string }): void
  resolve(p: string, o: { resolveDir: string; kind: string }): Promise<Resolved>
}
const esbuild = createRequire(vitestRequire.resolve('vite'))('esbuild') as {
  build(o: Record<string, unknown> & { plugins: { name: string; setup(b: PluginBuild): void }[] }): Promise<{ outputFiles: { text: string }[] }>
}

const DOUBLES: Record<string, string> = {
  'next/navigation': `export function useRouter() { return window.__router }
export function useSearchParams() { return window.__sp }
export function usePathname() { return '/wordvault/browse' }`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, prefetch, ...rest }, ref) { return createElement('a', { ...rest, href, ref }) })`,
  '@/lib/wordvault/set-membership-actions': `export function fetchArticleSetMembership() { window.__defaultAction = (window.__defaultAction || 0) + 1; return Promise.reject(new Error('server action must not run in harness')) }`,
  '@/lib/supabase/client': `export function createClient() { window.__supabase = (window.__supabase || 0) + 1; throw new Error('no supabase in harness') }`,
  // 'use server' 모듈 — 실제 앱에서는 Next 가 서버 참조로 바꾼다. 하네스에서는 불리면 기록만(이 화면 흐름은 부르지 않는다)
  '@/lib/srs/flush-actions': `export function flushPendingSrsResults() { window.__srsFlush = (window.__srsFlush || 0) + 1; return Promise.resolve({ ok: true }) }`,
  '@/components/wordvault/hooks/useSpeech': `const speak = (text) => window.__spoken.push(text)
const noop = () => {}
export function useSpeech() { return { speak, cancel: noop, pause: noop, resume: noop, supported: true, englishVoice: true } }`,
}

export const A = '00000000-0000-4000-8000-00000000000a'
export const B = '00000000-0000-4000-8000-00000000000b'
export const T = '00000000-0000-4000-8000-0000000000aa'

export const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { WordVaultBrowseClient } from '__src__'
const A = '${A}', B = '${B}', T = '${T}'
window.__calls = []; window.__nav = []; window.__spoken = []
window.__router = { push: (h) => window.__nav.push(['push', h]), replace: (h) => window.__nav.push(['replace', h]), refresh() {}, prefetch() {}, back() {} }
window.__sp = new URLSearchParams('')
const word = (id, w, meaning, setId, textId, level) => ({ id, dbId: 'h-' + id, setId, textId, word: w, pos: 'n.', meaning, exampleEn: '', level, levelClass: level[0].toLowerCase(), mastery: 1, lastDays: 0, nextDays: 0 })
const WORDS = [word(1, 'flooding', '홍수', A, null, 'B1'), word(2, 'harvest', '수확', B, null, 'B1'), word(3, 'satellite', '위성', null, T, 'B1'), word(4, 'drought', '가뭄', B, null, 'B1'), word(5, 'hailstorm', '우박', B, null, 'C1')]
const SET_CHIPS = [{ id: 'set:' + A, label: '기사 A', count: 1 }, { id: 'set:' + B, label: '기사 B', count: 3 }]
const TEXT_CHIPS = [{ id: 'text:' + T, label: '직접 글', count: 1 }]
window.__fetch = (filter) => new Promise((resolve, reject) => { window.__calls.push({ filter, resolve, reject }) })
let root = null
window.__mount = ({ qs = '', setMembership = null }) => {
  window.__sp = new URLSearchParams(qs)
  if (!root) root = createRoot(document.getElementById('root'))
  flushSync(() => root.render(createElement(WordVaultBrowseClient, { words: WORDS, textChips: TEXT_CHIPS, setChips: SET_CHIPS, setMembership, fetchMembership: window.__fetch })))
}
window.__unmount = () => { flushSync(() => root.unmount()); root = null }
window.__ready = true`

export async function buildHarness(css = ''): Promise<string> {
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true, write: false, format: 'iife', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"', 'process.env': '{}' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
    plugins: [{
      name: 'doubles',
      setup(b) {
        b.onResolve({ filter: /^__src__$/ }, () => ({ path: SRC }))
        b.onResolve({ filter: /^(next\/navigation|next\/link|@\/lib\/wordvault\/set-membership-actions|@\/lib\/supabase\/client|@\/lib\/srs\/flush-actions|@\/components\/wordvault\/hooks\/useSpeech)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onResolve({ filter: /^\.\/useSpeech$/ }, () => ({ path: '@/components/wordvault/hooks/useSpeech', namespace: 'double' }))
        b.onResolve({ filter: /^\.\/flush-actions$/ }, () => ({ path: '@/lib/srs/flush-actions', namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path], loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="top" tabindex="-1"></div><div id="root"></div><script>${out.outputFiles[0].text.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

export const CANON_A = { setId: A, words: ['flooding', 'harvest', 'satellite', 'soybean'], contexts: { harvest: 'The harvest arrived late after the flooding.' } }
export const CANON_B = { setId: B, words: ['harvest', 'drought', 'hailstorm'] }

let server: http.Server
let browser: Browser
let page: Page
let url = ''
let external = 0
const pageErrors: string[] = []

beforeAll(async () => {
  const html = await buildHarness(APP_CSS)
  if (SHOTS) mkdirSync(SHOTS, { recursive: true })
  server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
  browser = await chromium.launch()
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  page.on('pageerror', (e) => pageErrors.push(String(e)))
  await page.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : (external++, r.abort())))
}, 120_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
  expect(external).toBe(0)
  expect(pageErrors).toEqual([])
})

beforeEach(async () => {
  await page.goto(url)
  await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready)
})

type W = Window & { __calls: { filter: string; resolve: (v: unknown) => void; reject: (e: unknown) => void }[]; __nav: unknown[]; __mount: (p: object) => void; __unmount: () => void; __defaultAction?: number; __supabase?: number }
const mount = (p: object) => page.evaluate((x) => (window as unknown as W).__mount(x), p)
const calls = () => page.evaluate(() => (window as unknown as W).__calls.map((c) => c.filter))
const settle = (i: number, v: unknown) => page.evaluate(([n, x]) => (window as unknown as W).__calls[n as number].resolve(x), [i, v] as const)
const fail = (i: number) => page.evaluate((n) => (window as unknown as W).__calls[n].reject(new Error('net')), i)
const tick = () => page.evaluate(() => new Promise((r) => setTimeout(r, 40)))
const ids = async () => (await page.getByTestId('word-row').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-id'))))).sort((a, b) => a - b)
const retryBtn = () => page.getByTestId('vocab-set-membership-retry')
const status = () => page.getByTestId('vocab-set-membership-retry-status').innerText()
const failedNote = () => page.getByTestId('vocab-set-membership-failed')
const nav = () => page.evaluate(() => (window as unknown as W).__nav)
const FAILED_A = { setId: A, error: true }

describe('실패한 지금 세트 → 같은 조건으로 명시적 다시 읽기', () => {
  it('서버 첫 값이 실패 → 일부만(부분) · 다시 읽기 → 정본 전체 · 출처 문장 · 안내 사라짐, 자동 재시도 0', async () => {
    await mount({ qs: `filter=set:${A}`, setMembership: FAILED_A })
    await tick()
    expect(await ids()).toEqual([1])
    expect(await failedNote().count()).toBe(1)
    expect(await calls()).toEqual([])
    await retryBtn().click()
    await tick()
    expect(await calls()).toEqual([`set:${A}`])
    expect(await retryBtn().getAttribute('aria-busy')).toBe('true')
    expect(await status()).toContain('다시 읽고 있어요')
    await settle(0, CANON_A)
    await tick()
    expect(await ids()).toEqual([1, 2, 3])
    expect(await failedNote().count()).toBe(0)
    // 펼친 행에서 정본 응답의 출처 문장(예문)이 돌아온다
    await page.locator('[data-testid="word-row"][data-id="2"] [aria-expanded]').first().click()
    expect(await page.locator('#root').innerText()).toContain('The harvest arrived late after the flooding.')
    expect(await calls()).toEqual([`set:${A}`])
  })

  it('칩으로 고른 세트의 조회가 실패(기존 경로) → 같은 세트에서 다시 읽기 가능', async () => {
    await mount({ qs: '' })
    await page.getByRole('tab', { name: /기사 A/ }).click()
    await tick()
    await fail(0)
    await tick()
    expect(await ids()).toEqual([1])
    await retryBtn().click()
    await settle(1, CANON_A)
    await tick()
    expect(await ids()).toEqual([1, 2, 3])
    expect(await calls()).toEqual([`set:${A}`, `set:${A}`])
  })

  it('다시 읽기도 실패 → 부분 안내 유지 · 「이번에도 읽지 못했어요」 · 다시 시도 가능(두 번째 다시 읽기 → 성공)', async () => {
    await mount({ qs: `filter=set:${A}`, setMembership: FAILED_A })
    await retryBtn().click()
    await fail(0)
    await tick()
    expect(await ids()).toEqual([1])
    expect(await failedNote().count()).toBe(1)
    expect(await status()).toContain('이번에도 읽지 못했어요')
    expect(await retryBtn().getAttribute('aria-disabled')).toBeNull()
    await retryBtn().click()
    await settle(1, CANON_A)
    await tick()
    expect(await ids()).toEqual([1, 2, 3])
  })

  it('정본 응답이 null 이면 기존 성공 경로 그대로(빈 정본 = 이 세트에서 저장한 단어만, 실패 안내 없음)', async () => {
    await mount({ qs: `filter=set:${A}`, setMembership: FAILED_A })
    await retryBtn().click()
    await settle(0, null)
    await tick()
    expect(await failedNote().count()).toBe(0)
    expect(await ids()).toEqual([1])
  })
})

describe('진행 중 한 번만', () => {
  it('같은 프레임 클릭 두 번 · Enter · Space 반복 → 조회 1 · 초점 유지', async () => {
    await mount({ qs: `filter=set:${A}`, setMembership: FAILED_A })
    await retryBtn().evaluate((b) => { (b as HTMLButtonElement).click(); (b as HTMLButtonElement).click() })
    await retryBtn().focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Space')
    await tick()
    expect(await calls()).toEqual([`set:${A}`])
    expect(await page.evaluate(() => document.activeElement?.getAttribute('data-testid'))).toBe('vocab-set-membership-retry')
  })
})

describe('조건 보존', () => {
  it('q · level · 가리기 · 선택 세트 그대로, 이동(push/replace) 0', async () => {
    await mount({ qs: `filter=set:${B}&q=har&level=B1`, setMembership: { setId: B, error: true } })
    await tick()
    // B 에서 저장한 것 중 q=har · B1: harvest(2)
    expect(await ids()).toEqual([2])
    await page.keyboard.press('h')
    const hiddenBefore = await page.locator('[aria-pressed="true"]').count()
    await retryBtn().click()
    await settle(0, CANON_B)
    await tick()
    expect(await ids()).toEqual([2])
    expect(await page.getByRole('searchbox').or(page.locator('input[type="search"], input[type="text"]')).first().inputValue()).toBe('har')
    expect(await page.locator('[aria-pressed="true"]').count()).toBe(hiddenBefore)
    expect(await page.getByRole('tab', { name: /기사 B/ }).getAttribute('aria-selected')).toBe('true')
    expect(await nav()).toEqual([])
  })
})

describe('늦은 옛 응답은 지금 화면을 바꾸지 않는다', () => {
  it('A 다시 읽기 대기 → B 칩 → A 의 늦은 성공은 B 에 들어가지 않는다', async () => {
    await mount({ qs: `filter=set:${A}`, setMembership: FAILED_A })
    await retryBtn().click()
    await page.getByRole('tab', { name: /기사 B/ }).click()
    await tick()
    await settle(0, CANON_A)
    await tick()
    expect(await ids()).toEqual([2, 4, 5])
    const bi = (await calls()).indexOf(`set:${B}`)
    await settle(bi, CANON_B)
    await tick()
    expect(await ids()).toEqual([2, 4, 5])
    expect(await page.locator('#root').innerText()).not.toContain('The harvest arrived late')
  })

  it('A 다시 읽기 대기 → B → A(새 조회 대기): 옛 A 다시 읽기의 늦은 성공은 새 A 결과로 쓰이지 않는다', async () => {
    await mount({ qs: `filter=set:${A}`, setMembership: FAILED_A })
    await retryBtn().click()
    await page.getByRole('tab', { name: /기사 B/ }).click()
    await tick()
    await page.getByRole('tab', { name: /기사 A/ }).click()
    await tick()
    await settle(0, { setId: A, words: ['flooding', 'harvest', 'satellite', 'drought'] })
    await tick()
    expect(await ids()).not.toContain(4)
    // Root ABA: B 응답 전에 A 로 돌아오면 A 는 여전히 같은 실패 객체 F — 지금 A 의 다시 읽기는 준비 상태이고 새 조회가 정확히 1회 간다
    expect(await retryBtn().getAttribute('aria-busy')).toBeNull()
    expect(await retryBtn().getAttribute('aria-disabled')).toBeNull()
    const before = (await calls()).length
    await retryBtn().evaluate((b) => { (b as HTMLButtonElement).click(); (b as HTMLButtonElement).click() })
    await tick()
    expect((await calls()).slice(before)).toEqual([`set:${A}`])
    expect(await retryBtn().getAttribute('aria-busy')).toBe('true')
    await settle(before, CANON_A)
    await tick()
    expect(await ids()).toEqual([1, 2, 3])
  })

  it('A 다시 읽기 대기 중 서버가 새 prop(A 정본)을 주면 늦은 다시 읽기 실패가 그것을 덮지 않는다', async () => {
    await mount({ qs: `filter=set:${A}`, setMembership: FAILED_A })
    await retryBtn().click()
    await mount({ qs: `filter=set:${A}`, setMembership: { setId: A, words: ['flooding', 'satellite'] } })
    await tick()
    await fail(0)
    await tick()
    expect(await ids()).toEqual([1, 3])
    expect(await failedNote().count()).toBe(0)
  })

  it('A 다시 읽기 대기 중 서버가 새 실패 prop 을 주면 옛 다시 읽기의 늦은 성공은 무시 · 새 실패에서 다시 읽기 가능', async () => {
    await mount({ qs: `filter=set:${A}`, setMembership: FAILED_A })
    await retryBtn().click()
    await mount({ qs: `filter=set:${A}`, setMembership: { setId: A, error: true } })
    await tick()
    await settle(0, CANON_A)
    await tick()
    expect(await ids()).toEqual([1])
    expect(await retryBtn().getAttribute('aria-busy')).toBeNull()
    await retryBtn().click()
    expect(await calls()).toEqual([`set:${A}`, `set:${A}`])
  })

  it('언마운트 뒤 늦은 응답 · 기본 서버 action · supabase 호출 0', async () => {
    await mount({ qs: `filter=set:${A}`, setMembership: FAILED_A })
    await retryBtn().click()
    await page.evaluate(() => (window as unknown as W).__unmount())
    await settle(0, CANON_A)
    await tick()
    expect(await page.evaluate(() => [(window as unknown as W).__defaultAction ?? 0, (window as unknown as W).__supabase ?? 0])).toEqual([0, 0])
  })
})

describe('현재 목록의 선택과 선택 듣기', () => {
  const selectedListen = () => page.getByRole('button', { name: /선택 듣기/ })
  const allChoice = () => page.getByRole('checkbox', { name: '전체 선택 토글' })
  const selectRow = (id: number) => page.locator(`[data-testid="word-row"][data-id="${id}"]`).getByRole('button', { name: '선택', exact: true }).click()
  const spoken = () => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken)
  const evidence = async (name: string) => {
    if (!SHOTS) return
    const data = await page.evaluate(() => ({
      url: location.href, viewport: { width: innerWidth, height: innerHeight },
      overflowPx: document.documentElement.scrollWidth - innerWidth,
      allChecked: document.querySelector('[aria-label="전체 선택 토글"]')?.getAttribute('aria-checked'),
      selectionText: [...document.querySelectorAll('div')].find((node) => node.childElementCount === 1 && node.textContent?.endsWith('개 선택됨'))?.textContent ?? null,
      listen: [...document.querySelectorAll<HTMLButtonElement>('button')].filter((button) => button.textContent?.includes('선택 듣기')).map((button) => ({ text: button.textContent?.trim(), disabled: button.disabled, width: button.getBoundingClientRect().width, height: button.getBoundingClientRect().height })),
      spoken: (window as unknown as { __spoken: string[] }).__spoken,
    }))
    await page.screenshot({ path: resolve(SHOTS, `${name}.png`) })
    writeFileSync(resolve(SHOTS, `${name}.json`), JSON.stringify({ ...data, pageErrors, external, actualAuthDb: '미실행', speech: '대역', unmeasured: ['정상 Next 전체 경로', '스크린리더', '학습 효과'] }, null, 2))
  }

  for (const width of [1280, 1440]) {
    it(`${width}px 검색에 가려진 선택은 개수·전체 선택·듣기에 들어가지 않는다`, async () => {
      await page.setViewportSize({ width, height: 900 })
      await mount({ qs: '' })
      await selectRow(1)
      await page.getByLabel('단어 검색').fill('harvest')
      await tick()
      expect(await ids()).toEqual([2])
      await evidence(`pc-${width}-filtered-before-select`)
      expect(await allChoice().getAttribute('aria-checked')).toBe('false')
      expect(await selectedListen().isDisabled()).toBe(true)
      expect(await selectedListen().innerText()).toContain('0')
      await allChoice().click()
      expect(await page.locator('[data-id="2"]').getByRole('button', { name: '선택 해제', exact: true }).count()).toBe(1)
      expect(await allChoice().getAttribute('aria-checked')).toBe('true')
      await selectedListen().click()
      expect(await spoken()).toEqual(['harvest'])
      await evidence(`pc-${width}-visible-selection-playing`)
      await page.getByRole('button', { name: '정지', exact: true }).first().click()
      await page.getByLabel('단어 검색').fill('')
      await selectRow(1)
      await page.getByLabel('단어 검색').fill('harvest')
      await tick()
      expect(await allChoice().getAttribute('aria-checked')).toBe('true')
      expect(await selectedListen().innerText()).toContain('1')
      await allChoice().click()
      expect(await allChoice().getAttribute('aria-checked')).toBe('false')
      expect(await selectedListen().isDisabled()).toBe(true)
      expect(await spoken()).toEqual(['harvest'])
      expect(await calls()).toEqual([])
      console.log(`WordVault 선택: ${width}px URL=${url} 검색 뒤 선택=0 현재 목록 전체 선택/해제 정상, 선택 듣기=harvest`)
    })
  }

  it('난이도로 가려진 선택도 선택 듣기를 활성화하지 않는다', async () => {
    await mount({ qs: '' })
    await selectRow(1)
    await page.getByRole('combobox').first().selectOption('c')
    await tick()
    expect(await ids()).toEqual([5])
    expect(await selectedListen().isDisabled()).toBe(true)
    expect(await allChoice().getAttribute('aria-checked')).toBe('false')
    await allChoice().click()
    await selectedListen().click()
    expect(await spoken()).toEqual(['hailstorm'])
  })
})
