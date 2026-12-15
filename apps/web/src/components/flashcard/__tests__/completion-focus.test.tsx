// apps/web/src/components/flashcard/__tests__/completion-focus.test.tsx
//
// T-0454 — 플래시카드 마지막 평가 뒤 완료 화면으로 바뀌면 키보드 초점이 body 로 떨어지지 않는다.
//   FlashcardSession 은 완료 시 학습 섹션 전체(방금 누른 평가 단추 포함)를 CompletionState 로 바꾼다 — 같은 언마운트 모양을
//   작은 하네스로 재현한다: 초점 잡힌 「기억나요」 단추 → Enter → 실제 CompletionState 로 교체.
//   (a) 교체 뒤 초점이 완료 제목(h1) (b) 다음 Tab 이 완료 화면 안의 첫 조작 요소(셸 바깥 아님)
//   (c) 학습자가 옮긴 초점을 이후 다시 그리기(props 변경)가 빼앗지 않는다(마운트 1회만)
//   (f) PC 1280 · 1440: 실제 앱 CSS — 제목 초점 링 · 가로 넘침 0 · 완료 조작 44px(+ 화면 저장)
//   (d 기존 정적 테스트 재실행)은 이 파일 밖 — 증거 로그로 남긴다. (e 실제 FlashcardSession 종단)은 이 파일에서 하지 않는다.
// 실제 CompletionState(+ DifficultWordRecall · NextActionCard 없음)를 esbuild 로 묶어 chromium 에 마운트한다.
//   대역은 경계만: next/link(<a>) · 점수 적재 훅(useRecordGameScore → 무동작). 외부 요청 0.
//   COMPLETION_SRC 로 기준 커밋 원본을 넣으면 같은 시나리오로 기준선을 잰다. APP_CSS · SHOTS 선택.
import fs from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../..')
const TARGET = 'src/components/flashcard/CompletionState.tsx'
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
  link: `import { createElement } from 'react'
    export default function Link({ href, prefetch, ...p }) { return createElement('a', { href: typeof href === 'string' ? href : '#', ...p }) }`,
  image: `import { createElement } from 'react'
    export default function Image({ priority, fill, sizes, ...p }) { return createElement('img', p) }`,
  score: `export function useRecordGameScore() {}`,
}

const ENTRY = `import { createElement as h, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { CompletionState } from '@/components/flashcard/CompletionState'
function word(id, text, meaning) {
  return { id, text, meaning, pronunciation: '', pos: 'n.', exampleSentence: '', exampleSentenceWithBlank: '',
    textId: 'text-a', textTitle: 'Controlled text', textChapter: '',
    srs: { easinessFactor: 2.5, interval: 0, repetitions: 0, nextReviewAt: new Date('2026-11-01T00:00:00Z'), lapses: 0 } }
}
const stats = {
  totalCards: 2, studiedCards: 2, startTime: new Date('2026-11-01T00:00:00Z'), durationSeconds: 120,
  ratingCounts: { again: 1, hard: 0, good: 1, easy: 0 },
  difficultWords: [{ word: word('word-a', 'harbor', '항구'), attemptCount: 2 }],
  honestyScore: 0,
}
function Harness() {
  const [done, setDone] = useState(false)
  const [back, setBack] = useState('/flashcard')
  window.__rerender = () => setBack((b) => (b === '/flashcard' ? '/workspace' : '/flashcard'))
  return h('div', null,
    h('nav', { id: 'shell' }, h('a', { href: '#', id: 'shell-link' }, '셸 링크')),
    done
      ? h('main', { id: 'complete-root' }, h(CompletionState, { stats, backHref: back, onRestart: () => {} }))
      : h('section', { 'aria-label': '플래시카드 학습' },
          h('button', { id: 'rate', type: 'button', onClick: () => setDone(true) }, '기억나요')))
}
createRoot(document.getElementById('root')).render(h(Harness))
window.__ready = true`

async function build(css: string): Promise<string> {
  const override = process.env.COMPLETION_SRC
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true, write: false, format: 'iife', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
    plugins: [{
      name: 'alias',
      setup(b) {
        const stub = (k: string) => ({ path: k, namespace: 'stub' })
        b.onResolve({ filter: /^next\/link$/ }, () => stub('link'))
        b.onResolve({ filter: /^next\/image$/ }, () => stub('image'))
        b.onResolve({ filter: /^@\/lib\/scores\/record-score$/ }, () => stub('score'))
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
beforeEach(async () => {
  pageErrors.length = 0
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(origin + '/')
  await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready)
  await page.locator('#rate').waitFor()
})

const active = () =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null
    return {
      tag: el?.tagName ?? null,
      text: (el?.textContent ?? '').trim().slice(0, 24),
      inComplete: !!el?.closest('#complete-root'),
      inShell: !!el?.closest('#shell'),
    }
  })

async function rateLastCard() {
  await page.locator('#rate').focus()
  await page.keyboard.press('Enter')
  await page.locator('#complete-root h1').waitFor()
  await page.waitForTimeout(50)
}

describe('완료 화면으로 바뀌어도 키보드 초점을 잃지 않는다', () => {
  it('(a) 마지막 평가 뒤 초점이 완료 제목(h1)', async () => {
    await rateLastCard()
    expect(await active()).toMatchObject({ tag: 'H1', text: '어려운 단어와 끝까지 씨름했어요', inComplete: true })
    expect(pageErrors).toEqual([])
  })

  it('(b) 다음 Tab 이 완료 화면 안의 첫 조작 요소 — 셸로 새지 않는다', async () => {
    await rateLastCard()
    await page.keyboard.press('Tab')
    const a = await active()
    expect(a.inShell).toBe(false)
    expect(a.inComplete).toBe(true)
    expect(a.tag === 'BUTTON' || a.tag === 'A').toBe(true)
  })

  it('(c) 학습자가 옮긴 초점을 이후 다시 그리기가 빼앗지 않는다(마운트 1회)', async () => {
    await rateLastCard()
    const again = page.locator('#complete-root button', { hasText: '다시' }).first()
    await again.focus()
    const before = await active()
    await page.evaluate(() => (window as unknown as { __rerender: () => void }).__rerender())
    await page.waitForTimeout(100)
    expect(await active()).toEqual(before)
    expect(before.tag).toBe('BUTTON')
  })
})

describe.runIf(!!CSS)('(f) PC — 실제 앱 CSS 완료 제목 초점', () => {
  for (const width of [1280, 1440]) {
    it(`${width}px — 제목 초점 링 · 가로 넘침 0 · 완료 조작 44px · 페이지 오류 0`, async () => {
      await page.setViewportSize({ width, height: 900 })
      await page.locator('#rate').focus()
      await page.keyboard.press('Tab') // 키보드 양식(focus-visible) 확정
      await page.keyboard.press('Shift+Tab')
      await rateLastCard()
      await page.waitForTimeout(300)
      const m = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement
        const cs = getComputedStyle(el)
        const controls = Array.from(document.querySelectorAll('#complete-root a, #complete-root button')) as HTMLElement[]
        const small = controls
          .map((c) => ({ t: (c.textContent ?? '').trim().slice(0, 20), h: c.getBoundingClientRect().height, inline: getComputedStyle(c).display === 'inline' }))
          .filter((c) => !c.inline && c.h > 0 && c.h < 44)
        return {
          tag: el.tagName,
          ring: cs.boxShadow !== 'none' || (cs.outlineStyle !== 'none' && cs.outlineWidth !== '0px'),
          overflow: document.documentElement.scrollWidth > window.innerWidth,
          small,
        }
      })
      console.log(`[pc ${width}]`, JSON.stringify(m))
      expect(m.tag).toBe('H1')
      expect(m.ring).toBe(true)
      expect(m.overflow).toBe(false)
      expect(m.small).toEqual([])
      expect(pageErrors).toEqual([])
      if (SHOTS) {
        fs.mkdirSync(SHOTS, { recursive: true })
        await page.screenshot({ path: resolve(SHOTS, `flashcard-completion-focus-${width}.png`), fullPage: false })
      }
    }, 60_000)
  }
})
