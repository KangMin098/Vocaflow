// apps/web/src/components/flashcard/__tests__/session-keyboard-modifier-guard.test.tsx
//
// T-0479 — 플래시카드 세션의 전역 단축키는 조합키(Ctrl · Cmd · Alt) · 입력 조합(isComposing) · 누르고 있는 반복(repeat)을
//   학습자의 평가로 기록하지 않는다. 평범한 1~4 · Space 는 그대로다.
//   실제 FlashcardSession + 실제 useFlashcardSession + 실제 applyReview · pushPendingResult(브라우저 localStorage srs_pending)를 esbuild 로 묶어
//   127.0.0.1 정적 서버 + Playwright chromium 에 마운트하고, 실제 KeyboardEvent 를 window 로 보낸다.
//   대역: next/navigation · next/link · flushPendingSession · useSrsFlushOnLeave · useNextAction(서버 경계) — 실제 Auth · DB · 네트워크 0.
//   FLASHCARD_SESSION_SOURCE=<path> 로 다른 FlashcardSession 사본(예: 기준 커밋 판)을 묶는다(반례 확인용).
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import type { Browser, Page } from '@playwright/test'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, '../../../..')
const req = createRequire(path.join(web, 'package.json'))
const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
const esbuild = createRequire(req.resolve('vite'))('esbuild') as { build: (o: Record<string, unknown>) => Promise<unknown> }

const DOUBLES: Record<string, string> = {
  'nav.ts': `
const router = { push: () => {}, replace: () => {}, back: () => {}, refresh: () => {}, prefetch: () => {} }
export function useRouter() { return router }
export function usePathname() { return '/flashcard/play' }
export function useSearchParams() { return new URLSearchParams() }
`,
  'link.ts': `
import { createElement } from 'react'
export default function Link({ href, children, prefetch, ...rest }) { return createElement('a', { href, ...rest }, children) }
`,
  'flush.ts': `export async function flushPendingSession() { globalThis.__flushes = (globalThis.__flushes ?? 0) + 1 }
export function flushScopedPending(owner, keys, options) { return new Promise((resolve, reject) => globalThis.__scopedCalls.push({ owner, keys: [...keys], options, resolve, reject })) }`,
  'score.ts': `export function useRecordGameScore() {}`,
  'leave.ts': `export function useSrsFlushOnLeave() {}`,
  'next-action.ts': `export function useNextAction() { return null }`,
}

const ENTRY = `
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { FlashcardSession } from '@/components/flashcard/FlashcardSession'
import { FlashcardViewerGate } from '@/components/flashcard/FlashcardViewerGate'
import { StoryAuthSourceContext } from '@/components/library/story/use-story-auth-guard'
import { getPendingResults, pushPendingResult, setSrsQueueOwner } from '@/lib/srs/session-storage'
import { createNewCard } from '@/lib/srs'
import { createInitialSRS } from '@/lib/srs/sm2'
const word = (i) => ({
  id: 'w' + i, text: 'word' + i, meaning: '뜻' + i, pronunciation: '', pos: 'noun',
  exampleSentence: '', exampleSentenceWithBlank: '', textId: 't', textTitle: 'T', textChapter: '1',
  srs: createInitialSRS(), srsV2: createNewCard('w' + i, new Date('2026-11-01T00:00:00Z')),
})
// 대기열 원본(localStorage srs_pending) — 주인 필터 없이 실제로 쌓인 평가를 센다
window.__pending = () => JSON.parse(localStorage.getItem('srs_pending') ?? '[]').map((p) => ({ word: p.word, rating: p.rating }))
// 늦게 불린 이전 카드 콜백의 회귀에서, 실제 세션이 등록한 마지막 키 핸들러를 보존한다.
const addListener = window.addEventListener.bind(window)
window.addEventListener = (type, handler, options) => {
  if (type === 'keydown') window.__lastKeydown = handler
  addListener(type, handler, options)
}
const root = createRoot(document.getElementById('root'))
window.__scopedCalls = []
const authListeners = new Set()
const auth = { subscribe(fn) { authListeners.add(fn); return () => authListeners.delete(fn) }, currentUserId: async () => 'owner-a', testOnlyKnownUserId: () => 'owner-a' }
const renderAck = (words) => root.render(<StrictMode><StoryAuthSourceContext.Provider value={auth}><FlashcardViewerGate viewerId="owner-a" reopenHref="/flashcard/play"><FlashcardSession initialWords={words} backHref="/text/reading?from=cards" /></FlashcardViewerGate></StoryAuthSourceContext.Provider></StrictMode>)
window.__startAck = (kind = 'normal', count = 1) => {
  setSrsQueueOwner('owner-a')
  const words = Array.from({ length: count }, (_, i) => word(i + 1))
  if (kind === 'legacy') words[words.length - 1].srsV2 = undefined
  if (kind === 'quota') {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) { if (key === 'srs_pending') throw new DOMException('full', 'QuotaExceededError'); original.call(this, key, value) }
  }
  renderAck(words)
}
window.__replaceAckMaterial = () => renderAck([word(4)])
window.__leaveAck = () => root.render(<p>left</p>)
window.__loseOwnQueue = () => { const first = getPendingResults()[0]; localStorage.removeItem('srs_pending'); if (first) pushPendingResult({ ...first, cardId: 'other', word: 'other' }) }
window.__changeAckOwner = () => { setSrsQueueOwner('owner-b'); for (const fn of authListeners) fn({ event: 'SIGNED_IN', userId: 'owner-b' }) }
window.__settleAck = (index, outcome) => window.__scopedCalls[index].resolve(outcome)
window.__rejectAck = (index) => window.__scopedCalls[index].reject(new Error('PRIVATE_SERVER_ERROR'))
window.__renderSession = (patch = {}) => root.render(<StrictMode><FlashcardSession initialWords={[word(1), word(2), word(3)]} {...patch} /></StrictMode>)
window.__replaceMaterial = () => window.__renderSession({ initialWords: [word(4), word(5)] })
window.__reviseMaterial = () => window.__renderSession({ initialWords: [{ ...word(1), meaning: '새 뜻', exampleSentence: 'A revised example.' }, word(2), word(3)] })
window.__renderSession()
`

/** 실제 앱 CSS(globals.css 를 tailwind 로 컴파일한 파일) — 있으면 PC 증거 블록이 돈다(없으면 NOT_RUN · 통과로 세지 않는다) */
const APP_CSS = process.env.FLASHCARD_CSS
const SHOTS = process.env.FLASHCARD_SHOTS

let browser: Browser
let server: http.Server
let url = ''
let externalRequests = 0

beforeAll(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fc-keys-'))
  for (const [f, src] of Object.entries(DOUBLES)) fs.writeFileSync(path.join(dir, f), src)
  fs.writeFileSync(path.join(dir, 'entry.tsx'), ENTRY)
  await esbuild.build({
    entryPoints: [path.join(dir, 'entry.tsx')],
    bundle: true,
    outdir: dir,
    entryNames: 'app',
    format: 'esm',
    jsx: 'automatic',
    logLevel: 'error',
    banner: { js: 'globalThis.process ??= { env: {} };' },
    define: { 'process.env.NODE_ENV': '"development"' },
    nodePaths: [path.join(web, 'node_modules')],
    loader: { '.module.css': 'local-css', '.css': 'empty' },
    alias: {
      'next/navigation': path.join(dir, 'nav.ts'),
      'next/link': path.join(dir, 'link.ts'),
      '@/lib/srs/flush-session': path.join(dir, 'flush.ts'),
      '@/hooks/useSrsFlushOnLeave': path.join(dir, 'leave.ts'),
      '@/lib/recommend/use-next-action': path.join(dir, 'next-action.ts'),
      '@/lib/scores/record-score': path.join(dir, 'score.ts'),
      ...(process.env.FLASHCARD_SESSION_SOURCE
        ? { '@/components/flashcard/FlashcardSession': path.resolve(process.env.FLASHCARD_SESSION_SOURCE) }
        : {}),
      '@': path.join(web, 'src'),
    },
  })
  if (APP_CSS) fs.copyFileSync(APP_CSS, path.join(dir, 'tw.css'))
  fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><html lang="ko"><head><meta charset="utf-8">${APP_CSS ? '<link rel="stylesheet" href="tw.css">' : ''}<link rel="stylesheet" href="app.css"></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>`)
  server = http.createServer((q, s) => {
    const f = path.join(dir, new URL(q.url ?? '/', 'http://x').pathname.slice(1) || 'index.html')
    if (!f.startsWith(dir) || !fs.existsSync(f)) return void (s.writeHead(404), s.end())
    s.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' })
    s.end(fs.readFileSync(f))
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  url = `http://127.0.0.1:${(server.address() as { port: number }).port}/`
  browser = await chromium.launch()
}, 120_000)

afterAll(async () => {
  await browser?.close()
  await new Promise<void>((r) => (server ? server.close(() => r()) : r()))
  expect(externalRequests).toBe(0)
})

const RATING_BAR = '[aria-label="SRS 평가"]'

/** 새 판을 열고 회상 3초 → 평범한 Space 로 뒤집어 평가 단계(SRS 평가 막대)까지 간다 */
async function openFlipped(width = 1280): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route('**/*', (route) => route.request().url().startsWith(url) ? route.continue() : (externalRequests++, route.abort()))
  await page.goto(url)
  await page.evaluate(() => { sessionStorage.clear(); localStorage.clear() })
  await page.reload()
  await page.waitForTimeout(3_400)
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await page.keyboard.press('Space')
  await page.locator(RATING_BAR).waitFor({ state: 'visible', timeout: 5_000 })
  expect(errors).toEqual([])
  return page
}
const pending = (page: Page) => page.evaluate(() => (window as unknown as { __pending: () => { word: string; rating: number }[] }).__pending())
type KeyInit = { key: string; code: string; isComposing?: boolean; repeat?: boolean }
const dispatch = (page: Page, init: KeyInit): Promise<void> =>
  page.evaluate((i: KeyInit) => { window.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...i })) }, init)

type AckWindow = Window & {
  __startAck: (kind?: string, count?: number) => void
  __changeAckOwner: () => void
  __replaceMaterial: () => void
  __replaceAckMaterial: () => void
  __leaveAck: () => void
  __loseOwnQueue: () => void
  __rejectAck: (index: number) => void
  __settleAck: (index: number, outcome: unknown) => void
  __scopedCalls: { owner: string; keys: string[]; options?: { includeUnscoped?: boolean } }[]
  __flushes?: number
}
async function completeForAck(kind = 'normal', count = 1): Promise<Page> {
  const page = await browser.newPage()
  await page.route('**/*', (route) => route.request().url().startsWith(url) ? route.continue() : (externalRequests++, route.abort()))
  await page.goto(url)
  await page.evaluate(([k, n]) => { localStorage.clear(); (window as unknown as AckWindow).__startAck(k as string, n as number) }, [kind, count])
  for (let i = 0; i < count; i++) {
    if (i > 0) await page.getByLabel(`${i + 1}번째 카드, 총 ${count}개`).waitFor()
    await page.waitForTimeout(3_400)
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    await page.keyboard.press('Space')
    await page.keyboard.press('Digit3')
    if (kind === 'missing' && i === count - 1) await page.evaluate(() => (window as unknown as AckWindow).__loseOwnQueue())
  }
  await page.getByRole('heading', { name: /^(모두 기억해 냈어요|오늘의 학습이 완료됐어요)$/ }).waitFor()
  return page
}

describe('Flashcard 완료 저장 ACK', () => {
  it('원래 평가만 한 번 확인하고, 응답 전 완료 활동과 저장 확인을 구분한다', async () => {
    const page = await completeForAck()
    expect(await page.locator('[data-testid="flashcard-save-status"]').textContent()).toContain('평가 1개의 저장을 확인하고 있어요.')
    const calls = await page.evaluate(() => (window as unknown as AckWindow).__scopedCalls.map(({ owner, keys, options }) => ({ owner, keys, options })))
    expect(calls).toHaveLength(1)
    expect(calls[0].keys).toHaveLength(1)
    expect(calls[0].owner).toBe('owner-a')
    expect(calls[0].options).toEqual({ includeUnscoped: true })
    expect(await page.evaluate(() => (window as unknown as AckWindow).__flushes ?? 0)).toBe(0)
    expect(await page.getByRole('link', { name: 'Workspace 돌아가기' }).getAttribute('href')).toBe('/text/reading?from=cards')
    await page.close()
  }, 15_000)
  it('부분 ACK 뒤 미ACK 원래 키만 재전송하며 같은 task의 중복 클릭은 한 번이다', async () => {
    const page = await completeForAck('normal', 2)
    const original = await page.evaluate(() => (window as unknown as AckWindow).__scopedCalls[0].keys)
    await page.evaluate((key) => (window as unknown as AckWindow).__settleAck(0, { status: 'sent', acked: [key, 'foreign-key'], missing: [] }), original[0])
    const status = page.locator('[data-testid="flashcard-save-status"]')
    await page.getByRole('button', { name: '남은 평가 1개 다시 보내기' }).waitFor()
    expect(await status.textContent()).toContain('평가 2개 중 1개의 저장을 확인했어요.')
    const before = await pending(page)
    await page.getByRole('button', { name: '남은 평가 1개 다시 보내기' }).focus()
    await page.evaluate(() => {
      const button = [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.startsWith('남은 평가'))!
      button.click(); button.click()
    })
    const retry = await page.evaluate(() => (window as unknown as AckWindow).__scopedCalls.map(({ keys }) => keys))
    expect(retry).toEqual([original, [original[1]]])
    expect(await pending(page)).toEqual(before)
    await page.evaluate((key) => (window as unknown as AckWindow).__settleAck(1, { status: 'sent', acked: [key], missing: [] }), original[1])
    await page.waitForFunction(() => document.querySelector('[data-testid="flashcard-save-status"]')?.getAttribute('data-phase') === 'acknowledged')
    expect(await status.textContent()).toContain('평가 2개가 모두 저장됐어요.')
    expect(await page.getByRole('button', { name: /남은 평가/ }).count()).toBe(0)
    expect(await page.evaluate(() => document.activeElement?.getAttribute('role'))).toBe('status')
    await page.close()
  }, 25_000)
  it('적용 없이 ACK된 키(skipped)는 저장으로도 재전송 대상으로도 세지 않는다', async () => {
    const page = await completeForAck('normal', 2)
    const original = await page.evaluate(() => (window as unknown as AckWindow).__scopedCalls[0].keys)
    await page.evaluate((keys) => (window as unknown as AckWindow).__settleAck(0, { status: 'sent', acked: [keys[0]], missing: [], skipped: [keys[1]] }), original)
    await page.waitForFunction(() => document.querySelector('[data-testid="flashcard-save-status"]')?.getAttribute('data-phase') === 'unconfirmed')
    const text = await page.locator('[data-testid="flashcard-save-status"]').textContent()
    expect(text).toContain('평가 2개 중 1개의 저장을 확인했어요.')
    expect(text).toContain('1개는 단어장에 없는 단어라 복습 일정에 저장되지 않았어요')
    expect(text).not.toContain('모두 저장됐어요')
    expect(await page.getByRole('button', { name: /남은 평가/ }).count()).toBe(0)
    expect(await page.evaluate(() => (window as unknown as AckWindow).__scopedCalls.length)).toBe(1)
    await page.close()
  }, 25_000)
  it('skipped와 미확인이 섞이면 미확인 키만 다시 보낸다', async () => {
    const page = await completeForAck('normal', 3)
    const original = await page.evaluate(() => (window as unknown as AckWindow).__scopedCalls[0].keys)
    await page.evaluate((keys) => (window as unknown as AckWindow).__settleAck(0, { status: 'sent', acked: [keys[0]], missing: [], skipped: [keys[1]] }), original)
    await page.getByRole('button', { name: '남은 평가 1개 다시 보내기' }).click()
    const retry = await page.evaluate(() => (window as unknown as AckWindow).__scopedCalls.map(({ keys }) => keys))
    expect(retry[1]).toEqual([original[2]])
    await page.close()
  }, 30_000)
  it.each(['failed', 'no-ack', 'throw'])('%s는 저장 성공이 아니며 서버 오류 원문을 보이지 않는다', async (kind) => {
    const page = await completeForAck()
    await page.evaluate((k) => {
      const w = window as unknown as AckWindow
      if (k === 'throw') w.__rejectAck(0)
      else w.__settleAck(0, { status: k === 'no-ack' ? 'sent' : 'failed', acked: [], missing: [] })
    }, kind)
    await page.getByRole('button', { name: '남은 평가 1개 다시 보내기' }).waitFor()
    const text = await page.locator('[data-testid="flashcard-save-status"]').textContent()
    expect(text).toContain('저장됐는지 확인하지 못했어요.')
    expect(text).not.toContain('모두 저장됐어요')
    expect(text).not.toContain('PRIVATE_SERVER_ERROR')
    await page.close()
  }, 15_000)
  it.each(['owner', 'material', 'leave'])('%s 변경 뒤 늦은 전체 ACK는 옛 완료를 되살리지 않는다', async (kind) => {
    const page = await completeForAck()
    await page.evaluate((k) => {
      const w = window as unknown as AckWindow
      if (k === 'owner') w.__changeAckOwner()
      else if (k === 'material') w.__replaceAckMaterial()
      else w.__leaveAck()
    }, kind)
    if (kind === 'owner') await page.getByRole('heading', { name: '로그인 상태가 바뀌었어요' }).waitFor()
    if (kind === 'material') await page.getByLabel('word4 — 카드 뒤집어 정답 확인').waitFor()
    if (kind === 'leave') await page.getByText('left', { exact: true }).waitFor()
    await page.evaluate(() => {
      const w = window as unknown as AckWindow
      w.__settleAck(0, { status: 'sent', acked: w.__scopedCalls[0].keys, missing: [] })
    })
    await page.waitForTimeout(100)
    expect(await page.locator('[data-testid="flashcard-save-status"]').count()).toBe(0)
    expect(await page.getByText(/모두 저장됐어요/).count()).toBe(0)
    await page.close()
  }, 15_000)
  it.each(['quota', 'legacy', 'missing'])('%s: 범위 키가 없어진 완료도 기존 전송 1회는 보존하되 ACK로 추론하지 않는다', async (kind) => {
    const page = await completeForAck(kind)
    await page.waitForFunction(() => document.querySelector('[data-testid="flashcard-save-status"]')?.getAttribute('data-phase') === 'unconfirmed')
    const calls = await page.evaluate(() => ({ generic: (window as unknown as AckWindow).__flushes ?? 0, scoped: (window as unknown as AckWindow).__scopedCalls.length }))
    expect(calls).toEqual({ generic: 1, scoped: 0 })
    expect(await page.locator('[data-testid="flashcard-save-status"]').textContent()).not.toContain('모두 저장됐어요')
    if (kind !== 'missing') expect(await page.getByRole('button', { name: /남은 평가/ }).count()).toBe(0)
    if (kind === 'missing') expect(await pending(page)).toEqual([{ word: 'other', rating: 3 }])
    await page.close()
  }, 15_000)
  it('비FSRS 카드가 섞이면 생성 키가 모두 ACK여도 전체 평가 저장으로 말하지 않는다', async () => {
    const page = await completeForAck('legacy', 2)
    await page.evaluate(() => {
      const w = window as unknown as AckWindow
      w.__settleAck(0, { status: 'sent', acked: w.__scopedCalls[0].keys, missing: [] })
    })
    await page.waitForFunction(() => document.querySelector('[data-testid="flashcard-save-status"]')?.getAttribute('data-phase') === 'unconfirmed')
    expect(await page.locator('[data-testid="flashcard-save-status"]').textContent()).toContain('평가 2개 중 1개의 저장을 확인했어요.')
    expect(await page.getByRole('button', { name: /남은 평가/ }).count()).toBe(0)
    await page.close()
  }, 25_000)
  it('0건 완료는 기존 전송을 한 번 호출해도 저장 성공이 아니다', async () => {
    const page = await completeForAck('normal', 0)
    await page.waitForFunction(() => document.querySelector('[data-testid="flashcard-save-status"]')?.getAttribute('data-phase') === 'unconfirmed')
    expect(await page.locator('[data-testid="flashcard-save-status"]').textContent()).toContain('저장을 확인할 평가가 없어요.')
    expect(await page.evaluate(() => (window as unknown as AckWindow).__flushes ?? 0)).toBe(1)
    expect(await page.getByRole('button', { name: /남은 평가/ }).count()).toBe(0)
    await page.close()
  }, 15_000)
})

describe('FlashcardSession 전역 단축키 — 조합키 · 입력 조합 · 반복은 평가가 아니다', () => {
  it('새 단어 자료로 재렌더하면 이전 카드와 회상 단계가 남지 않는다', async () => {
    const page = await openFlipped()
    await page.evaluate(() => (window as unknown as { __replaceMaterial: () => void }).__replaceMaterial())
    await page.getByLabel('1번째 카드, 총 2개').waitFor({ timeout: 3_000 })
    expect(await page.getByLabel('word4 — 카드 뒤집어 정답 확인').count()).toBe(1)
    expect(await page.getByLabel('word1 — 카드 뒤집어 정답 확인').count()).toBe(0)
    expect(await page.locator(RATING_BAR).getAttribute('aria-hidden')).toBe('true')
    expect(await pending(page)).toEqual([])
    await page.close()
  }, 15_000)
  it('같은 단어 id의 뜻·예문이 개정되면 옛 정답면을 계속 보여 주지 않는다', async () => {
    const page = await openFlipped()
    await page.evaluate(() => (window as unknown as { __reviseMaterial: () => void }).__reviseMaterial())
    await page.waitForTimeout(100)
    expect(await page.getByLabel('새 뜻 — 카드 앞면 보기').count()).toBe(1)
    expect(await page.getByLabel('뜻1 — 카드 앞면 보기').count()).toBe(0)
    expect(await page.locator(RATING_BAR).getAttribute('aria-hidden')).toBe('true')
    expect(await pending(page)).toEqual([])
    await page.close()
  }, 15_000)
  it('같은 값의 새 배열과 SRS 객체는 뒤집은 단계·진행을 유지한다', async () => {
    const page = await openFlipped()
    await page.keyboard.press('Digit3')
    await page.getByLabel('2번째 카드, 총 3개').waitFor()
    await page.waitForTimeout(3_400)
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    await page.keyboard.press('Space')
    await page.locator(RATING_BAR).waitFor({ state: 'visible' })
    await page.evaluate(() => (window as unknown as { __renderSession: () => void }).__renderSession())
    await page.waitForTimeout(100)
    expect(await page.getByLabel('2번째 카드, 총 3개').count()).toBe(1)
    expect(await page.locator(RATING_BAR).isVisible()).toBe(true)
    expect(await pending(page)).toEqual([{ word: 'word1', rating: 3 }])
    await page.close()
  }, 20_000)
  it('자료 교체 뒤 이전 자료의 늦은 평가 콜백은 새 평가를 만들지 않는다', async () => {
    const page = await openFlipped()
    await page.evaluate(() => {
      const win = window as unknown as { __lastKeydown: EventListener; __staleKeydown: EventListener; __replaceMaterial: () => void }
      win.__staleKeydown = win.__lastKeydown
      win.__replaceMaterial()
    })
    await page.getByLabel('1번째 카드, 총 2개').waitFor()
    await page.evaluate(() => {
      const stale = (window as unknown as { __staleKeydown: EventListener }).__staleKeydown
      window.addEventListener('keydown', stale)
      try {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: '3', code: 'Digit3', bubbles: true }))
      } finally {
        window.removeEventListener('keydown', stale)
      }
    })
    expect(await pending(page)).toEqual([])
    await page.close()
  }, 15_000)
  it('(a) Alt+1 → 평가 기록 0 · 카드 그대로(평가 막대 유지)', async () => {
    const page = await openFlipped()
    await page.keyboard.down('Alt')
    await page.keyboard.press('Digit1')
    await page.keyboard.up('Alt')
    await page.waitForTimeout(500)
    expect(await pending(page)).toEqual([])
    expect(await page.locator(RATING_BAR).isVisible()).toBe(true)
    await page.close()
  }, 30_000)

  it('(b) Ctrl+3 → 평가 기록 0', async () => {
    const page = await openFlipped()
    await page.keyboard.down('Control')
    await page.keyboard.press('Digit3')
    await page.keyboard.up('Control')
    await page.waitForTimeout(500)
    expect(await pending(page)).toEqual([])
    expect(await page.locator(RATING_BAR).isVisible()).toBe(true)
    await page.close()
  }, 30_000)

  it('(c) Meta(Cmd)+2 → 평가 기록 0', async () => {
    const page = await openFlipped()
    await page.keyboard.down('Meta')
    await page.keyboard.press('Digit2')
    await page.keyboard.up('Meta')
    await page.waitForTimeout(500)
    expect(await pending(page)).toEqual([])
    expect(await page.locator(RATING_BAR).isVisible()).toBe(true)
    await page.close()
  }, 30_000)

  it('(d) 입력 조합 중(isComposing) 4 → 평가 기록 0', async () => {
    const page = await openFlipped()
    await dispatch(page, { key: '4', code: 'Digit4', isComposing: true })
    await page.waitForTimeout(500)
    expect(await pending(page)).toEqual([])
    expect(await page.locator(RATING_BAR).isVisible()).toBe(true)
    await page.close()
  }, 30_000)

  it('(e) 누르고 있는 반복(repeat) 3 → 평가 기록 0', async () => {
    const page = await openFlipped()
    await dispatch(page, { key: '3', code: 'Digit3', repeat: true })
    await page.waitForTimeout(500)
    expect(await pending(page)).toEqual([])
    expect(await page.locator(RATING_BAR).isVisible()).toBe(true)
    await page.close()
  }, 30_000)

  it('(f) 평범한 3 → good(3) 정확히 1회 기록', async () => {
    const page = await openFlipped()
    await page.keyboard.press('Digit3')
    await page.waitForTimeout(500)
    expect(await pending(page)).toEqual([{ word: 'word1', rating: 3 }])
    await page.close()
  }, 30_000)

  it('(g) 평범한 Space 는 뒤집기 그대로(openFlipped 가 Space 로 평가 단계에 닿는다) · 그 사이 기록 0', async () => {
    const page = await openFlipped()
    expect(await pending(page)).toEqual([])
    await page.close()
  }, 30_000)

  it('(h) 같은 task 에 들어온 두 숫자 평가는 현재 카드를 한 번만 기록한다', async () => {
    const page = await openFlipped()
    await page.evaluate(() => {
      for (const key of ['3', '1']) {
        window.dispatchEvent(new KeyboardEvent('keydown', { key, code: `Digit${key}`, bubbles: true }))
      }
    })
    expect(await pending(page)).toEqual([{ word: 'word1', rating: 3 }])
    await page.getByLabel('2번째 카드, 총 3개').waitFor()
    await page.waitForTimeout(3_400)
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    await page.keyboard.press('Space')
    await page.locator(RATING_BAR).waitFor({ state: 'visible' })
    await page.keyboard.press('Digit2')
    expect(await pending(page)).toEqual([{ word: 'word1', rating: 3 }, { word: 'word2', rating: 2 }])
    await page.close()
  }, 30_000)

  it('(i) 같은 task 의 평가 click 뒤 숫자 키도 첫 평가만 남긴다', async () => {
    const page = await openFlipped()
    await page.evaluate((bar) => {
      const buttons = document.querySelectorAll<HTMLButtonElement>(`${bar} button`)
      buttons[1].click()
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '4', code: 'Digit4', bubbles: true }))
    }, RATING_BAR)
    expect(await pending(page)).toEqual([{ word: 'word1', rating: 2 }])
    await page.close()
  }, 30_000)

  it('(j) 큐 저장이 실패한 평가를 같은 task 의 두 번째 입력으로 다시 만들지 않는다', async () => {
    const page = await openFlipped()
    await page.evaluate(() => {
      const original = Storage.prototype.setItem
      Storage.prototype.setItem = function (key, value) {
        if (key === 'srs_pending') throw new DOMException('Storage full', 'QuotaExceededError')
        original.call(this, key, value)
      }
      try {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: '1', code: 'Digit1', bubbles: true }))
      } finally {
        Storage.prototype.setItem = original
      }
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '3', code: 'Digit3', bubbles: true }))
    })
    expect(await pending(page)).toEqual([])
    await page.getByLabel('2번째 카드, 총 3개').waitFor()
    expect(await page.getByLabel('2번째 카드, 총 3개').isVisible()).toBe(true)
    await page.close()
  }, 30_000)

  it('(k) 다음 카드에서 늦게 불린 이전 카드 핸들러는 지난 평가를 다시 기록하지 않는다', async () => {
    const page = await openFlipped()
    await page.evaluate(() => {
      const win = window as unknown as { __lastKeydown: EventListener; __staleKeydown: EventListener }
      win.__staleKeydown = win.__lastKeydown
    })
    await page.keyboard.press('Digit3')
    await page.getByLabel('2번째 카드, 총 3개').waitFor()
    await page.waitForTimeout(3_400)
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    await page.keyboard.press('Space')
    await page.locator(RATING_BAR).waitFor({ state: 'visible' })
    await page.evaluate(() => {
      const stale = (window as unknown as { __staleKeydown: EventListener }).__staleKeydown
      window.addEventListener('keydown', stale)
      try {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: '1', code: 'Digit1', bubbles: true }))
      } finally {
        window.removeEventListener('keydown', stale)
      }
    })
    expect(await pending(page)).toEqual([{ word: 'word1', rating: 3 }, { word: 'word2', rating: 1 }])
    await page.close()
  }, 30_000)
})

// PC 증거(UI 게이트) — 제품 변경 없음. 실제 앱 CSS 로 뒤집은 뒤 Alt+1 을 누르고, 평가 막대가 그대로인 화면을 잰다.
describe.runIf(!!APP_CSS)('PC 증거 — 실제 앱 CSS · Alt+1 뒤에도 평가 막대 그대로', () => {
  for (const width of [1280, 1440]) {
    it(`${width}px — 기록 0 · 페이지 오류 0 · 가로 넘침 0 · 평가 단추 44px 이상 · 보이는 포커스 링`, async () => {
      const p = await openFlipped(width) // 뒤집기까지의 페이지 오류 0 은 openFlipped 가 확인한다
      const errors: string[] = []
      p.on('pageerror', (e) => errors.push(String(e)))
      await p.keyboard.down('Alt')
      await p.keyboard.press('Digit1')
      await p.keyboard.up('Alt')
      await p.waitForTimeout(500)
      expect(await pending(p)).toEqual([])
      expect(await p.locator(RATING_BAR).isVisible()).toBe(true)
      const sizes = await p
        .locator(`${RATING_BAR} button`)
        .evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return { w: r.width, h: r.height, right: r.right } }))
      expect(sizes.length).toBe(4)
      for (const b of sizes) {
        expect(b.h).toBeGreaterThanOrEqual(44)
        expect(b.w).toBeGreaterThanOrEqual(44)
        expect(b.right).toBeLessThanOrEqual(width)
      }
      const overflowPx = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflowPx).toBeLessThanOrEqual(0)
      const focusState = (sel: string) =>
        p.evaluate((s) => {
          const el = document.activeElement as HTMLElement
          const cs = getComputedStyle(el)
          return { inBar: !!el.closest(s), label: el.getAttribute('aria-label'), shadow: cs.boxShadow, outline: cs.outlineStyle }
        }, sel)
      let ring = await focusState(RATING_BAR)
      for (let i = 0; i < 40 && !ring.inBar; i++) {
        await p.keyboard.press('Tab')
        ring = await focusState(RATING_BAR)
      }
      await p.waitForTimeout(300)
      ring = await focusState(RATING_BAR)
      expect(ring.inBar).toBe(true)
      expect(ring.shadow !== 'none' || ring.outline !== 'none').toBe(true)
      expect(await pending(p)).toEqual([])
      expect(errors).toEqual([])
      if (SHOTS) {
        await p.screenshot({ path: path.join(SHOTS, `pc-${width}-after-alt1-focus.png`) })
        const m = { width, recorded: (await pending(p)).length, pageErrors: errors.length, overflowPx, ratingButtons: sizes, focusRing: ring }
        fs.writeFileSync(path.join(SHOTS, `pc-${width}-measurements.json`), JSON.stringify(m, null, 2))
      }
      await p.close()
    }, 60_000)
  }
})

