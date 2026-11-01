// apps/web/src/lib/learner/__tests__/r0-single-mc-pc.test.ts
//
// T-0368 화면 합성 — 동결 T-0366 R0SingleMcTask(f80e92b2)를 이 브랜치의 키 없는 공개 서술(실제 167 · 147 단어 지문)과
//   클라이언트 어댑터로 브라우저(chromium)에 마운트한다. 서버 응답은 Node 에서 실제 T-0367 함수로 만든 값을 그대로 넘긴다.
// 이중(double): 전송(창 전역) · 저장소(메모리) · 인증 주체 · 자격(FIXTURE_ONLY). 실제 Auth · DB · 네트워크 0.
// R0_PC_CSS(빌드한 앱 CSS) · R0_PC_SHOTS(저장 폴더)를 주면 1280 · 1440 화면을 찍는다.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import { createRequire } from 'node:module'
import type { AddressInfo } from 'node:net'
import os from 'node:os'
import path from 'node:path'

import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { responseOf, type AttemptWrite } from '@/lib/knowledge/practice-writer'

import { captureOwnRows, lookupR0McManifest, r0McPublicDescriptor, withStoredContentHash } from '../r0-single-mc-material'

const WEB = path.resolve(__dirname, '../../../..')
const REPO66 = 'D:/workspace/vocaflow-teacher-worksheet-pages'
const REPO67 = 'D:/workspace/Vocaflow-pilot-c'
const HAVE = fs.existsSync(REPO66) && fs.existsSync(REPO67)
const CSS = process.env.R0_PC_CSS ? fs.readFileSync(path.resolve(process.env.R0_PC_CSS), 'utf8') : ''
const SHOTS = process.env.R0_PC_SHOTS ? path.resolve(process.env.R0_PC_SHOTS) : null

const vitestRequire = createRequire(createRequire(path.resolve(WEB, 'package.json')).resolve('vitest/package.json'))
interface Resolved { path: string; namespace?: string }
interface PluginBuild {
  onResolve(o: { filter: RegExp }, cb: (a: { path: string; kind: string }) => Resolved | Promise<Resolved>): void
  resolve(p: string, o: { resolveDir: string; kind: string }): Promise<Resolved>
}
const esbuild = createRequire(vitestRequire.resolve('vite'))('esbuild') as {
  build(o: Record<string, unknown> & { plugins: { name: string; setup(b: PluginBuild): void }[] }): Promise<{ outputFiles: { text: string }[] }>
}

const S1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const USER = '11111111-1111-4111-8111-111111111111'

let tmp = ''
let server: http.Server
let browser: Browser
let page: Page
let url = ''
let external = 0
/** Node 에서 실제 T-0367 함수로 만든 저장 응답(봉투 포함) */
const replies: Record<string, unknown> = {}

const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { R0SingleMcTask } from '__task__'
import { createR0McAdapter, toUiDisplayItem } from '__adapter__'
window.__sent = []
let root = null
window.__mount = ({ descriptor, viewerContext, attemptId, eligibility, submitReply, statusReply }) => {
  const transport = {
    submit: (req) => { window.__sent.push({ kind: 'submit', req }); return Promise.resolve(submitReply) },
    readStatus: (req) => { window.__sent.push({ kind: 'status', req }); return Promise.resolve(statusReply) },
  }
  const adapter = createR0McAdapter(descriptor, transport)
  if (!root) root = createRoot(document.getElementById('root'))
  flushSync(() => root.render(createElement('main', { style: { maxWidth: '760px', margin: '24px auto', padding: '0 24px' } },
    createElement(R0SingleMcTask, { key: attemptId + viewerContext, item: toUiDisplayItem(descriptor), viewerContext, attemptId, eligibility, adapter }),
    createElement('p', { className: 'mt-4 font-body text-[12px] text-[var(--t3)]' }, descriptor.attribution.credit + ' · ', createElement('a', { href: descriptor.attribution.publisherHome }, descriptor.attribution.publisher)))))
}
window.__ready = true`

async function buildHarness(): Promise<string> {
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true,
    write: false,
    format: 'iife',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    nodePaths: [path.resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
    plugins: [{
      name: 'seams',
      setup(b) {
        b.onResolve({ filter: /^__task__$/ }, () => ({ path: path.join(tmp, 'R0SingleMcTask.tsx') }))
        b.onResolve({ filter: /^__adapter__$/ }, () => ({ path: path.resolve(WEB, 'src/lib/learner/r0-single-mc-adapter.ts') }))
        b.onResolve({ filter: /^@\/lib\/learner\/r0-single-mc-contract$/ }, () => ({ path: path.join(tmp, 'r0-single-mc-contract.ts') }))
        b.onResolve({ filter: /^\.\/DcpItems$/ }, () => ({ path: path.resolve(WEB, 'src/components/practice/DcpItems.tsx') }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  const js = out.outputFiles[0].text
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${CSS}</style></head><body><div id="root"></div><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

/** 실제 T-0367 제출 한 번 — FIXTURE_ONLY 자격으로 저장 응답 봉투를 만든다 */
async function realStoredReply(materialId: string, choice: number): Promise<unknown> {
  const srv = await import(/* @vite-ignore */ path.join(tmp, 'r0-single-mc-server.ts'))
  const rows: Array<Record<string, unknown>> = []
  const mem = {
    submit: async (w: AttemptWrite) => {
      rows.push({ user_id: w.userId, client_mutation_id: w.clientMutationId, item_ref: w.itemRef, task_key: w.taskKey, content_hash: w.contentHash, phase: w.phase, help_level: w.helpLevel, is_correct: w.isCorrect, answered_at: w.answeredAt, synthetic: w.synthetic, application_id: w.applicationId, response: responseOf(w) })
      return 'inserted' as const
    },
    readOwn: async (a: { userId: string; clientMutationId: string }) => rows.find((r) => r.user_id === a.userId && r.client_mutation_id === a.clientMutationId) ?? null,
    listOwn: async () => rows,
  }
  const cap = captureOwnRows(mem)
  const d = r0McPublicDescriptor(materialId)!
  const r = await srv.submitR0SingleMc(
    { attemptSessionId: S1, materialId, revisions: { draft: d.draftId, source: d.sourceId, excerpt: d.excerptId, prompt: d.promptVersion, rubric: d.rubricRevision }, choice },
    {
      verifiedUserId: async () => USER,
      lookupManifest: async (id: string) => { const e = await lookupR0McManifest(id); return e && { ...e, qualification: { ...e.qualification, status: 'qualified' } } }, // FIXTURE_ONLY
      currentEligibility: async () => 'eligible', // FIXTURE_ONLY
      isSyntheticUser: async () => true,
      loadStore: () => cap.store,
      now: () => '2026-11-01T12:00:00.000Z',
    },
  )
  return withStoredContentHash(r, cap.lastRow())
}

beforeAll(async () => {
  if (!HAVE) return
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'r0-pc-'))
  const get = (repo: string, c: string, f: string) => fs.writeFileSync(path.join(tmp, path.basename(f)), execFileSync('git', ['-C', repo, 'show', `${c}:${f}`], { encoding: 'utf8' }))
  get(REPO66, 'f80e92b2', 'apps/web/src/components/practice/R0SingleMcTask.tsx')
  get(REPO66, 'f80e92b2', 'apps/web/src/lib/learner/r0-single-mc-contract.ts')
  get(REPO67, '83e7f3d5', 'apps/web/src/lib/learner/r0-single-mc-server.ts')
  get(REPO67, '83e7f3d5', 'apps/web/src/lib/learner/r0-single-mc-store.ts')
  replies.grassMet = await realStoredReply('r0-grass-main-01', 2)
  replies.spreadUnmet = await realStoredReply('r0-spread-main-01', 1)
  const html = await buildHarness()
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
  if (tmp) fs.rmSync(tmp, { recursive: true, force: true })
  expect(external).toBe(0)
})

type W = Window & { __ready?: boolean; __sent: Array<{ kind: string; req: Record<string, unknown> }>; __mount: (p: object) => void }

async function open(width: number, materialId: string, submitReply: unknown, statusReply: unknown = { status: 'empty' }, eligibility = 'eligible') {
  await page.setViewportSize({ width, height: 900 })
  await page.goto(url)
  await page.waitForFunction(() => (window as unknown as W).__ready)
  await page.evaluate((p) => (window as unknown as W).__mount(p), { descriptor: r0McPublicDescriptor(materialId), viewerContext: 'viewer-epoch-1', attemptId: S1, eligibility, submitReply, statusReply })
}
const noOverflow = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
const shot = async (name: string) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, name), fullPage: true }) } }
/** 키보드로 n 번 선택지에 가서 고르고 제출 */
async function chooseByKeyboard(n: number) {
  const radio = page.getByRole('radio').nth(n - 1)
  await radio.focus()
  await page.keyboard.press('Space')
  const submit = page.getByRole('button', { name: '제출' })
  await submit.focus()
  await page.keyboard.press('Enter')
}

describe.skipIf(!HAVE)('실제 T-0366 화면 + 키 없는 실제 지문 + 어댑터', () => {
  for (const width of [1280, 1440]) {
    it(`PC${width}: Grass 167단어 · 키보드 선택 → 실제 0367 저장 영수증 → met`, async () => {
      await open(width, 'r0-grass-main-01', replies.grassMet)
      const passage = r0McPublicDescriptor('r0-grass-main-01')!.passage
      expect(passage.split(/\s+/).filter(Boolean).length).toBe(167)
      expect(await page.locator('body').innerText()).toContain('like watching grass grow')
      // 지문은 선택 가능한 텍스트
      expect(await page.evaluate(() => { const r = document.createRange(); const p = [...document.querySelectorAll('p')].find((x) => x.textContent?.startsWith('Springtime')); if (!p) return false; r.selectNodeContents(p); const s = getSelection()!; s.removeAllRanges(); s.addRange(r); return s.toString().length > 100 })).toBe(true)
      for (const r of await page.getByRole('radio').all()) if (CSS) expect((await r.boundingBox())!.height).toBeGreaterThanOrEqual(44)
      expect(await noOverflow()).toBe(true)
      await page.getByRole('radio').nth(1).focus()
      await shot(`pc${width}-1-grass-focus.png`)
      await chooseByKeyboard(2)
      await page.waitForFunction(() => document.body.innerText.includes('기준을 충족했어요'))
      const sent = await page.evaluate(() => (window as unknown as W).__sent)
      expect(sent).toHaveLength(1)
      expect(Object.keys(sent[0].req).sort()).toEqual(['attemptSessionId', 'choice', 'materialId', 'revisions'])
      expect(JSON.stringify(sent[0].req)).not.toContain('viewer-epoch')
      expect(await noOverflow()).toBe(true)
      await shot(`pc${width}-2-grass-met.png`)
    })

    it(`PC${width}: Spread 147단어 · 저장 응답 contentHash 불일치 → 결과 대신 보류`, async () => {
      const bad = { ...(replies.spreadUnmet as Record<string, unknown>), contentHash: 'f'.repeat(64) }
      await open(width, 'r0-spread-main-01', bad)
      expect(r0McPublicDescriptor('r0-spread-main-01')!.passage.split(/\s+/).filter(Boolean).length).toBe(147)
      await chooseByKeyboard(1)
      await page.waitForFunction(() => document.body.innerText.includes('결과를 이 과제에 맞춰 확인할 수 없어요'))
      expect(await page.locator('body').innerText()).not.toContain('기준에는 닿지 않았어요')
      expect(await noOverflow()).toBe(true)
      await shot(`pc${width}-3-spread-mismatch-hold.png`)
    })

    it(`PC${width}: 미확정(unavailable) → 상태 확인(같은 시도만) → 저장 영수증 unmet`, async () => {
      await open(width, 'r0-spread-main-01', { status: 'unavailable' }, replies.spreadUnmet)
      await chooseByKeyboard(1)
      await page.waitForFunction(() => document.body.innerText.includes('확인하지 못했어요'))
      const check = page.getByRole('button', { name: '이 응답의 상태 확인' })
      if (CSS) expect((await check.boundingBox())!.height).toBeGreaterThanOrEqual(44)
      await check.focus()
      expect(await page.evaluate(() => getComputedStyle(document.activeElement!).boxShadow !== 'none' || getComputedStyle(document.activeElement!).outlineStyle !== 'none')).toBe(true)
      await shot(`pc${width}-4-spread-unknown-focus.png`)
      await page.keyboard.press('Enter')
      await page.waitForFunction(() => document.body.innerText.includes('기준에는 닿지 않았어요'))
      const sent = await page.evaluate(() => (window as unknown as W).__sent)
      expect(sent.map((s) => s.kind)).toEqual(['submit', 'status'])
      expect(sent[1].req).toEqual({ attemptSessionId: S1 })
      await shot(`pc${width}-5-spread-unmet.png`)
    })
  }

  it('기본 HOLD 자격이면 화면이 응답을 받지 않는다(전송 0)', async () => {
    await open(1280, 'r0-grass-main-01', replies.grassMet, { status: 'empty' }, 'hold')
    expect(await page.locator('body').innerText()).toContain('보류 중')
    expect(await page.getByRole('radio').count()).toBe(0)
    expect(await page.evaluate(() => (window as unknown as W).__sent)).toEqual([])
  })
})
