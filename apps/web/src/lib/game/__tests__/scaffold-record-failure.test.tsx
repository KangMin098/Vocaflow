// apps/web/src/lib/game/__tests__/scaffold-record-failure.test.tsx
//
// T-0430 — 아케이드 공용 스캐폴드(GamePlayScaffold)는 단어별 저장 **실패**(ok:false · 거부)를 조용히 버리지 않는다.
//   로그인한 주인의 유효한 판에서 실패하면 기존 결합 고지(role=status)에 「N개는 저장 결과를 확인하지 못했어요 · 복습 일정에 반영됐는지 알 수 없어요」.
//   F01(독립 리뷰) — 응답만 잃었을 수 있으므로 「반영되지 않았어요」 · 「저장하지 못해」(없음 단정) · 「저장했어요」(확정) 를 말하지 않는다.
//   세지 않는 것: identity-changed(계정 경계가 따로 다룸) · 주인 없음(손님 맛보기 — 「로그인이 필요합니다」가 정상) ·
//   판이 무효가 된 뒤의 늦은 결과. 다시 시도하지 않는다. 승격 · not-mine 고지는 그대로.
// 실제 play-scaffold.tsx 를 chromium 에 마운트한다. 이중: 단어 스코프 · 세션 기록기(결과 약속을 시험이 끝낸다) · 브리핑 ·
//   일시정지 · 리소스 · 라우터. 실제 Auth · DB 0. SCAFFOLD_SRC 로 기준 커밋 원본을 넣으면 같은 시나리오로 기준선을 잰다.
//   APP_CSS(컴파일된 앱 CSS) + SHOTS(폴더)가 있으면 PC 1280 · 1440 고지 화면을 찍고 잰다.
import fs from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../..')
const SCAFFOLD = 'src/lib/game/play-scaffold.tsx'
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
  'next/navigation': `export function useRouter() { return { push() {}, replace() {}, refresh() {}, prefetch() {}, back() {} } }
export function useSearchParams() { return new URLSearchParams('') }
export function usePathname() { return '/play/cascade' }`,
  '@/lib/game/use-word-scope': `export function useGameWordScope() { return window.__scope }`,
  '@/lib/game/use-session-recorder': `export function useGameSessionRecorder() {
  return {
    status: 'same', flush() {}, countCorrect() {}, countWrong() {},
    owner: () => window.__owner,
    active: () => window.__active,
    result: (input) => window.__defer(input.word),
  }
}`,
  '@/components/game/brief/InGameBrief': `export default function InGameBrief() { return null }
export function useBriefGate() { return { phase: 'ready' } }`,
  '@/components/game/_shared/PauseControl': `export function GamePauseControl() { return null }`,
  '@/components/layout/ResourceContext': `export function ResourceContext() { return null }`,
  '@/components/game/GameIdentityNotice': `export function GameIdentityNotice() { return null }`,
  '@/components/game/_shared/gamekit': `import { createElement } from 'react'
export function GameLoading(p) { return createElement('div', { 'data-testid': 'loading' }, p.message) }
export function NotEnoughWords() { return null }`,
}

const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { GamePlayScaffold } from '@/lib/game/play-scaffold'
window.__pending = []
window.__defer = (name) => new Promise((res, rej) => { window.__pending.push({ name, res, rej }) })
window.__scope = { loading: false, insufficient: false, demo: false, kind: 'mine', words: [{ en: 'harbor', ko: '항구' }, { en: 'lantern', ko: '등불' }, { en: 'tide', ko: '조수' }, { en: 'anchor', ko: '닻' }], title: '내 단어', subtitle: '4개', chapter: null, viewerId: 'owner-a' }
window.__owner = 'owner-a'
window.__active = true
let root = null
window.__mount = () => {
  root = createRoot(document.getElementById('root'))
  flushSync(() => root.render(createElement(GamePlayScaffold, { module: 'cascade', label: 'Cascade', render: (a) => { window.__api = a; return createElement('div', { 'data-testid': 'game', style: { width: '100%', height: '100%', background: '#1b1712' } }, 'GAME') } })))
}
window.__unmount = () => { flushSync(() => root.unmount()); root = null }
window.__ready = true`

async function build(css: string): Promise<string> {
  const override = process.env.SCAFFOLD_SRC
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true, write: false, format: 'iife', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
    plugins: [{
      name: 'doubles',
      setup(b) {
        const names = Object.keys(DOUBLES).map((n) => n.replace(/[/.@]/g, (c) => '\\' + c)).join('|')
        b.onResolve({ filter: new RegExp(`^(${names})$`) }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path], loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => {
          const rel = 'src/' + a.path.slice(2)
          if (override && (rel === SCAFFOLD || rel + '.tsx' === SCAFFOLD)) return { path: resolve(override) }
          return b.resolve('./' + rel, { resolveDir: WEB, kind: a.kind })
        })
      },
    }],
  })
  const js = out.outputFiles[0].text
  return `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><style>${css}</style></head><body><a href="#" id="before">앞 링크</a><div id="root"></div><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

type W = Window & {
  __ready?: boolean
  __pending: Array<{ name: string; res: (v: unknown) => void; rej: (e: unknown) => void }>
  __owner: string | null
  __active: boolean
  __scope: Record<string, unknown>
  __api: { onCorrect: (w: { en: string }) => void; onWrong: (w: { en: string }) => void }
  __mount: () => void
  __unmount: () => void
}

const CSS = process.env.APP_CSS ? fs.readFileSync(resolve(process.env.APP_CSS), 'utf8') : ''
const SHOTS = process.env.SHOTS ? resolve(process.env.SHOTS) : null
let browser: Browser
let page: Page
let server: http.Server
let origin = ''
let external = 0

beforeAll(async () => {
  const html = await build(CSS)
  server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  browser = await chromium.launch()
  page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  await page.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : (external++, r.abort())))
}, 120_000)
afterAll(async () => {
  await browser?.close()
  server?.close()
  expect(external).toBe(0)
})

const tick = () => page.evaluate(() => new Promise((r) => setTimeout(r, 30)))
const errors: string[] = []
async function open(setup?: (w: W) => void) {
  await page.goto(origin + '/')
  await page.waitForFunction(() => (window as unknown as W).__ready)
  if (setup) await page.evaluate(`(${setup.toString()})(window)`)
  await page.evaluate(() => (window as unknown as W).__mount())
  await tick()
}
const answer = async (word: string, ok = true) => { await page.evaluate(([w, c]) => { const a = (window as unknown as W).__api; if (c) a.onCorrect({ en: w as string }); else a.onWrong({ en: w as string }) }, [word, ok] as const); await tick() }
async function settle(word: string, how: { value?: unknown; reject?: string }) {
  await page.evaluate(([w, h]) => {
    const p = (window as unknown as W).__pending.find((x) => x.name === w)
    if (!p) throw new Error('no pending ' + w)
    ;(window as unknown as W).__pending.splice((window as unknown as W).__pending.indexOf(p), 1)
    const hh = h as { value?: unknown; reject?: string }
    if (hh.reject) p.rej(new Error(hh.reject)); else p.res(hh.value)
  }, [word, how] as const)
  await tick()
}
const notice = async () => { const l = page.getByRole('status'); return (await l.count()) ? (await l.first().innerText()).trim() : null }
const FAIL = (n: number) => `${n}개는 저장 결과를 확인하지 못했어요 · 복습 일정에 반영됐는지 알 수 없어요`
/** F01 반례 — 결과를 모르는데 확정(저장됨) · 부재(반영 안 됨 · 저장 못 함)를 단정하는 문구 */
const assertNeutral = (text: string | null) => {
  expect(text).not.toBeNull()
  for (const banned of ['반영되지 않았', '저장하지 못해', '저장했어요', '저장됐어요', '반영됐어요']) expect(text).not.toContain(banned)
}
const UPDATE_FAILED = { value: { ok: false, error: 'update failed' } }

beforeEach(() => {
  errors.length = 0
  page.removeAllListeners('pageerror')
  page.on('pageerror', (e) => errors.push(String(e)))
})

describe('저장 실패는 조용히 버려지지 않는다', () => {
  it('ok:false → 중립 고지 「1개는 저장 결과를 확인하지 못했어요」', async () => {
    await open()
    expect(await notice()).toBeNull()
    await answer('harbor')
    await settle('harbor', UPDATE_FAILED)
    expect(await notice()).toBe(FAIL(1))
    assertNeutral(await notice())
  })

  it('거부(reject) → 같은 고지 · 처리 안 된 거부 없음', async () => {
    await open()
    await answer('lantern', false)
    await settle('lantern', { reject: 'network down' })
    expect(await notice()).toBe(FAIL(1))
    assertNeutral(await notice())
    expect(errors).toEqual([])
  })

  it('같은 단어 두 번 실패 = 1, 다른 단어 = 2', async () => {
    await open()
    await answer('harbor'); await settle('harbor', UPDATE_FAILED)
    await answer('HARBOR'); await settle('HARBOR', UPDATE_FAILED)
    expect(await notice()).toBe(FAIL(1))
    await answer('tide'); await settle('tide', { reject: 'x' })
    expect(await notice()).toBe(FAIL(2))
  })
})

describe('세지 않는 것', () => {
  it('identity-changed 는 세지 않는다(계정 경계가 따로 다룸)', async () => {
    await open()
    await answer('harbor'); await settle('harbor', { value: { ok: false, error: 'identity-changed' } })
    expect(await notice()).toBeNull()
  })

  it('주인 없음(손님 맛보기): 「로그인이 필요합니다」 · 거부 모두 세지 않는다', async () => {
    await open((w) => { w.__owner = null; (w.__scope as { viewerId: unknown }).viewerId = null })
    await answer('harbor'); await settle('harbor', { value: { ok: false, error: '로그인이 필요합니다.' } })
    await answer('tide'); await settle('tide', { reject: 'x' })
    expect(await notice()).toBeNull()
  })

  it('판이 무효가 된 뒤 늦게 온 실패는 세지 않는다', async () => {
    await open()
    await answer('harbor')
    await page.evaluate(() => { (window as unknown as W).__active = false })
    await settle('harbor', UPDATE_FAILED)
    expect(await notice()).toBeNull()
  })
})

describe('회귀 — 기존 고지는 그대로, 함께 오면 모두 말한다', () => {
  it('승격 · not-mine 은 기존 문구, 실패와 함께면 셋 다', async () => {
    await open()
    await answer('harbor'); await settle('harbor', { value: { ok: true, updated: true, promoted: true } })
    expect(await notice()).toBe('1개를 내 단어장에 담았어요 · 이제 복습에도 나옵니다')
    await answer('tide'); await settle('tide', { value: { ok: true, updated: false, reason: 'not-mine' } })
    expect(await notice()).toBe('1개를 내 단어장에 담았어요 · 이제 복습에도 나옵니다 · 1개는 아직 내 단어가 아니어서 복습 일정에는 반영되지 않아요')
    await answer('anchor'); await settle('anchor', UPDATE_FAILED)
    expect(await notice()).toBe(`1개를 내 단어장에 담았어요 · 이제 복습에도 나옵니다 · 1개는 아직 내 단어가 아니어서 복습 일정에는 반영되지 않아요 · ${FAIL(1)}`)
  })

  it('성공(updated)만 있으면 고지 없음', async () => {
    await open()
    await answer('harbor'); await settle('harbor', { value: { ok: true, updated: true } })
    expect(await notice()).toBeNull()
  })
})

describe.skipIf(!SHOTS || !CSS)('PC 1280 · 1440 — 실패 고지 화면(실제 앱 CSS)', () => {
  it.each([1280, 1440])('%ipx: 고지 보임 · 잘림 없음 · 가로 넘침 0 · 페이지 오류 0 · 게임 입력을 막지 않음', async (width) => {
    await page.setViewportSize({ width, height: 720 })
    await open()
    await answer('harbor'); await settle('harbor', UPDATE_FAILED)
    await answer('tide'); await settle('tide', { value: { ok: true, updated: false, reason: 'not-mine' } })
    const box = await page.getByRole('status').first().evaluate((el) => {
      const r = el.getBoundingClientRect(); const cs = getComputedStyle(el)
      return { top: r.top, left: r.left, right: r.right, w: r.width, h: r.height, clippedX: el.scrollWidth > el.clientWidth + 1, clippedY: el.scrollHeight > el.clientHeight + 1, live: el.getAttribute('aria-live'), pe: cs.pointerEvents, color: cs.color, bg: cs.backgroundColor, vw: innerWidth }
    })
    expect(box.left).toBeGreaterThanOrEqual(0)
    expect(box.right).toBeLessThanOrEqual(box.vw)
    expect(box.clippedX || box.clippedY).toBe(false)
    expect(box.live).toBe('polite')
    expect(box.pe).toBe('none')
    expect(box.color).toBe('rgb(243, 231, 210)')
    const ov = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: innerWidth }))
    expect(ov.doc).toBeLessThanOrEqual(ov.vw)
    expect(errors).toEqual([])
    fs.mkdirSync(SHOTS!, { recursive: true })
    await page.screenshot({ path: resolve(SHOTS!, `pc-${width}-save-failed-notice.png`) })
    fs.writeFileSync(resolve(SHOTS!, `pc-${width}-measure.json`), JSON.stringify({ box, ov, errors }, null, 2))
  })
})
