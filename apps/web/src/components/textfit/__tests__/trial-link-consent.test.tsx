// apps/web/src/components/textfit/__tests__/trial-link-consent.test.tsx
// T-0359 subrole B — 체험 → 계정 연결 동의 UI 와 ReadingTrial 선택 어댑터를 실제 브라우저(chromium)에 마운트해 확인한다.
//   TrialLinkClient 는 대역(실제 API · Auth · DB 없음). 실제 DcpPlayer(MeaningEvidence 포함)를 그대로 쓴다.
//   기본 꺼짐 회귀: linkEnabled=false 면 대역 · fetch 호출 0, 저장 안내 없음, 예전 로컬 채점 그대로.
//   켜짐: 서버 record 가 채점 · 저장 성공일 때만 로그인/가입(next=/fit/link) 권유 · 실패는 저장되지 않았다고 말하고 직접 재시도.
//   동의 화면: 확인 버튼 전 호출 0 · 요약(수 · 기간 · 모듈 · guided) · 동의 기본 NO · 수락/거절 · 실패 · 재시도 · 계정 맥락 오류.
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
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
const esbuild = createRequire(req.resolve('vite'))('esbuild') as { build: (o: Record<string, unknown>) => Promise<{ metafile?: { inputs: Record<string, unknown> } }> }

/** DcpPlayer → library-pipeline 묶음이 끌고 오는 node 내장 모듈 — 이 화면 경로에서는 실행되지 않으므로 빈 모듈로 막는다 */
const NODE_BUILTIN_STUB = {
  name: 'node-builtin-stub',
  setup(b: { onResolve: (o: { filter: RegExp }, f: (a: { path: string }) => unknown) => void; onLoad: (o: { filter: RegExp; namespace: string }, f: () => unknown) => void }) {
    b.onResolve({ filter: /^(node:)?(fs|path|url|crypto)$/ }, (a) => ({ path: a.path, namespace: 'stub' }))
    b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: `export default {}; export const createHash = () => { throw new Error("stub") }; export const fileURLToPath = (u) => String(u); export const dirname = (p) => p; export const join = (...p) => p.join("/"); export const resolve = (...p) => p.join("/"); export const existsSync = () => false; export const readFileSync = () => { throw new Error("stub") }; export const randomUUID = () => "stub"`, loader: 'js' }))
  },
}

// 계측 대역 — 이름 · 속성을 그대로 모은다. __trackThrow 면 싱크 실패(던짐)를 흉내 낸다
const ANALYTICS_DOUBLE = `export function track(e) { (globalThis.__track ??= []).push({ name: e.name, props: e.props }); if (globalThis.__trackThrow) throw new Error('sink down') }`
// useUser 대역 — 확인된 로그인 사용자를 창에서 바꾼다(실제 Auth 없음)
const AUTH_DOUBLE = `
import { useSyncExternalStore } from 'react'
let user = { id: 'viewer-A' }
let loading = false
const subs = new Set()
globalThis.__setLoading = (value) => { loading = value; subs.forEach((f) => f()) }
globalThis.__setUser = (id) => { user = id ? { id } : null; subs.forEach((f) => f()) }
export function useUser() {
  const u = useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => user)
  const isLoading = useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => loading)
  return { user: u, profile: null, role: 'user', isLoading, isAuthenticated: !!u }
}
`
const ENTRY = `
import { createRoot } from 'react-dom/client'
import { ReadingTrial } from '@/components/textfit/ReadingTrial'
import { TrialLinkConsent } from '@/components/textfit/TrialLinkConsent'
const w = window
w.__calls = []
w.__plan = {}
w.__fetches = 0
const realFetch = w.fetch
w.fetch = (...a) => { w.__fetches++; return realFetch(...a) }
const SUMMARY = { module: 'fit-reading-trial', itemId: 'fit-trial-hero-topic', recordCount: 1, responseCount: 2, firstAt: '2026-11-01T01:00:00.000Z', lastAt: '2026-11-01T01:05:00.000Z', latestCorrect: true, assistance: 'guided', consentVersion: 'fit-trial-link-consent/v1', scope: 'fit-reading-trial:guided-record:v1', pendingExpiresAt: '2026-11-01T01:20:00.000Z' }
const DEFAULTS = {
  record: (i) => ({ ok: true, recordId: 'r1', recordedAt: '2026-11-01T01:05:00.000Z', version: 1, correct: i.choice === 1, answerKey: i.choice === 1 ? { explanation_ko: '서버 해설' } : { answer: 1, explanation_ko: '서버 해설' }, responseCount: 1, assistance: 'guided' }),
  prepare: () => ({ ok: true, summary: SUMMARY }),
  claim: () => ({ ok: true, status: 'linked', linkId: 'l1', linkedAt: '2026-11-01T01:06:00.000Z', recordId: 'r1', replayed: false }),
  decline: () => ({ ok: true, status: 'declined' }),
  abandon: () => ({ ok: true, status: 'abandoned' }),
  withdraw: (linkId) => ({ ok: true, status: 'withdrawn', linkId, withdrawnAt: '2026-11-01T02:00:00.000Z', replayed: false }),
  result: () => ({ ok: true, records: [{ recordId: 'r1', linkId: 'l1', itemId: 'fit-trial-hero-topic', choice: 1, correct: true, responseCount: 2, firstAt: SUMMARY.firstAt, lastAt: SUMMARY.lastAt, linkedAt: '2026-11-01T01:06:00.000Z', assistance: 'guided', consentVersion: 'fit-trial-link-consent/v1' }] }),
}
w.__held = []
w.__release = () => { const q = w.__held; w.__held = []; q.forEach((f) => f()) }
// 계획 항목: 응답 객체 · { __hold: 응답 } (해제 때까지 대기) · { __throw: true } (네트워크 예외) · null (기본값)
const op = (name) => async (input) => {
  w.__calls.push(input ? { op: name, input } : { op: name })
  const q = w.__plan[name]
  const next = q && q.length ? q.shift() : null
  if (next && next.__throw) throw new Error('network')
  if (next && next.__hold) return new Promise((res) => w.__held.push(() => res(next.__hold)))
  return next ?? DEFAULTS[name](input)
}
const client = { record: op('record'), prepare: op('prepare'), claim: op('claim'), decline: op('decline'), abandon: op('abandon'), withdraw: op('withdraw'), result: op('result') }
const mode = new URL(location.href).searchParams.get('m')
const root = createRoot(document.getElementById('root'))
root.render(mode === 'off' ? <ReadingTrial linkEnabled={false} /> : mode === 'on' ? <ReadingTrial linkEnabled linkClient={client} /> : <TrialLinkConsent client={client} />)
w.__unmount = () => root.unmount()
`

let browser: Browser
let server: http.Server
let base = ''

beforeAll(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't0359b-'))
  fs.writeFileSync(path.join(dir, 'analytics.ts'), ANALYTICS_DOUBLE)
  fs.writeFileSync(path.join(dir, 'entry.tsx'), ENTRY)
  fs.writeFileSync(path.join(dir, 'auth.tsx'), AUTH_DOUBLE)
  await esbuild.build({
    entryPoints: [path.join(dir, 'entry.tsx')],
    bundle: true,
    external: ['node:zlib'],
    outfile: path.join(dir, 'app.js'),
    format: 'esm',
    jsx: 'automatic',
    logLevel: 'error',
    banner: { js: 'globalThis.process ??= { env: {} };' },
    // 공개 관문은 빌드 인라인 — 기본 꺼짐 그대로(정의하지 않으면 undefined === '1' 이 false)
    define: { 'process.env.NODE_ENV': '"development"', 'process.env.NEXT_PUBLIC_SUPABASE_URL': '"http://127.0.0.1:9"', 'process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY': '"double"' },
    nodePaths: [path.join(web, 'node_modules')],
    loader: { '.css': 'empty' },
    plugins: [NODE_BUILTIN_STUB],
    alias: {
      '@/lib/analytics/client': path.join(dir, 'analytics.ts'),
      '@/hooks/useAuth': path.join(dir, 'auth.tsx'),
      'server-only': path.join(web, 'src/test/server-only-stub.ts'),
      'node:async_hooks': path.join(web, 'src/test/async-hooks-stub.ts'),
      '@': path.join(web, 'src'),
    },
  })
  const cssInput = path.join(dir, 'tw.input.css'), cssOutput = path.join(dir, 'tw.css')
  fs.writeFileSync(cssInput, '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n')
  execFileSync(process.execPath, [req.resolve('tailwindcss/lib/cli.js'), '-c', path.join(web, 'tailwind.config.ts'), '--content', [path.join(web, 'src/components/textfit/TrialLinkConsent.tsx'), path.join(web, 'src/components/ui/tines-kit.ts')].join(','), '-i', cssInput, '-o', cssOutput], { cwd: web, stdio: 'pipe' })
  const styles = fs.readFileSync(path.resolve(web, '../../packages/design-tokens/src/tokens.css'), 'utf8') + fs.readFileSync(cssOutput, 'utf8')
  fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${styles}</style></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>`)
  server = http.createServer((q, s) => {
    const f = path.join(dir, new URL(q.url ?? '/', 'http://x').pathname.slice(1) || 'index.html')
    if (!f.startsWith(dir) || !fs.existsSync(f)) return void (s.writeHead(404), s.end())
    s.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8' })
    fs.createReadStream(f).pipe(s)
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}/index.html`
  browser = await chromium.launch()
}, 120_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
})

type W = { __calls: { op: string; input?: Record<string, unknown> }[]; __plan: Record<string, unknown[]>; __fetches: number }

async function fresh(mode: 'off' | 'on' | 'consent', plan: Record<string, unknown[]> = {}): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route('**/*', (r) => (r.request().url().startsWith('http://127.0.0.1') ? r.continue() : r.abort()))
  await page.goto(`${base}?m=${mode}`)
  await page.waitForSelector(mode === 'consent' ? '[data-testid="trial-link"]' : '[data-testid="fit-reading-trial"]', { timeout: 10_000 }).catch((e) => {
    throw new Error(`mount failed: ${errors.join(' | ')} ${String(e)}`)
  })
  await page.evaluate((p) => { (window as unknown as W).__plan = p }, plan)
  ;(page as Page & { __errors: string[] }).__errors = errors
  return page
}
const calls = (page: Page) => page.evaluate(() => (window as unknown as W).__calls.map((c) => c.op))
const fetches = (page: Page) => page.evaluate(() => (window as unknown as W).__fetches)
const tid = (page: Page, id: string) => page.locator(`[data-testid="${id}"]`)
const settle = (page: Page) => page.evaluate(() => new Promise((r) => setTimeout(r, 50)))

/** 실제 DcpPlayer 로 보기 하나를 골라 제출 */
async function answer(page: Page, n: number) {
  await tid(page, 'fit-trial-open').click()
  await page.getByRole('radio').nth(n - 1).click()
  await page.getByRole('button', { name: '제출', exact: true }).click()
}

describe('ReadingTrial 연결 어댑터 (마운트 · chromium)', () => {
  it('기본 꺼짐 — 대역 · fetch 호출 0, 저장 · 연결 안내 없음, 로컬 채점 그대로', async () => {
    const page = await fresh('off')
    await answer(page, 2)
    // 로컬 gradeTrial 의 해설이 피드백에 보인다(서버 해설 아님)
    await page.getByText('첫 문장은 같은 쪽도', { exact: false }).first().waitFor()
    await settle(page)
    expect(await calls(page)).toEqual([])
    expect(await fetches(page)).toBe(0)
    expect(await tid(page, 'fit-trial-record-saved').count()).toBe(0)
    expect(await tid(page, 'fit-trial-link-login').count()).toBe(0)
    expect((page as Page & { __errors: string[] }).__errors).toEqual([])
    await page.close()
  }, 60_000)

  it('켜짐 — 고정 문항 · 원문 해시 · 고른 답만 record, 저장 성공 뒤에만 next=/fit/link 로그인 · 가입', async () => {
    const page = await fresh('on')
    await answer(page, 1)
    await tid(page, 'fit-trial-record-saved').waitFor()
    const c = await page.evaluate(() => (window as unknown as W).__calls)
    expect(c).toEqual([{ op: 'record', input: { itemId: 'fit-trial-hero-topic', sourceHash: '0263921ebed4f09cadd442362fbfe8c2864bbf06e2aa0a9c33922128fbe62b71', choice: 1 } }])
    expect(await tid(page, 'fit-trial-link-login').getAttribute('href')).toBe('/login?next=%2Ffit%2Flink')
    expect(await tid(page, 'fit-trial-link-signup').getAttribute('href')).toBe('/signup?next=%2Ffit%2Flink')
    expect(await page.textContent('body')).toContain('서버 해설')
    await page.close()
  }, 60_000)

  it('켜짐 · 확정 거부(rate_limited) — 기록하지 않았다고 말하고 연결 권유 없음, 직접 재시도로만 다시 보낸다', async () => {
    const page = await fresh('on', { record: [{ ok: false, code: 'rate_limited' }] })
    await answer(page, 3)
    await tid(page, 'fit-trial-record-failed').waitFor()
    expect(await page.textContent('body')).toContain('기록하지 않았어요')
    expect(await tid(page, 'fit-trial-record-saved').count()).toBe(0)
    expect(await tid(page, 'fit-trial-link-login').count()).toBe(0)
    await settle(page)
    expect(await calls(page)).toEqual(['record'])
    await tid(page, 'fit-trial-record-retry').focus()
    await page.keyboard.press('Enter')
    await tid(page, 'fit-trial-record-saved').waitFor()
    expect(await calls(page)).toEqual(['record', 'record'])
    await page.close()
  }, 60_000)

  it('켜짐 · 응답 확인 실패(네트워크 · store_unavailable) — 결과를 말하지 않고 「결과를 확인하지 못했어요」, 자동 재전송 0', async () => {
    for (const plan of [{ __throw: true }, { ok: false, code: 'store_unavailable' }]) {
      const page = await fresh('on', { record: [plan] })
      await answer(page, 3)
      await tid(page, 'fit-trial-record-unknown').waitFor()
      const t = (await page.textContent('body')) ?? ''
      expect(t).toContain('결과를 확인하지 못했어요')
      expect(t).not.toContain('저장되지 않았어요')
      expect(t).not.toContain('기록하지 않았어요')
      expect(await tid(page, 'fit-trial-record-saved').count()).toBe(0)
      expect(await tid(page, 'fit-trial-link-login').getAttribute('href')).toBe('/login?next=%2Ffit%2Flink')
      await settle(page)
      expect(await calls(page)).toEqual(['record'])
      await page.close()
    }
  }, 60_000)
})

describe('TrialLinkConsent (마운트 · chromium)', () => {
  it('마운트만으로는 호출 0 — 확인 버튼 뒤 정확한 요약, 동의 기본 NO(연결 버튼 잠김)', async () => {
    const page = await fresh('consent')
    await settle(page)
    expect(await calls(page)).toEqual([])
    await tid(page, 'trial-link-prepare').click()
    await tid(page, 'trial-link-summary').waitFor()
    expect(await tid(page, 'trial-link-count').textContent()).toContain('1건')
    expect(await tid(page, 'trial-link-count').textContent()).toContain('응답 2회')
    expect(await tid(page, 'trial-link-period').textContent()).toContain('~')
    expect(await tid(page, 'trial-link-module').textContent()).toContain('fit-reading-trial')
    expect(await tid(page, 'trial-link-assistance').textContent()).toContain('독립 평가가 아니에요')
    expect(await tid(page, 'trial-link-agree').isChecked()).toBe(false)
    expect(await tid(page, 'trial-link-accept').isDisabled()).toBe(true)
    expect(await calls(page)).toEqual(['prepare'])
    await page.close()
  }, 60_000)

  it('수락 — 키보드로 동의 · 연결, 서버 성공 뒤에만 guided 출처의 연결 결과', async () => {
    const page = await fresh('consent')
    await tid(page, 'trial-link-prepare').click()
    await tid(page, 'trial-link-agree').focus()
    await page.keyboard.press('Space')
    await tid(page, 'trial-link-accept').focus()
    await page.keyboard.press('Enter')
    await tid(page, 'trial-link-records').waitFor()
    expect(await calls(page)).toEqual(['prepare', 'claim', 'result'])
    expect(await tid(page, 'trial-link-provenance').textContent()).toContain('안내(guided) 연습 기록')
    expect(await tid(page, 'trial-link-linked').getAttribute('data-replayed')).toBe('0')
    await page.close()
  }, 60_000)

  it('거절 — claim 없이 끝나고 가입 · 학습은 계속', async () => {
    const page = await fresh('consent')
    await tid(page, 'trial-link-prepare').click()
    await tid(page, 'trial-link-decline').click()
    await tid(page, 'trial-link-declined').waitFor()
    expect(await calls(page)).toEqual(['prepare', 'decline'])
    expect(await tid(page, 'trial-link-continue').getAttribute('href')).toBe('/dashboard')
    expect(await tid(page, 'trial-link-linked').count()).toBe(0)
    await page.close()
  }, 60_000)

  it('연결 확정 거부(rate_limited) → 연결 안 됨 · 직접 재시도 성공', async () => {
    const page = await fresh('consent', { claim: [{ ok: false, code: 'rate_limited' }] })
    await tid(page, 'trial-link-prepare').click()
    await tid(page, 'trial-link-agree').check()
    await tid(page, 'trial-link-accept').click()
    await tid(page, 'trial-link-error').waitFor()
    expect(await page.textContent('body')).toContain('이 계정에 연결되지 않았어요')
    expect(await tid(page, 'trial-link-linked').count()).toBe(0)
    await tid(page, 'trial-link-retry').click()
    await tid(page, 'trial-link-records').waitFor()
    expect(await calls(page)).toEqual(['prepare', 'claim', 'claim', 'result'])
    await page.close()
  }, 60_000)

  it('연결 뒤 응답 확인 실패(서버는 이미 연결) — 결과를 말하지 않고 상태 확인(result)만, claim 재전송 0', async () => {
    for (const plan of [{ __throw: true }, { ok: false, code: 'store_unavailable' }]) {
      const page = await fresh('consent', { claim: [plan] })
      await tid(page, 'trial-link-prepare').click()
      await tid(page, 'trial-link-agree').check()
      await tid(page, 'trial-link-accept').click()
      await tid(page, 'trial-link-unknown').waitFor()
      const t = (await page.textContent('body')) ?? ''
      expect(t).toContain('결과를 확인하지 못했어요')
      expect(t).not.toContain('연결되지 않았어요')
      expect(t).not.toContain('연결했어요')
      expect(await tid(page, 'trial-link-retry').count()).toBe(0)
      await settle(page)
      expect(await calls(page)).toEqual(['prepare', 'claim'])
      await tid(page, 'trial-link-check-status').click()
      await tid(page, 'trial-link-records').waitFor()
      expect(await page.textContent('body')).toContain('연결된 체험 기록을 확인했어요')
      expect(await calls(page)).toEqual(['prepare', 'claim', 'result'])
      await page.close()
    }
  }, 60_000)

  it('U02 — A 의 claim 이 대기 중 사용자 B 로 바뀌면 A 의 늦은 성공을 적용하지 않고 A 요약도 사라진다', async () => {
    const page = await fresh('consent', { claim: [{ __hold: { ok: true, status: 'linked', linkId: 'l1', linkedAt: '2026-11-01T01:06:00.000Z', recordId: 'r1', replayed: false } }] })
    await tid(page, 'trial-link-prepare').click()
    await tid(page, 'trial-link-agree').check()
    await tid(page, 'trial-link-accept').click()
    await tid(page, 'trial-link-busy').waitFor()
    await page.evaluate(() => (window as unknown as { __setUser: (id: string) => void }).__setUser('viewer-B'))
    await tid(page, 'trial-link-prepare').waitFor()
    expect(await tid(page, 'trial-link-summary').count()).toBe(0)
    await page.evaluate(() => (window as unknown as { __release: () => void }).__release())
    await settle(page)
    expect(await tid(page, 'trial-link-linked').count()).toBe(0)
    expect(await tid(page, 'trial-link-summary').count()).toBe(0)
    expect(await tid(page, 'trial-link-prepare').count()).toBe(1)
    expect(await calls(page)).toEqual(['prepare', 'claim'])
    // 로그아웃 — 비공개 화면 없이 로그인 안내만
    await page.evaluate(() => (window as unknown as { __setUser: (id: string | null) => void }).__setUser(null))
    await tid(page, 'trial-link-signed-out').waitFor()
    expect(await tid(page, 'trial-link-prepare').count()).toBe(0)
    expect((page as Page & { __errors: string[] }).__errors).toEqual([])
    await page.close()
  }, 60_000)

  it('U02 — 대기 중 언마운트하면 늦은 응답을 적용하지 않는다(후속 result 호출 0 · 오류 0)', async () => {
    const page = await fresh('consent', { claim: [{ __hold: { ok: true, status: 'linked', linkId: 'l1', linkedAt: '2026-11-01T01:06:00.000Z', recordId: 'r1', replayed: false } }] })
    await tid(page, 'trial-link-prepare').click()
    await tid(page, 'trial-link-agree').check()
    await tid(page, 'trial-link-accept').click()
    await tid(page, 'trial-link-busy').waitFor()
    await page.evaluate(() => (window as unknown as { __unmount: () => void }).__unmount())
    await page.evaluate(() => (window as unknown as { __release: () => void }).__release())
    await settle(page)
    expect(await calls(page)).toEqual(['prepare', 'claim'])
    expect(await page.locator('[data-testid="trial-link"]').count()).toBe(0)
    expect((page as Page & { __errors: string[] }).__errors).toEqual([])
    await page.close()
  }, 60_000)

  it('결과 읽기 실패 — 연결은 사실대로, 결과는 다시 불러오기', async () => {
    const page = await fresh('consent', { claim: [{ ok: true, status: 'linked', linkId: 'l1', linkedAt: 'x', recordId: 'r1', replayed: true }], result: [{ ok: false, code: 'store_unavailable' }] })
    await tid(page, 'trial-link-prepare').click()
    await tid(page, 'trial-link-agree').check()
    await tid(page, 'trial-link-accept').click()
    await tid(page, 'trial-link-result-failed').waitFor()
    expect(await tid(page, 'trial-link-linked').getAttribute('data-replayed')).toBe('1')
    await tid(page, 'trial-link-result-retry').click()
    await tid(page, 'trial-link-records').waitFor()
    await page.close()
  }, 60_000)

  it('계정 맥락 — unauthenticated 는 로그인(next=/fit/link), pending_other_account 는 그만두기 · 재시도 없음', async () => {
    const a = await fresh('consent', { prepare: [{ ok: false, code: 'unauthenticated' }] })
    await tid(a, 'trial-link-prepare').click()
    await tid(a, 'trial-link-error').waitFor()
    expect(await tid(a, 'trial-link-login').getAttribute('href')).toBe('/login?next=%2Ffit%2Flink')
    expect(await tid(a, 'trial-link-retry').count()).toBe(0)
    await a.close()
    const b = await fresh('consent', { claim: [{ ok: false, code: 'pending_other_account' }] })
    await tid(b, 'trial-link-prepare').click()
    await tid(b, 'trial-link-agree').check()
    await tid(b, 'trial-link-accept').click()
    await tid(b, 'trial-link-error').waitFor()
    expect(await b.textContent('body')).toContain('다른 계정에서 시작')
    expect(await tid(b, 'trial-link-retry').count()).toBe(0)
    await tid(b, 'trial-link-abandon').click()
    await tid(b, 'trial-link-abandoned').waitFor()
    expect(await calls(b)).toEqual(['prepare', 'claim', 'abandon'])
    await b.close()
  }, 60_000)

  it('만료 — 연결 없이 계속, 44px 대상 · 보이는 초점', async () => {
    const page = await fresh('consent', { claim: [{ ok: false, code: 'expired' }] })
    await tid(page, 'trial-link-prepare').click()
    const sizes = await page.$$eval('[data-testid="trial-link-summary"] button, [data-testid="trial-link-summary"] label', (els) => els.map((e) => e.getBoundingClientRect().height))
    // Tailwind CSS 를 싣지 않은 번들이라 높이는 클래스로 확인한다
    const cls = await page.$$eval('[data-testid="trial-link-summary"] button, [data-testid="trial-link-summary"] label', (els) => els.map((e) => e.className))
    expect(sizes.length).toBe(3)
    for (const c of cls) expect(c).toMatch(/min-h-\[(4[4-9]|[5-9]\d)px\]/)
    await tid(page, 'trial-link-agree').check()
    await tid(page, 'trial-link-accept').click()
    await tid(page, 'trial-link-error').waitFor()
    expect(await page.textContent('body')).toContain('대기 시간이 지나')
    expect(await tid(page, 'trial-link-continue').getAttribute('href')).toBe('/dashboard')
    await page.close()
  }, 60_000)

  async function linked(plan: Record<string, unknown[]> = {}) {
    const page = await fresh('consent', plan)
    await tid(page, 'trial-link-prepare').click()
    await tid(page, 'trial-link-agree').check()
    await tid(page, 'trial-link-accept').click()
    await tid(page, 'trial-link-records').waitFor()
    return page
  }

  it('연결 해제 — 확인 단계의 범위 문구 · 취소는 호출 0 · 확인 뒤 해제됨', async () => {
    const page = await linked()
    await tid(page, 'trial-link-withdraw').click()
    const scope = (await tid(page, 'trial-link-withdraw-scope').textContent()) ?? ''
    expect(scope).toContain('1건만')
    expect(scope).toContain('비공개 감사 기록으로 남아요')
    expect(scope).toContain('모든 데이터를 지우는 것이 아니에요')
    await tid(page, 'trial-link-withdraw-cancel').click()
    expect(await calls(page)).toEqual(['prepare', 'claim', 'result'])
    await tid(page, 'trial-link-withdraw').focus()
    await page.keyboard.press('Enter')
    await tid(page, 'trial-link-withdraw-confirm-btn').focus()
    await page.keyboard.press('Enter')
    await tid(page, 'trial-link-withdrawn').waitFor()
    expect(await tid(page, 'trial-link-withdrawn').getAttribute('data-replayed')).toBe('0')
    const c = await page.evaluate(() => (window as unknown as W).__calls)
    expect(c.at(-1)).toEqual({ op: 'withdraw', input: 'l1' })
    await page.close()
  }, 60_000)

  it('연결 해제 — 이미 해제 · 거절 · 실패 → 재시도 · 모양 어긋난 성공은 실패', async () => {
    const a = await linked({ withdraw: [{ ok: false, code: 'link_withdrawn' }] })
    await tid(a, 'trial-link-withdraw').click()
    await tid(a, 'trial-link-withdraw-confirm-btn').click()
    await tid(a, 'trial-link-withdrawn').waitFor()
    expect(await tid(a, 'trial-link-withdrawn').getAttribute('data-replayed')).toBe('1')
    await a.close()
    const b = await linked({ withdraw: [{ ok: false, code: 'link_other_account' }] })
    await tid(b, 'trial-link-withdraw').click()
    await tid(b, 'trial-link-withdraw-confirm-btn').click()
    await tid(b, 'trial-link-withdraw-refused').waitFor()
    expect(await tid(b, 'trial-link-withdraw-retry').count()).toBe(0)
    expect(await tid(b, 'trial-link-withdrawn').count()).toBe(0)
    await b.close()
    // 모양이 어긋난 성공 → 알 수 없음 → 상태 확인(아직 연결) → 확정 거부(rate_limited) → 직접 재시도 → 해제됨
    const c = await linked({ withdraw: [{ ok: true, status: 'withdrawn' }, { ok: false, code: 'rate_limited' }] })
    await tid(c, 'trial-link-withdraw').click()
    await tid(c, 'trial-link-withdraw-confirm-btn').click()
    await tid(c, 'trial-link-withdraw-unknown').waitFor()
    expect(await c.textContent('body')).toContain('결과를 확인하지 못했어요')
    expect(await tid(c, 'trial-link-withdrawn').count()).toBe(0)
    await tid(c, 'trial-link-withdraw-check').click()
    await tid(c, 'trial-link-still-linked').waitFor()
    await tid(c, 'trial-link-withdraw').click()
    await tid(c, 'trial-link-withdraw-confirm-btn').click()
    await tid(c, 'trial-link-withdraw-failed').waitFor()
    await tid(c, 'trial-link-withdraw-retry').click()
    await tid(c, 'trial-link-withdraw-confirm-btn').click()
    await tid(c, 'trial-link-withdrawn').waitFor()
    expect((await calls(c)).filter((x) => x === 'withdraw').length).toBe(3)
    await c.close()
  }, 90_000)

  it('연결 해제 뒤 네트워크 실패 — 결과를 말하지 않고 상태 확인에서 사라졌으면 해제됨, withdraw 재전송 0', async () => {
    const page = await linked({ withdraw: [{ __throw: true }], result: [null, { ok: true, records: [] }] })
    await tid(page, 'trial-link-withdraw').click()
    await tid(page, 'trial-link-withdraw-confirm-btn').click()
    await tid(page, 'trial-link-withdraw-unknown').waitFor()
    await tid(page, 'trial-link-withdraw-check').click()
    await tid(page, 'trial-link-withdrawn').waitFor()
    expect((await calls(page)).filter((x) => x === 'withdraw').length).toBe(1)
    await page.close()
  }, 60_000)

  it('F01 — claim 결과 불명 뒤 상태 확인도 실패하면 연결됨이라 말하지 않고 불명 유지 · 읽기 전용 재확인', async () => {
    const page = await fresh('consent', { claim: [{ ok: false, code: 'store_unavailable' }], result: [{ ok: false, code: 'store_unavailable' }, { __throw: true }] })
    await tid(page, 'trial-link-prepare').click()
    await tid(page, 'trial-link-agree').check()
    await tid(page, 'trial-link-accept').click()
    await tid(page, 'trial-link-unknown').waitFor()
    for (let i = 0; i < 2; i++) {
      await tid(page, 'trial-link-check-status').click()
      await tid(page, 'trial-link-unknown').waitFor()
      const t = (await page.textContent('body')) ?? ''
      expect(t).toContain('결과를 확인하지 못했어요')
      expect(t).not.toMatch(/연결했어요|연결된 체험 기록을 확인했어요|연결돼 있던/)
      expect(await tid(page, 'trial-link-linked').count()).toBe(0)
    }
    await tid(page, 'trial-link-check-status').click()
    await tid(page, 'trial-link-records').waitFor()
    expect(await calls(page)).toEqual(['prepare', 'claim', 'result', 'result', 'result'])
    await page.close()
  }, 60_000)

  it('F01 — 상태 확인 성공 · 빈 결과는 중립 제목과 정직한 빈 상태', async () => {
    const page = await fresh('consent', { claim: [{ ok: false, code: 'store_unavailable' }], result: [{ ok: true, records: [] }] })
    await tid(page, 'trial-link-prepare').click()
    await tid(page, 'trial-link-agree').check()
    await tid(page, 'trial-link-accept').click()
    await tid(page, 'trial-link-check-status').click()
    await tid(page, 'trial-link-none').waitFor()
    const t = (await page.textContent('body')) ?? ''
    expect(t).toContain('연결 상태를 확인했어요')
    expect(t).toContain('연결된 체험 기록이 없어요')
    expect(t).not.toMatch(/연결했어요|연결된 체험 기록을 확인했어요/)
    await page.close()
  }, 60_000)

  it('F01 — 실제 claim 성공 뒤 결과 읽기만 실패하면 연결됨 유지 + 다시 불러오기(기존 동작)', async () => {
    const page = await fresh('consent', { result: [{ ok: false, code: 'store_unavailable' }] })
    await tid(page, 'trial-link-prepare').click()
    await tid(page, 'trial-link-agree').check()
    await tid(page, 'trial-link-accept').click()
    await tid(page, 'trial-link-result-failed').waitFor()
    expect(await page.textContent('body')).toContain('이 계정에 연결했어요')
    await page.close()
  }, 60_000)

  it('F02 — 다른 계정 대기(prepare) → 이 브라우저 연결 흐름 끝내기: abandon 1회 · 로컬 종료 문구 · 전역 단정 없음', async () => {
    const page = await fresh('consent', { prepare: [{ ok: false, code: 'pending_other_account' }] })
    await tid(page, 'trial-link-prepare').click()
    await tid(page, 'trial-link-error').waitFor()
    await tid(page, 'trial-link-abandon').focus()
    await page.keyboard.press('Enter')
    await tid(page, 'trial-link-abandoned').waitFor()
    const t = (await tid(page, 'trial-link-abandoned').textContent()) ?? ''
    expect(t).toContain('이 브라우저의 체험 연결 흐름을 끝냈어요')
    expect(t).toContain('이미 계정에 연결된 기록이 있다면 그대로예요')
    expect(t).not.toMatch(/아무것도 연결되지 않았|지웠어요|삭제했어요|해제했어요/)
    expect(await calls(page)).toEqual(['prepare', 'abandon'])
    await page.close()
  }, 60_000)

  it('F02 — 끝내기 요청 자체가 실패하면 결과 불명 유지(끝냈다고 말하지 않음 · 자동 재전송 0)', async () => {
    const page = await fresh('consent', { prepare: [{ ok: false, code: 'pending_other_account' }], abandon: [{ __throw: true }] })
    await tid(page, 'trial-link-prepare').click()
    await tid(page, 'trial-link-abandon').click()
    await tid(page, 'trial-link-unknown').waitFor()
    expect(await tid(page, 'trial-link-abandoned').count()).toBe(0)
    await settle(page)
    expect(await calls(page)).toEqual(['prepare', 'abandon'])
    await page.close()
  }, 60_000)
})

// ── T-0360 계측 배선 — 마운트한 실제 화면 · 대역 track 싱크 ─────────────────────
type TW = { __track?: { name: string; props: Record<string, unknown> }[]; __trackThrow?: boolean }
const tracked = (page: Page) => page.evaluate(() => (window as unknown as TW).__track ?? [])
const linkEvents = async (page: Page) => (await tracked(page)).filter((e) => e.name.startsWith('fit_trial_link_'))
const OPENED = { name: 'fit_trial_link_opened', props: {} }
const ACTION = (action: string) => ({ name: 'fit_trial_link_action', props: { action } })

describe('TrialLinkConsent 계측 (T-0360)', () => {
  it('진입 1회({}) — 다시 그리기(동의 토글 · 요약)에는 다시 보내지 않고, 로그아웃 화면에는 보내지 않는다', async () => {
    const page = await fresh('consent')
    await settle(page)
    expect(await linkEvents(page)).toEqual([OPENED])
    await tid(page, 'trial-link-prepare').click()
    await tid(page, 'trial-link-agree').check()
    await tid(page, 'trial-link-agree').uncheck()
    await settle(page)
    // prepare 는 행동 목록 밖 · 렌더 · 완료는 세지 않는다
    expect(await linkEvents(page)).toEqual([OPENED])
    await page.evaluate(() => (window as unknown as { __setUser: (id: string | null) => void }).__setUser(null))
    await tid(page, 'trial-link-signed-out').waitFor()
    await settle(page)
    expect(await linkEvents(page)).toEqual([OPENED])
    await page.close()
  }, 60_000)

  it('claim · decline — 명시적 클릭만 {action}, 완료 · 결과 읽기는 세지 않는다 · 식별자 없음', async () => {
    const a = await fresh('consent')
    await tid(a, 'trial-link-prepare').click()
    await tid(a, 'trial-link-agree').check()
    await tid(a, 'trial-link-accept').click()
    await tid(a, 'trial-link-records').waitFor()
    await settle(a)
    expect(await linkEvents(a)).toEqual([OPENED, ACTION('claim')])
    await a.close()

    const b = await fresh('consent')
    await tid(b, 'trial-link-prepare').click()
    await tid(b, 'trial-link-decline').click()
    await tid(b, 'trial-link-declined').waitFor()
    expect(await linkEvents(b)).toEqual([OPENED, ACTION('decline')])
    for (const e of await linkEvents(b)) expect(Object.keys(e.props).every((k) => k === 'action')).toBe(true)
    await b.close()
  }, 60_000)

  it('withdraw — 확인 버튼만 센다(열기 · 취소는 아님) · 결과 불명 뒤 상태 확인은 status', async () => {
    const page = await fresh('consent', { withdraw: [{ __throw: true }], result: [null, { ok: true, records: [] }] })
    await tid(page, 'trial-link-prepare').click()
    await tid(page, 'trial-link-agree').check()
    await tid(page, 'trial-link-accept').click()
    await tid(page, 'trial-link-records').waitFor()
    await tid(page, 'trial-link-withdraw').click()
    await tid(page, 'trial-link-withdraw-cancel').click()
    expect(await linkEvents(page)).toEqual([OPENED, ACTION('claim')])
    await tid(page, 'trial-link-withdraw').click()
    await tid(page, 'trial-link-withdraw-confirm-btn').click()
    await tid(page, 'trial-link-withdraw-unknown').waitFor()
    await tid(page, 'trial-link-withdraw-check').click()
    await tid(page, 'trial-link-withdrawn').waitFor()
    expect(await linkEvents(page)).toEqual([OPENED, ACTION('claim'), ACTION('withdraw'), ACTION('status')])
    await page.close()
  }, 60_000)

  it('status · abandon — U03 상태 확인 · F02 끝내기 클릭, 실패 · 재시도 자동 전송은 세지 않는다', async () => {
    const a = await fresh('consent', { claim: [{ ok: false, code: 'store_unavailable' }], result: [{ ok: false, code: 'store_unavailable' }] })
    await tid(a, 'trial-link-prepare').click()
    await tid(a, 'trial-link-agree').check()
    await tid(a, 'trial-link-accept').click()
    await tid(a, 'trial-link-unknown').waitFor()
    await tid(a, 'trial-link-check-status').click()
    await tid(a, 'trial-link-unknown').waitFor()
    await settle(a)
    expect(await linkEvents(a)).toEqual([OPENED, ACTION('claim'), ACTION('status')])
    await a.close()

    const b = await fresh('consent', { prepare: [{ ok: false, code: 'pending_other_account' }], abandon: [{ __throw: true }] })
    await tid(b, 'trial-link-prepare').click()
    await tid(b, 'trial-link-abandon').click()
    await tid(b, 'trial-link-unknown').waitFor()
    await settle(b)
    expect(await linkEvents(b)).toEqual([OPENED, ACTION('abandon')])
    await b.close()
  }, 60_000)

  it('대기 중 반복 클릭(무시되는 클릭)은 세지 않는다', async () => {
    const page = await fresh('consent', { decline: [{ __hold: { ok: true, status: 'declined' } }] })
    await tid(page, 'trial-link-prepare').click()
    await tid(page, 'trial-link-decline').click()
    await tid(page, 'trial-link-busy').waitFor()
    await page.evaluate(() => (window as unknown as { __release: () => void }).__release())
    await tid(page, 'trial-link-declined').waitFor()
    expect((await linkEvents(page)).filter((e) => e.name === 'fit_trial_link_action')).toEqual([ACTION('decline')])
    await page.close()
  }, 60_000)

  it('계측 싱크가 던져도 동의 흐름은 그대로(진입 · claim · 결과)', async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.addInitScript(() => {
      ;(window as unknown as TW).__trackThrow = true
    })
    await page.route('**/*', (r) => (r.request().url().startsWith('http://127.0.0.1') ? r.continue() : r.abort()))
    await page.goto(`${base}?m=consent`)
    await tid(page, 'trial-link-prepare').click()
    await tid(page, 'trial-link-agree').check()
    await tid(page, 'trial-link-accept').click()
    await tid(page, 'trial-link-records').waitFor()
    expect(await calls(page)).toEqual(['prepare', 'claim', 'result'])
    expect(errors).toEqual([])
    await page.close()
  }, 60_000)
})


describe('TRIAL-LINK-RETURN-READ existing account records', () => {
  it('fresh return reads only on explicit native action, showing checked records and existing withdrawal entry', async () => {
    const page = await fresh('consent')
    await settle(page)
    expect(await calls(page)).toEqual([])
    expect(await tid(page, 'trial-link-read-existing').count()).toBe(1)
    await tid(page, 'trial-link-read-existing').focus()
    await page.keyboard.press('Enter')
    await tid(page, 'trial-link-records').waitFor()
    expect(await calls(page)).toEqual(['result'])
    expect(await tid(page, 'trial-link-withdraw').count()).toBe(1)
    expect(await tid(page, 'trial-link-linked').textContent()).not.toContain('claim')
    await page.close()
  }, 60_000)
})


describe('TRIAL-LINK-RETURN-READ recovery and owner lifetime', () => {
  it.each(['no_chain', 'chain_closed', 'expired'])('prepare %s recovers through result only', async code => {
    const page = await fresh('consent', { prepare: [{ ok: false, code }] })
    await tid(page, 'trial-link-prepare').click()
    await tid(page, 'trial-link-error').waitFor()
    await tid(page, 'trial-link-read-existing').click()
    await tid(page, 'trial-link-records').waitFor()
    expect(await calls(page)).toEqual(['prepare', 'result'])
    expect(await tid(page, 'trial-link-withdraw').count()).toBe(1)
    await page.close()
  })
  it('empty result stays distinct and never offers withdrawal', async () => {
    const page = await fresh('consent', { result: [{ ok: true, records: [] }] })
    await tid(page, 'trial-link-read-existing').click()
    await tid(page, 'trial-link-none').waitFor()
    expect(await tid(page, 'trial-link-withdraw').count()).toBe(0)
    expect(await calls(page)).toEqual(['result'])
    await page.close()
  })
  it.each([null, 'no_chain'])('failed read is not linked success and retries result only (%s)', async code => {
    const page = await fresh('consent', { prepare: code ? [{ ok: false, code }] : [], result: [{ __throw: true }] })
    const width = code ? 1440 : 1280
    await page.setViewportSize({ width, height: 900 })
    if (code) { await tid(page, 'trial-link-prepare').click(); await tid(page, 'trial-link-error').waitFor() }
    await tid(page, 'trial-link-read-existing').click()
    await tid(page, 'trial-link-read-failed').waitFor()
    expect(await tid(page, 'trial-link-linked').count()).toBe(0)
    expect(await tid(page, 'trial-link-unknown').count()).toBe(0)
    expect(await tid(page, 'trial-link-withdraw').count()).toBe(0)
    expect(await calls(page)).toEqual(code ? ['prepare', 'result'] : ['result'])
    expect(await tid(page, 'trial-link-result-retry').boundingBox().then(b => b?.height)).toBeGreaterThanOrEqual(44)
    await tid(page, 'trial-link-result-retry').focus()
    if (process.env.TRIAL_RETURN_PC_OUT) await page.screenshot({ path: path.join(process.env.TRIAL_RETURN_PC_OUT, `trial-return-${width}-read-failed.png`), fullPage: true })
    await page.keyboard.press('Enter')
    await tid(page, 'trial-link-records').waitFor()
    expect(await calls(page)).toEqual(code ? ['prepare', 'result', 'result'] : ['result', 'result'])
    await page.close()
  })
  it('held A result and duplicate click cannot survive owner change or create another request', async () => {
    const page = await fresh('consent', { result: [{ __hold: { ok: true, records: [] } }] })
    await tid(page, 'trial-link-read-existing').dblclick()
    await tid(page, 'trial-link-busy').waitFor()
    expect(await calls(page)).toEqual(['result'])
    await page.evaluate(() => (window as unknown as { __setUser: (id: string) => void }).__setUser('viewer-B'))
    await tid(page, 'trial-link-read-existing').waitFor()
    await page.evaluate(() => (window as unknown as { __release: () => void }).__release())
    await settle(page)
    expect(await tid(page, 'trial-link-none').count()).toBe(0)
    expect(await tid(page, 'trial-link-linked').count()).toBe(0)
    expect(await tid(page, 'trial-link-withdraw').count()).toBe(0)
    await tid(page, 'trial-link-read-existing').click()
    await tid(page, 'trial-link-records').waitFor()
    expect(await calls(page)).toEqual(['result', 'result'])
    await page.close()
  })
  it('loading and signed out never offer or automatically request existing records', async () => {
    const page = await fresh('consent')
    await page.evaluate(() => (window as unknown as { __setLoading: (v: boolean) => void }).__setLoading(true))
    await tid(page, 'trial-link-viewer-loading').waitFor()
    expect(await tid(page, 'trial-link-read-existing').count()).toBe(0)
    await page.evaluate(() => { const w = window as unknown as { __setLoading: (v: boolean) => void; __setUser: (id: null) => void }; w.__setUser(null); w.__setLoading(false) })
    await tid(page, 'trial-link-signed-out').waitFor()
    expect(await tid(page, 'trial-link-read-existing').count()).toBe(0)
    expect(await calls(page)).toEqual([])
    await page.close()
  })
  it.each([1280, 1440])('native PC %i has visible focus, 44px target and honest existing-record result', async width => {
    const page = await fresh('consent')
    await page.setViewportSize({ width, height: 900 })
    await tid(page, 'trial-link-prepare').focus()
    await page.keyboard.press('Tab')
    expect(await tid(page, 'trial-link-read-existing').evaluate(el => document.activeElement === el)).toBe(true)
    const before = await tid(page, 'trial-link-read-existing').boundingBox()
    expect(before?.height).toBeGreaterThanOrEqual(44)
    const outline = await tid(page, 'trial-link-read-existing').evaluate(el => getComputedStyle(el).outlineStyle)
    expect(outline).not.toBe('none')
    if (process.env.TRIAL_RETURN_PC_OUT) await page.screenshot({ path: path.join(process.env.TRIAL_RETURN_PC_OUT, `trial-return-${width}-focused.png`), fullPage: true })
    await page.keyboard.press(width === 1280 ? 'Enter' : 'Space')
    await tid(page, 'trial-link-records').waitFor()
    expect(await calls(page)).toEqual(['result'])
    expect(await tid(page, 'trial-link-linked').textContent()).toContain('\uC5F0\uACB0\uB41C \uCCB4\uD5D8 \uAE30\uB85D\uC744 \uD655\uC778')
    expect(await tid(page, 'trial-link-withdraw').count()).toBe(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    if (process.env.TRIAL_RETURN_PC_OUT) await page.screenshot({ path: path.join(process.env.TRIAL_RETURN_PC_OUT, `trial-return-${width}-records.png`), fullPage: true })
    await page.close()
  })
})
