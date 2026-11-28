// apps/web/src/lib/reader/__tests__/scene-motion-renderer.browser.test.ts
import fs from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { MOTION_ARTWORK_SAMPLES } from '../scene-motion'

const WEB = resolve(__dirname, '../../../..')
const webRequire = createRequire(join(WEB, 'package.json'))
const testRequire = createRequire(webRequire.resolve('vitest/package.json'))
const esbuild = createRequire(testRequire.resolve('vite'))('esbuild')
interface MotionTestAPI {
  draw: (progress: number) => { changed: number; painted: number; leaks: number; width: number; height: number }
  play: () => void
  cancel: () => void
  done?: { frames: number; canvasBytes: number }
  painted: () => number
}
const ENTRY = `import { createSceneMotionRenderer, playSceneMotion } from '@/lib/reader/scene-motion-renderer'
import { createGpuMotionRenderer } from '@/lib/reader/scene-motion-gpu'
import { playTechnology } from '@/lib/reader/scene-motion-media'
import { MOTION_ARTWORK_SAMPLES } from '@/lib/reader/scene-motion'
const sample = MOTION_ARTWORK_SAMPLES[Number(new URLSearchParams(location.search).get('scene') ?? 0)]
const image = document.querySelector('img'), canvas = document.querySelector('canvas')
let renderer, cancel
const gpu = new URLSearchParams(location.search).get('tech') === 'gpu'
const lottie = new URLSearchParams(location.search).get('tech') === 'lottie'
const api = {
  draw(progress) {
    renderer ??= (gpu ? createGpuMotionRenderer : createSceneMotionRenderer)(image, canvas, sample.spec)
    renderer.draw(progress)
    const copy = document.createElement('canvas'); copy.width = canvas.width; copy.height = canvas.height
    copy.getContext('2d').drawImage(canvas, 0, 0)
    const pixels = copy.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
    const base = document.createElement('canvas'); base.width = canvas.width; base.height = canvas.height
    base.getContext('2d').drawImage(image, 0, 0, base.width, base.height)
    const original = base.getContext('2d').getImageData(0, 0, base.width, base.height).data
    let painted = 0, changed = 0, leaks = 0
    for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
      const i = (y * canvas.width + x) * 4, alpha = pixels[i + 3]
      if (alpha > 10) { painted++; if (Math.abs(pixels[i] - original[i]) + Math.abs(pixels[i+1] - original[i+1]) + Math.abs(pixels[i+2] - original[i+2]) > 8) changed++ }
      if (alpha && sample.spec.protectedAreas.some(([a,b,c,d]) => x/canvas.width >= a && x/canvas.width < c && y/canvas.height >= b && y/canvas.height < d)) leaks++
    }
    return { painted, changed, leaks, width: canvas.width, height: canvas.height }
  },
  play() { renderer?.dispose(); renderer = null; api.done = undefined; cancel = lottie ? playTechnology('lottie', image, canvas, { ...sample.spec, durationMs: 1000 }, metrics => { api.done = metrics }) : playSceneMotion(image, canvas, { ...sample.spec, durationMs: 300 }, metrics => { api.done = metrics }) },
  painted() { const pixels = canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data; let n=0; for(let i=3;i<pixels.length;i+=4)if(pixels[i]>10)n++; return n },
  cancel() { cancel?.() },
}
window.__sceneMotionTest = api
image.src = sample.source
image.decode().then(() => { window.__motionReady = true })`

describe('shared scene renderer — actual painting pixels in Chromium', () => {
  let browser: Browser, server: http.Server, origin: string
  const errors: string[] = [], blocked: string[] = []
  beforeAll(async () => {
    const built = await esbuild.build({ stdin: { contents: ENTRY, resolveDir: WEB, loader: 'ts' }, bundle: true, write: false, format: 'iife', nodePaths: [join(WEB, 'node_modules')], alias: { '@': join(WEB, 'src') }, logLevel: 'silent' })
    const script = built.outputFiles[0].text
    server = http.createServer((request, response) => {
      const pathname = new URL(request.url ?? '/', 'http://test').pathname
      if (pathname === '/test.js') { response.writeHead(200, { 'content-type': 'text/javascript' }); response.end(script); return }
      if (MOTION_ARTWORK_SAMPLES.some(sample => sample.source === pathname)) {
        response.writeHead(200, { 'content-type': 'image/webp' }); response.end(fs.readFileSync(join(WEB, 'public', pathname))); return
      }
      if (pathname.startsWith('/dev-motion/treasure-sea/')) {
        response.writeHead(200, { 'content-type': pathname.endsWith('.json') ? 'application/json' : 'image/png' }); response.end(fs.readFileSync(join(WEB, 'public', pathname))); return
      }
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      response.end('<!doctype html><img style="width:320px;height:480px"><canvas width="1" height="1" style="position:absolute;left:0;top:0;width:320px;height:480px"></canvas><script src="/test.js"></script>')
    })
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
    origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    browser = await chromium.launch()
  }, 60_000)
  afterAll(async () => { await browser?.close(); server?.close(); expect(errors).toEqual([]); expect(blocked).toEqual([]) })
  async function open(index: number, technology: 'canvas' | 'gpu' | 'lottie' = 'canvas'): Promise<Page> {
    const page = await browser.newPage({ viewport: { width: 600, height: 600 } })
    page.on('pageerror', error => errors.push(error.message))
    await page.route('**/*', route => { if (route.request().url().startsWith(origin) && route.request().method() === 'GET') return route.continue(); blocked.push(route.request().url()); return route.abort() })
    await page.goto(`${origin}/?scene=${index}&tech=${technology}`)
    await page.waitForFunction(() => (window as unknown as { __motionReady: boolean }).__motionReady)
    return page
  }
  for (let index = 0; index < MOTION_ARTWORK_SAMPLES.length; index++) {
    it(`${MOTION_ARTWORK_SAMPLES[index]!.title}: GPU changes source pixels with zero paint on protected lettering/faces`, async () => {
      const page = await open(index, 'gpu')
      const result = await page.evaluate(() => {
        const api = (window as unknown as { __sceneMotionTest: MotionTestAPI }).__sceneMotionTest
        return { start: api.draw(0), middle: api.draw(.43), end: api.draw(1) }
      })
      expect(result.start.painted).toBe(0)
      expect(result.middle.changed).toBeGreaterThan(100)
      expect(result.middle.leaks).toBe(0)
      expect(result.end.painted).toBe(0)
      await page.close()
    })
    it(`${MOTION_ARTWORK_SAMPLES[index]!.title}: changes painting pixels while protecting faces and lettering`, async () => {
      const page = await open(index)
      const result = await page.evaluate(() => {
        const api = (window as unknown as { __sceneMotionTest: MotionTestAPI }).__sceneMotionTest
        return { start: api.draw(0), middle: api.draw(.43), end: api.draw(1) }
      })
      expect(result.start.painted).toBe(0)
      expect(result.middle.changed).toBeGreaterThan(100)
      expect(result.middle.leaks).toBe(0)
      expect(result.middle.width).toBe(320)
      expect(result.middle.height).toBe(480)
      expect(result.end.painted).toBe(0)
      await page.close()
    })
  }
  it('Lottie paints into the supplied canvas, rather than an invisible generated canvas', async () => {
    const page = await open(0, 'lottie')
    await page.evaluate(() => (window as unknown as { __sceneMotionTest: MotionTestAPI }).__sceneMotionTest.play())
    await page.waitForFunction(() => (window as unknown as { __sceneMotionTest: MotionTestAPI }).__sceneMotionTest.painted() > 100)
    await page.evaluate(() => (window as unknown as { __sceneMotionTest: MotionTestAPI }).__sceneMotionTest.cancel())
    expect(await page.locator('canvas').evaluate(canvas => (canvas as HTMLCanvasElement).width)).toBe(1)
    await page.close()
  })
  it('finishes one cycle and releases its output buffer', async () => {
    const page = await open(0)
    await page.evaluate(() => (window as unknown as { __sceneMotionTest: MotionTestAPI }).__sceneMotionTest.play())
    await page.waitForFunction(() => !!(window as unknown as { __sceneMotionTest: MotionTestAPI }).__sceneMotionTest.done)
    const state = await page.evaluate(() => ({ metrics: (window as unknown as { __sceneMotionTest: MotionTestAPI }).__sceneMotionTest.done, width: document.querySelector('canvas')!.width }))
    expect(state.metrics!.frames).toBeGreaterThan(1)
    expect(state.metrics!.canvasBytes).toBeGreaterThan(0)
    expect(state.width).toBe(1)
    await page.close()
  })
  it('cancellation clears the picture and never fires completion later', async () => {
    const page = await open(1)
    await page.evaluate(() => { const api = (window as unknown as { __sceneMotionTest: MotionTestAPI }).__sceneMotionTest; api.play(); api.cancel() })
    await page.waitForTimeout(400)
    const state = await page.evaluate(() => ({ done: !!(window as unknown as { __sceneMotionTest: MotionTestAPI }).__sceneMotionTest.done, width: document.querySelector('canvas')!.width }))
    expect(state).toEqual({ done: false, width: 1 })
    await page.close()
  })
})
