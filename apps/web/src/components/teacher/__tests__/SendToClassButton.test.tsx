// apps/web/src/components/teacher/__tests__/SendToClassButton.test.tsx
// T-0353 — 실제 SendToClassButton 을 브라우저(chromium)에 마운트해 「지금 고른 낱말을 의도한 학급에」 보내는지 본다.
// createAssignment(server action) · next/link 는 명시적 이중이다 — 실제 Auth · action · DB 쓰기는 0.
// 늦게 오는 학급 목록 · 사라진 학급 · 요청 중 낱말/학급/이름 교체 · 이중 클릭/Enter · 실패/던짐/재시도 · 언마운트.
// SEND_BUTTON_SRC 로 다른 원본(기준 커밋 파일)을 넣으면 같은 시나리오로 기준선을 잰다.
import { createRequire } from 'node:module'
import http from 'node:http'
import { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../..')
const SRC = process.env.SEND_BUTTON_SRC ? resolve(process.env.SEND_BUTTON_SRC) : resolve(WEB, 'src/components/teacher/SendToClassButton.tsx')

// esbuild 은 vitest 가 쓰는 vite 의 의존성으로 이미 설치돼 있다(새 의존성 없음)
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
  '@/lib/teacher/assignment-actions': `export function createAssignment(classId, title, words) { return window.__create(classId, title, words) }`,
  '@/lib/teacher/class-actions': `export {}`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, prefetch, ...rest }, ref) { return createElement('a', { ...rest, href, ref }) })`,
}

const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { SendToClassButton } from '__src__'
window.__calls = []
window.__create = (classId, title, words) => new Promise((resolve, reject) => { window.__calls.push({ classId, title, words: JSON.parse(JSON.stringify(words)), resolve, reject }) })
let root = null
window.__mount = (props) => { if (!root) root = createRoot(document.getElementById('root')); flushSync(() => root.render(createElement('div', { style: { maxWidth: '560px', padding: '24px' } }, createElement(SendToClassButton, props)))) }
window.__unmount = () => { flushSync(() => root.unmount()); root = null }
window.__ready = true`

export async function buildHarness(src: string, css = ''): Promise<string> {
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true,
    write: false,
    format: 'iife',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
    plugins: [{
      name: 'doubles',
      setup(b) {
        b.onResolve({ filter: /^__src__$/ }, () => ({ path: src }))
        b.onResolve({ filter: /^(next\/link|@\/lib\/teacher\/assignment-actions|@\/lib\/teacher\/class-actions)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path], loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  const js = out.outputFiles[0].text
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="root"></div><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

const C1 = { id: 'c1', name: '1반', invite_code: 'AAA', created_at: '2026-10-01T00:00:00Z', member_count: 28 }
const C2 = { id: 'c2', name: '2반', invite_code: 'BBB', created_at: '2026-10-01T00:00:00Z', member_count: 30 }
const W1 = [{ w: 'harbour', m: '항구', v: 5 }, { w: 'tide', m: '조수', v: 4 }]
const W2 = [{ w: 'harbour', m: '항구', v: 5 }, { w: 'anchor', m: '닻', v: 4 }]

let server: http.Server
let browser: Browser
let page: Page
let url = ''
let external = 0

beforeAll(async () => {
  const html = await buildHarness(SRC)
  server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
  browser = await chromium.launch()
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await page.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : (external++, r.abort())))
}, 120_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
  expect(external).toBe(0)
})

beforeEach(async () => {
  await page.goto(url)
  await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready)
})

interface Call { classId: string; title: string; words: unknown[]; resolve: (v: unknown) => void; reject: (e: unknown) => void }
type W = Window & { __calls: Call[]; __mount: (p: object) => void; __unmount: () => void }
const calls = () => page.evaluate(() => (window as unknown as W).__calls.map(({ classId, title, words }) => ({ classId, title, words })))
const mount = (p: object) => page.evaluate((x) => (window as unknown as W).__mount(x), p)
const settle = (i: number, how: 'ok' | 'notok' | 'throw') =>
  page.evaluate(([n, h]) => {
    const c = (window as unknown as W).__calls[n as number]
    if (h === 'throw') c.reject(new Error('network'))
    else c.resolve(h === 'ok' ? { ok: true } : { ok: false, error: '학급에 보내지 못했어요.' })
  }, [i, how] as const)
const tick = () => page.evaluate(() => new Promise((r) => setTimeout(r, 30)))
const openBtn = () => page.getByRole('button', { name: /우리 반에 보내기/ })
const sendBtn = () => page.getByRole('button', { name: /^(보내기|보내는 중)/ })
const select = () => page.locator('select')
const titleInput = () => page.getByRole('textbox')
const text = () => page.locator('#root').innerText()

describe('SendToClassButton — 학급 목록', () => {
  it('[] → [c1] 늦게 온 학급을 펼치면 c1 이 실제로 선택돼 보낼 수 있다', async () => {
    await mount({ classes: [], words: W1, defaultTitle: '항구' })
    expect(await text()).toContain('클래스 만들기')
    await mount({ classes: [C1], words: W1, defaultTitle: '항구' })
    await openBtn().click()
    expect(await select().inputValue()).toBe('c1')
    expect(await sendBtn().isEnabled()).toBe(true)
    await sendBtn().click()
    await tick()
    expect(await calls()).toEqual([{ classId: 'c1', title: '항구', words: W1 }])
  })

  it('고른 c1 이 사라지고 c2 만 남으면 c2 로 옮기지 않고 비운 뒤 다시 고르게 한다', async () => {
    await mount({ classes: [C1, C2], words: W1 })
    await openBtn().click()
    expect(await select().inputValue()).toBe('c1')
    await mount({ classes: [C2], words: W1 })
    expect(await select().inputValue()).toBe('')
    expect(await sendBtn().isDisabled()).toBe(true)
    expect(await text()).toContain('고른 학급이 목록에서 사라졌어요')
    await sendBtn().click({ force: true })
    await tick()
    expect(await calls()).toEqual([])
    await select().selectOption('c2')
    expect(await text()).not.toContain('고른 학급이 목록에서 사라졌어요')
    await sendBtn().click()
    await tick()
    expect((await calls()).map((c) => c.classId)).toEqual(['c2'])
  })

  it('학급을 바꿔 고르면 그 학급으로 보낸다(제목 비면 「단어 과제」)', async () => {
    await mount({ classes: [C1, C2], words: W1 })
    await openBtn().click()
    await select().selectOption('c2')
    await sendBtn().click()
    await tick()
    expect(await calls()).toEqual([{ classId: 'c2', title: '단어 과제', words: W1 }])
  })
})

describe('SendToClassButton — 성공은 그 맥락에만', () => {
  it('W1 성공 → W2 props 이면 다시 보낼 수 있고, W2 를 따로 보낸다', async () => {
    await mount({ classes: [C1], words: W1, defaultTitle: '항구' })
    await openBtn().click()
    await sendBtn().click()
    await settle(0, 'ok')
    await tick()
    expect(await text()).toContain('보냈어요')
    expect(await text()).toContain('2개')
    await mount({ classes: [C1], words: W2, defaultTitle: '항구' })
    expect(await text()).not.toContain('보냈어요')
    await openBtn().click()
    await sendBtn().click()
    await tick()
    const cs = await calls()
    expect(cs.length).toBe(2)
    expect(cs[1].words).toEqual(W2)
  })

  it('W1 대기 → W2 → W1 늦은 성공은 W2 를 보낸 것으로 만들거나 초안을 닫지 않는다', async () => {
    await mount({ classes: [C1], words: W1 })
    await openBtn().click()
    await sendBtn().click()
    await mount({ classes: [C1], words: W2 })
    await settle(0, 'ok')
    await tick()
    expect(await select().count()).toBe(1)
    expect(await text()).toContain('지금 고른 내용은 아직 보내지 않았어요')
    expect(await text()).not.toContain('학생 화면')
    expect((await calls())[0].words).toEqual(W1)
    await sendBtn().click()
    await tick()
    expect((await calls())[1].words).toEqual(W2)
  })

  it('W1 대기 → W2 → W1 늦은 실패는 W2 화면에 W1 오류를 붙이지 않고 다시 보낼 수 있다', async () => {
    await mount({ classes: [C1], words: W1 })
    await openBtn().click()
    await sendBtn().click()
    await mount({ classes: [C1], words: W2 })
    await settle(0, 'notok')
    await tick()
    expect(await page.getByRole('alert').count()).toBe(0)
    expect(await sendBtn().isEnabled()).toBe(true)
  })

  it('요청 중 이름 · 학급을 바꾸면 보낸 값은 보낼 때 묶은 값이고, 성공해도 바뀐 초안은 닫지 않는다', async () => {
    await mount({ classes: [C1, C2], words: W1, defaultTitle: '항구' })
    await openBtn().click()
    await sendBtn().click()
    await titleInput().fill('바뀐 이름')
    await select().selectOption('c2')
    await settle(0, 'ok')
    await tick()
    expect(await calls()).toEqual([{ classId: 'c1', title: '항구', words: W1 }])
    expect(await select().inputValue()).toBe('c2')
    expect(await text()).toContain('1반')
    expect(await text()).toContain('아직 보내지 않았어요')
  })
})

describe('SendToClassButton — 실패도 그 맥락에만(F01)', () => {
  for (const how of ['notok', 'throw'] as const) {
    it(`C1/이름A 대기 → C2/이름B 로 바꾼 뒤 늦은 ${how} 는 C2/이름B 초안에 오류를 붙이지 않는다`, async () => {
      await mount({ classes: [C1, C2], words: W1, defaultTitle: '이름A' })
      await openBtn().click()
      await sendBtn().click()
      await select().selectOption('c2')
      await titleInput().fill('이름B')
      await settle(0, how)
      await tick()
      expect(await page.getByRole('alert').count()).toBe(0)
      expect(await text()).not.toContain('보냈어요')
      expect(await calls()).toEqual([{ classId: 'c1', title: '이름A', words: W1 }])
      expect(await sendBtn().isEnabled()).toBe(true)
      // 원래 맥락으로 되돌리면 그 실패가 다시 보인다(사라진 것이 아니라 그 맥락의 것)
      await select().selectOption('c1')
      await titleInput().fill('이름A')
      expect(await page.getByRole('alert').count()).toBe(1)
      await sendBtn().click()
      await tick()
      expect((await calls()).length).toBe(2)
    })
  }
})

describe('SendToClassButton — 한 번만 · 실패 · 재시도', () => {
  it('같은 프레임 이중 클릭은 action 1회', async () => {
    await mount({ classes: [C1], words: W1 })
    await openBtn().click()
    await sendBtn().evaluate((b) => { (b as HTMLButtonElement).click(); (b as HTMLButtonElement).click() })
    await tick()
    expect((await calls()).length).toBe(1)
  })

  it('Enter 를 거듭 눌러도 진행 중 action 1회 · aria-busy', async () => {
    await mount({ classes: [C1], words: W1 })
    await openBtn().click()
    await sendBtn().focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    await tick()
    expect((await calls()).length).toBe(1)
    expect(await sendBtn().getAttribute('aria-busy')).toBe('true')
  })

  it('실패({ok:false})는 오류를 보이고 잠금을 풀어 명시적 재시도 → 성공', async () => {
    await mount({ classes: [C1], words: W1 })
    await openBtn().click()
    await sendBtn().click()
    await settle(0, 'notok')
    await tick()
    expect(await page.getByRole('alert').innerText()).toContain('보내지 못했어요')
    await tick()
    expect((await calls()).length).toBe(1)
    await sendBtn().click()
    await settle(1, 'ok')
    await tick()
    expect((await calls()).length).toBe(2)
    expect(await text()).toContain('보냈어요')
  })

  it('던짐은 「확인하지 못함」으로 알리고(취소라 하지 않는다) 재시도할 수 있다', async () => {
    await mount({ classes: [C1], words: W1 })
    await openBtn().click()
    await sendBtn().click()
    await settle(0, 'throw')
    await tick()
    const msg = await page.getByRole('alert').innerText()
    expect(msg).toContain('확인하지 못했어요')
    expect(msg).not.toContain('취소')
    expect(await sendBtn().isEnabled()).toBe(true)
    await sendBtn().click()
    await tick()
    expect((await calls()).length).toBe(2)
  })

  it('언마운트 뒤 늦은 완료는 무시된다(오류 없음) · 자동 전송 없음', async () => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await mount({ classes: [C1], words: W1 })
    await tick()
    expect((await calls()).length).toBe(0)
    await openBtn().click()
    await sendBtn().click()
    await page.evaluate(() => (window as unknown as W).__unmount())
    await settle(0, 'ok')
    await tick()
    expect(errors).toEqual([])
    expect((await calls()).length).toBe(1)
  })
})
