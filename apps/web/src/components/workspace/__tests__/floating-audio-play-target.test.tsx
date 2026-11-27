// apps/web/src/components/workspace/__tests__/floating-audio-play-target.test.tsx
//
// T-0483 — 떠 있는 오디오 플레이어의 재생/일시정지 단추: 보이는 원은 40 그대로, 누름 영역은 44 이상.
//   (a) 브라우저 음성 본문 재생 단추 누름 영역 ≥ 44×44 (b) 원어민 보이스(LibriVox) 본문 재생 단추도 같다
//   (c) 닫기 · 출처 단추는 지금처럼 44(회귀) — 속도 단추는 기준에서도 42 로 재여 기록만(범위 밖) (d) 보이는 원은 40×40 그대로 · Tab 초점 링
//   (e) 원 가장자리 바깥 1.5px(44 상자 안)을 누르면 재생이 정확히 한 번 켜진다(aria-label 재생 → 일시정지)
//   (f) 이송 줄 이전 · 재생 · 다음 모두 ≥ 44 · 원 40 (g) 따라하기 줄 재생 ≥ 44 · 원 40
//   + PC 1280 · 1440 화면 저장(간격 확인).
// 누름 영역은 실제 앱 CSS 가 있어야 잴 수 있다 — APP_CSS 가 없으면 이 파일 전체를 실행하지 않는다(NOT_RUN, 통과로 세지 않는다).
// 실제 FloatingAudioPlayer 를 esbuild 로 묶어 chromium 에 마운트한다. 대역은 경계 하나: `@/lib/workspace/tts-controller`
//   (상태만 갖는 작은 가짜 — 실제 음성 합성 없음). 오디오 URL 은 같은 출처의 빈 응답. 외부 요청 0.
//   누름 영역 = 단추 중심에서 위 · 아래 · 왼쪽 · 오른쪽으로 0.5px 씩 나가며 elementFromPoint 가 그 단추(또는 자식)인 마지막 거리(둥근 모서리 판정 포함).
import fs from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { chromium, type Browser, type Locator, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../..')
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

const TTS_STUB = `import { useSyncExternalStore } from 'react'
let state = { state: 'idle', mode: 'all', rate: 1, volume: 1, muted: false, currentQueueIdx: 0, currentSentenceIdx: 0, totalSentences: 2, currentText: '', repeatCountdown: 0, repeatTotalSec: 0, selectedVoiceURI: null, previewingVoiceURI: null }
const subs = new Set()
function set(p) { state = { ...state, ...p }; window.__ttsLog.push(p.state ?? 'other'); subs.forEach((f) => f()) }
window.__setTts = set
const api = {
  playFromMode: (mode) => set({ state: 'playing', mode }), pause: () => set({ state: 'paused' }), resume: () => set({ state: 'playing' }),
  stop: () => set({ state: 'idle' }), setRate: (r) => set({ rate: r }), setMode: (m) => set({ mode: m }),
  setVolume: (volume) => set({ volume, muted: volume === 0 }), setMuted: (muted) => set({ muted }),
  nextSentence() {}, prevSentence() {}, stepAdvance() {}, stepReplay() {}, setVoice() {}, previewVoice() {}, cancelPreview() {}, getEnglishVoices: () => [], classifyVoice: () => 'standard',
}
export function useTTS() {
  const s = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => state, () => state)
  return { ...api, state: s }
}
export function useTTSCleanup() {}
export function voiceScore() { return 0 }`

const ENTRY = `import { createElement as h, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { FloatingAudioPlayer } from '@/components/workspace/FloatingAudioPlayer'
window.__ttsLog = []
const librivox = new URLSearchParams(location.search).get('src') === 'librivox'
const sentences = [{ text: 'The harbor was quiet.', paragraphIdx: 0 }, { text: 'Pip looked out.', paragraphIdx: 0 }]
function App() {
  const [source, setSource] = useState(librivox ? 'librivox' : 'browser')
  return h(FloatingAudioPlayer, {
    sentences, onClose: () => {}, isVisible: true, source, onSourceChange: setSource,
    chapterAudio: librivox ? { url: location.origin + '/a.mp3', title: 'Chapter 1', reader: 'Reader', secs: 600, librivoxUrl: 'https://librivox.org/x' } : null,
  })
}
createRoot(document.getElementById('root')).render(h(App))
window.__ready = true`

async function build(css: string): Promise<string> {
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true, write: false, format: 'iife', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
    plugins: [{
      name: 'alias',
      setup(b) {
        b.onResolve({ filter: /^@\/lib\/workspace\/tts-controller$/ }, () => ({ path: 'tts', namespace: 'stub' }))
        b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: TTS_STUB, loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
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

/** 단추 중심에서 네 방향으로 그 단추가 맞는 마지막 거리 — 누름 영역의 폭 · 높이 */
async function hitBox(btn: Locator) {
  return btn.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const cx = r.left + r.width / 2
    const cy = r.top + r.height / 2
    const hits = (x: number, y: number) => { const t = document.elementFromPoint(x, y); return !!t && (t === el || el.contains(t)) }
    const reach = (dx: number, dy: number) => { let d = 0; while (d < 40 && hits(cx + dx * (d + 0.5), cy + dy * (d + 0.5))) d += 0.5; return d }
    return { w: reach(-1, 0) + reach(1, 0), h: reach(0, -1) + reach(0, 1), visW: r.width, visH: r.height }
  })
}

describe.runIf(!!CSS)('재생 단추 누름 영역 44 — 실제 앱 CSS', () => {
  beforeAll(async () => {
    const html = await build(CSS)
    server = http.createServer((q, s) => {
      if (q.url?.startsWith('/a.mp3')) { s.writeHead(404); s.end(); return }
      s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html)
    })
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

  async function open(src: 'browser' | 'librivox', width = 1280) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(`${origin}/?src=${src}`)
    await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready)
    await page.waitForTimeout(400) // 슬라이드 전환이 끝난 뒤 잰다
  }
  /** 보이는 본문 안의 재생 단추(숨은 본문의 같은 이름 단추는 제외) */
  const playBtn = () => page.locator('button[aria-label="재생"]:visible').first()

  it('(a) 브라우저 음성 본문 — 재생 누름 영역 ≥ 44×44', async () => {
    await open('browser')
    const b = await hitBox(playBtn())
    console.log('[a]', JSON.stringify(b))
    expect(b.w).toBeGreaterThanOrEqual(44)
    expect(b.h).toBeGreaterThanOrEqual(44)
  })

  it('(f) 브라우저 음성 이송 줄 — 이전 · 재생 · 다음 세 누름 영역이 모두 ≥ 44 · 재생 원은 40×40 그대로', async () => {
    await open('browser')
    const boxes = {
      prev: await hitBox(page.locator('button[aria-label="이전 문장"]:visible').first()),
      play: await hitBox(playBtn()),
      next: await hitBox(page.locator('button[aria-label="다음 문장"]:visible').first()),
    }
    console.log('[f]', JSON.stringify(boxes))
    for (const b of Object.values(boxes)) {
      expect(b.w).toBeGreaterThanOrEqual(44)
      expect(b.h).toBeGreaterThanOrEqual(44)
    }
    expect([boxes.play.visW, boxes.play.visH]).toEqual([40, 40])
  })

  it('(g) 따라하기 줄 — 재생 누름 영역 ≥ 44 · 원 40', async () => {
    await open('browser')
    await page.evaluate(() => (window as unknown as { __setTts: (p: object) => void }).__setTts({ mode: 'step', state: 'paused' }))
    await page.waitForTimeout(200)
    const b = await hitBox(playBtn())
    console.log('[g]', JSON.stringify(b))
    expect(b.w).toBeGreaterThanOrEqual(44)
    expect(b.h).toBeGreaterThanOrEqual(44)
    expect([b.visW, b.visH]).toEqual([40, 40])
  })

  it('(b) 원어민 보이스 본문 — 재생 누름 영역 ≥ 44×44', async () => {
    await open('librivox')
    const b = await hitBox(playBtn())
    console.log('[b]', JSON.stringify(b))
    expect(b.w).toBeGreaterThanOrEqual(44)
    expect(b.h).toBeGreaterThanOrEqual(44)
  })

  it('(c) 닫기 · 출처는 지금처럼 44(회귀) · 속도는 기록만', async () => {
    await open('browser')
    const close = await hitBox(page.locator('button[aria-label="닫기"]:visible').first())
    console.log('[c] close', JSON.stringify(close))
    expect(close.w).toBeGreaterThanOrEqual(44)
    expect(close.h).toBeGreaterThanOrEqual(44)
    // 속도 단추는 이 작업 범위 밖이다 — 기준 커밋에서도 실측 50×42(위아래 일부가 이웃 요소에 가려진다). 단정하지 않고 기록만 남긴다.
    console.log('[c] speed (observed, not asserted)', JSON.stringify(await hitBox(page.locator('button[aria-label^="재생 속도"]:visible').first())))
    await open('librivox')
    const src = await hitBox(page.locator('[aria-label="LibriVox 출처 보기"]:visible').first())
    console.log('[c] source', JSON.stringify(src))
    expect(src.w).toBeGreaterThanOrEqual(44)
    expect(src.h).toBeGreaterThanOrEqual(44)
  })

  it('(d) 보이는 원은 40×40 그대로 · Tab 초점 링', async () => {
    for (const src of ['browser', 'librivox'] as const) {
      await open(src)
      const b = await hitBox(playBtn())
      expect(b.visW).toBe(40)
      expect(b.visH).toBe(40)
      await playBtn().focus()
      await page.keyboard.press('Shift+Tab')
      await page.keyboard.press('Tab')
      const ring = await playBtn().evaluate((el) => {
        const cs = getComputedStyle(el)
        return el === document.activeElement && (cs.boxShadow !== 'none' || (cs.outlineStyle !== 'none' && cs.outlineWidth !== '0px'))
      })
      expect(ring).toBe(true)
    }
  })

  it('(e) 원 가장자리 바깥 1.5px 를 누르면 재생이 정확히 한 번 켜진다', async () => {
    await open('browser')
    const r = await playBtn().evaluate((el) => { const b = el.getBoundingClientRect(); return { x: b.left, y: b.top + b.height / 2 } })
    await page.mouse.click(r.x - 1.5, r.y)
    await page.waitForTimeout(150)
    expect(await page.locator('button[aria-label="일시정지"]:visible').count()).toBe(1)
    expect(await page.evaluate(() => (window as unknown as { __ttsLog: string[] }).__ttsLog.filter((s) => s === 'playing'))).toEqual(['playing'])
    expect(pageErrors).toEqual([])
  })

  it('opens volume without resizing the player, applies audio volume/mute, and restores keyboard focus', async () => {
    for (const src of ['browser', 'librivox'] as const) {
      await open(src)
      const player = page.getByRole('region', { name: '오디오 플레이어' })
      const before = await player.boundingBox()
      const button = player.getByRole('button', { name: '볼륨 조절', exact: true }).filter({ visible: true })
      await button.focus()
      await page.keyboard.press('Enter')
      const panel = page.getByRole('group', { name: '음량 설정' })
      const slider = panel.getByRole('slider', { name: '볼륨', exact: true })
      await slider.fill('35')
      expect(await slider.getAttribute('aria-valuetext')).toBe('35%')
      if (src === 'librivox') expect(await page.locator('audio').evaluate(el => (el as HTMLAudioElement).volume)).toBe(.35)
      await panel.getByRole('button', { name: '음소거', exact: true }).click()
      expect(await slider.inputValue()).toBe('0')
      if (src === 'librivox') expect(await page.locator('audio').evaluate(el => (el as HTMLAudioElement).muted)).toBe(true)
      await panel.getByRole('button', { name: '음소거 해제', exact: true }).click()
      expect(await slider.inputValue()).toBe('35')
      if (src === 'librivox') expect(await page.locator('audio').evaluate(el => (el as HTMLAudioElement).muted)).toBe(false)
      expect(await player.boundingBox()).toEqual(before)
      await page.keyboard.press('Escape')
      expect(await panel.count()).toBe(0)
      expect(await button.evaluate(el => el === document.activeElement)).toBe(true)
      expect(pageErrors).toEqual([])
    }
  })

  it('honors the selected sentence mode when playback starts', async () => {
    await open('browser')
    await page.getByRole('tab', { name: '문장', exact: true }).click()
    await playBtn().click()
    expect(await page.getByRole('tab', { name: '문장', exact: true }).getAttribute('aria-selected')).toBe('true')
    expect(await page.locator('button[aria-label="일시정지"]:visible').count()).toBe(1)
  })

  it('shows queue position rather than the chapter sentence ID', async () => {
    await open('browser')
    await page.evaluate(() => (window as unknown as { __setTts: (p: object) => void }).__setTts({ currentSentenceIdx: 89, currentQueueIdx: 12, totalSentences: 37, state: 'playing' }))
    expect(await page.locator('[data-player-position]:visible').innerText()).toBe('13/37')
  })

  for (const width of [1280, 1440]) {
    it(`PC ${width}px — 화면 저장 · 가로 넘침 0`, async () => {
      for (const src of ['browser', 'librivox'] as const) {
        await open(src, width)
        await playBtn().focus()
        await page.keyboard.press('Shift+Tab')
        await page.keyboard.press('Tab')
        await page.waitForTimeout(300)
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
        if (SHOTS) {
          fs.mkdirSync(SHOTS, { recursive: true })
          await page.screenshot({ path: resolve(SHOTS, `floating-audio-play-${src}-${width}.png`), fullPage: false })
        }
      }
    }, 60_000)
  }
})
