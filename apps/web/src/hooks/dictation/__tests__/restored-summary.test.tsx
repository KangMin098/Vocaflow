// apps/web/src/hooks/dictation/__tests__/restored-summary.test.tsx
// T-0429 — 이 기기 캐시 없이 이어 푼 받아쓰기의 완주 집계가 **이미 저장된 시도**를 함께 센다.
//   실제 useDictationSession · restoreDictationSession · completeDictationSession · DictationSessionClient 를 chromium 에 마운트한다.
// 이중(double): next/navigation · Supabase 클라이언트(조회는 테스트가 준 고정 응답 · 쓰기는 내용까지 기록) · 신원 확인(same) ·
//   음성 제어 · 점수/FSRS 적재(인자 기록) — 실제 Auth · DB 요청 0. RESTORED_CSS · RESTORED_SHOTS 를 주면 PC 1280 · 1440 을 찍는다.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import http from 'node:http'
import { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../..')
const CLIENT = resolve(WEB, 'src/components/dictation/DictationSessionClient.tsx')
const HOOK = resolve(WEB, 'src/hooks/dictation/useDictationSession.ts')
const STORAGE = resolve(WEB, 'src/lib/dictation/storage.ts')
const CSS = process.env.RESTORED_CSS ? fs.readFileSync(resolve(process.env.RESTORED_CSS), 'utf8') : ''
const SHOTS = process.env.RESTORED_SHOTS ? resolve(process.env.RESTORED_SHOTS) : null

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
export function useSearchParams() { return new URLSearchParams(window.__search) }
export function usePathname() { return '/dictate/session' }`,
  // 조회: 세션 행 · 시도 행은 테스트가 준 값(window.__fx) · 쓰기는 표 · 내용까지 기록한다
  '@/lib/supabase/client': `export function createClient() {
  return {
    auth: { getUser: async () => ({ data: { user: { id: window.__user } } }) },
    rpc: async (fn) => { window.__writes.push({ op: 'rpc:' + fn }); return { data: null, error: null } },
    from(table) {
      const c = { filters: [] }
      for (const m of ['select', 'order', 'is', 'not', 'in']) c[m] = () => c
      c.eq = (k, v) => { c.filters.push(k + '=' + v); return c }
      for (const m of ['insert', 'update', 'upsert', 'delete']) c[m] = (p) => {
        window.__writes.push({ op: m + ':' + table, payload: JSON.parse(JSON.stringify(p ?? null)) })
        // 쓰기 응답: 실패 횟수(window.__fail[op])만큼 오류, 그 뒤 성공(갱신은 갱신된 행을 돌려준다)
        const op = m + ':' + table
        c.then = (res, rej) => Promise.resolve().then(() => {
          const left = (window.__fail || {})[op] || 0
          if (left > 0) { window.__fail[op] = left - 1; return { data: null, error: { message: 'net' } } }
          return { data: m === 'update' ? [{ id: 's-1' }] : null, error: null }
        }).then(res, rej)
        return c
      }
      c.maybeSingle = async () => { window.__reads.push(table + ':' + c.filters.join('&')); return window.__fx.session }
      c.limit = async () => { window.__reads.push(table + ':' + c.filters.join('&')); const a = window.__fx.attempts; if (a === 'throw') throw new Error('net'); return a }
      c.single = async () => ({ data: null, error: { message: 'no' } })
      return c
    },
  }
}`,
  '@/components/library/story/use-story-auth-guard': `export function useStoryAuthGuard() { return { guard: { status: 'same' }, status: 'same' } }`,
  '@/hooks/dictation/useAudioControl': `export function useAudioControl() { return { chooseEngine() {}, engine: 'system', englishVoiceAvailable: true, isPlaying: false, iteration: 0, neuralFailed: false, neuralSupported: false, play() {}, preparing: false, repeat() {}, speechFailed: false, stop() {}, warm() {} } }`,
  '@/lib/scores/record-score': `export async function recordGameScore(p) { window.__writes.push({ op: 'score', payload: JSON.parse(JSON.stringify(p)) }) }`,
  '@/lib/srs/flush-actions': `export async function flushPendingSrsResults(items) { window.__writes.push({ op: 'fsrs', payload: items.map((i) => [i.word, i.rating]) }); return { ok: true, persisted: items.length, skipped: 0 } }`,
}

const ENTRY = `import { createElement, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { DictationSessionClient } from '__client__'
import { useDictationSession } from '__hook__'
import { getSession } from '__storage__'
window.__writes = []; window.__reads = []; window.__fail = {}; window.__pushes = []; window.__search = ''; window.__user = 'u-owner'
window.__router = { push: (d) => window.__pushes.push(d), replace: (d) => window.__pushes.push(d), refresh() {}, prefetch() {}, back() {} }
window.__getSession = getSession
function Probe({ id }) {
  const h = useDictationSession(id)
  useEffect(() => { window.__h = h })
  return null
}
let root = null
window.__mountHook = (id) => { root = createRoot(document.getElementById('root')); flushSync(() => root.render(createElement(Probe, { id }))) }
window.__mountClient = (search) => { window.__search = search; root = createRoot(document.getElementById('root')); flushSync(() => root.render(createElement(DictationSessionClient))) }
window.__ready = true`

async function buildHarness(): Promise<string> {
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true,
    write: false,
    format: 'iife',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    banner: { js: 'var process = { env: { NODE_ENV: "development" } };' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
    plugins: [{
      name: 'doubles',
      setup(b) {
        b.onResolve({ filter: /^__client__$/ }, () => ({ path: CLIENT }))
        b.onResolve({ filter: /^__hook__$/ }, () => ({ path: HOOK }))
        b.onResolve({ filter: /^__storage__$/ }, () => ({ path: STORAGE }))
        const names = Object.keys(DOUBLES).map((k) => k.replace(/[/@.]/g, (c) => `\\${c}`)).join('|')
        b.onResolve({ filter: new RegExp(`^(${names})$`) }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path]!, loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  const js = out.outputFiles[0]!.text
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${CSS}</style></head><body><div id="root"></div><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

// ── 고정 자료 ─────────────────────────────────────────────────────
const TEXTS = ['Alpha came home late today.', 'The beta test ran well.', 'Alpha and beta met again.']
const TARGETS = [['alpha'], ['beta'], ['alpha', 'beta']]
const mkItems = (n: number) => Array.from({ length: n }, (_, i) => ({
  index: i, expectedText: TEXTS[i]!, translation: '', targetWords: TARGETS[i]!, targetForms: {}, contextLabel: '',
  attemptCount: 0, hintsUsed: 0, maxHintLevel: 0, replayCount: 0,
}))
const CONFIG = { chunkSize: 1, count: 'all', order: 'sequential', scoring: 'smart', cefr: 'B1', speed: 0.9, autoRepeat: 2, hintsAllowed: true, voice: '' }
const sessionRow = (n: number, extra: Record<string, unknown> = {}) => ({
  id: 's-1', user_id: 'u-owner', title: '세션', source_kind: 'text', text_id: 't-1', library_book_id: null, chapter_idx: null, shared_set_id: null,
  config: CONFIG, items: mkItems(n), started_at: '2026-11-01T00:00:00Z', completed_at: null, total_hints: 0, ...extra,
})
const words = (text: string, status: string) => text.split(' ').map((w) => ({ expected: w, actual: status === 'correct' ? w : 'x', status, similarity: status === 'correct' ? 1 : 0 }))
const att = (idx: number, o: { acc?: number; skipped?: boolean; hints?: number; replay?: number } = {}) => {
  const acc = o.acc ?? 100
  const skipped = o.skipped ?? false
  return {
    session_id: 's-1', user_id: 'u-owner', item_idx: idx, expected: TEXTS[idx], user_input: skipped ? '' : acc === 100 ? TEXTS[idx] : 'x',
    accuracy: skipped ? 0 : acc, hints_used: o.hints ?? 0, replay_count: o.replay ?? 1, skipped,
    word_results: skipped ? [] : words(TEXTS[idx]!, acc === 100 ? 'correct' : 'wrong'),
    error_tags: [], target_words: TARGETS[idx], target_hits: skipped || acc < 100 ? [] : TARGETS[idx],
  }
}
const OK = (data: unknown) => ({ data, error: null })

let server: http.Server
let browser: Browser
let page: Page
let url = ''
let external = 0
const pageErrors: string[] = []

type Write = { op: string; payload?: unknown }
type H = {
  status: string; session: { id: string; currentIndex: number; restored?: unknown[] } | null; restoredCount?: number; unknownHintCount?: number
  awaitingFinish?: boolean; finishSaved?: () => void; isComplete?: boolean; finishFailed?: boolean; retryFinish?: () => void; submitAnswer: (t: string, ms: number) => unknown; next: () => void; skip: () => void; consumeHint: (l: number) => void
}
type W = Window & {
  __fail: Record<string, number>
  __ready?: boolean; __writes: Write[]; __reads: string[]; __pushes: string[]; __h?: H
  __fx: { session: unknown; attempts: unknown }; __mountHook: (id: string) => void; __mountClient: (s: string) => void; __getSession: (id: string) => unknown
}

const settle = () => page.evaluate(() => new Promise((r) => setTimeout(r, 30)))
const fixture = (session: unknown, attempts: unknown) => page.evaluate(([s, a]) => { (window as unknown as W).__fx = { session: s, attempts: a } }, [session, attempts] as const)
const mount = async () => { await page.evaluate(() => (window as unknown as W).__mountHook('s-1')); await settle() }
const h = () => page.evaluate(() => {
  const x = (window as unknown as W).__h!
  return { status: x.status, index: x.session?.currentIndex ?? null, restoredCount: x.restoredCount, unknownHintCount: x.unknownHintCount, awaitingFinish: x.awaitingFinish, isComplete: x.isComplete, finishFailed: x.finishFailed }
})
const writes = () => page.evaluate(() => (window as unknown as W).__writes)
const act = async (fn: string, ...args: unknown[]) => {
  await page.evaluate(([f, a]) => { const x = (window as unknown as W).__h as unknown as Record<string, (...v: unknown[]) => unknown>; x[f as string]!(...(a as unknown[])) }, [fn, args] as const)
  await settle()
}
/** 지금 문항에 정답 그대로(또는 틀린 답) 적고 다음으로 */
const answer = async (text: string) => { await act('submitAnswer', text, 1000); await act('next') }
const completion = async () => {
  const w = await writes()
  const upd = w.find((x) => x.op === 'update:dictation_sessions')?.payload as Record<string, unknown> | undefined
  const score = w.find((x) => x.op === 'score')?.payload as Record<string, unknown> | undefined
  const fsrs = (w.find((x) => x.op === 'fsrs')?.payload ?? []) as Array<[string, number]>
  return { upd, score, fsrs: Object.fromEntries(fsrs), upserts: w.filter((x) => x.op === 'upsert:dictation_attempts').map((x) => (x.payload as { item_idx: number }).item_idx) }
}

beforeAll(async () => {
  const html = await buildHarness()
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
})

beforeEach(async () => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(url)
  await page.waitForFunction(() => (window as unknown as W).__ready, undefined, { timeout: 10_000 }).catch(() => { throw new Error('harness not ready: ' + pageErrors.join(' | ')) })
  await page.evaluate(() => localStorage.clear())
})

describe('반례 — 저장된 시도 + 이어서 푼 문항 → 완주 집계는 합친 전체', () => {
  it('저장 0% + 새 100% → 2문항 · 평균 50(1문항 100 이 아니다)', async () => {
    await fixture(OK(sessionRow(2)), OK([att(0, { acc: 0 })]))
    await mount()
    expect((await h()).index).toBe(1)
    await answer(TEXTS[1]!)
    const c = await completion()
    expect(c.upd).toMatchObject({ completed_items: 2, avg_accuracy: 50 })
    expect(c.score).toMatchObject({ correctCount: 2, totalQuestions: 2, score: 50 })
    // 저장된 0번은 다시 적재하지 않는다 — 이번에 푼 1번만
    expect(c.upserts).toEqual([1])
  })

  it('저장 100% + 새 100% → 2문항 · 평균 100(분자 2 / 분모 1 이 아니다)', async () => {
    await fixture(OK(sessionRow(2)), OK([att(0)]))
    await mount()
    await answer(TEXTS[1]!)
    const c = await completion()
    expect(c.upd).toMatchObject({ completed_items: 2, avg_accuracy: 100 })
    expect(c.score).toMatchObject({ correctCount: 2, totalQuestions: 2, score: 100 })
  })
})

describe('완주는 저장이 확정된 뒤에만 — 적재 실패를 완료로 보이지 않는다', () => {
  const failNext = (op: string, n: number) => page.evaluate(([o, k]) => { (window as unknown as W).__fail[o as string] = k as number }, [op, n] as const)

  it('세션 완주 갱신 실패 → 완료 아님 · 점수 · FSRS 없음 · 다시 저장하면 한 번만 남는다', async () => {
    await fixture(OK(sessionRow(1)), OK([]))
    await mount()
    await failNext('update:dictation_sessions', 1)
    await answer(TEXTS[0]!)
    expect(await h()).toMatchObject({ isComplete: false, finishFailed: true })
    let w = await writes()
    expect(w.some((x) => x.op === 'score' || x.op === 'fsrs')).toBe(false)
    await act('retryFinish')
    expect(await h()).toMatchObject({ isComplete: true, finishFailed: false })
    w = await writes()
    expect(w.filter((x) => x.op === 'score')).toHaveLength(1)
    expect(w.filter((x) => x.op === 'update:dictation_sessions')).toHaveLength(2)
    expect(w.filter((x) => x.op === 'upsert:dictation_attempts')).toHaveLength(1)
  })

  it('마지막 문항 적재 실패 → 완주 전에 한 번 더 보내고, 그 뒤에 완주를 기록한다', async () => {
    await fixture(OK(sessionRow(1)), OK([]))
    await mount()
    await failNext('upsert:dictation_attempts', 1)
    await answer(TEXTS[0]!)
    const ops = (await writes()).map((x) => x.op)
    expect(ops.filter((o) => o === 'upsert:dictation_attempts')).toHaveLength(2)
    expect(ops.lastIndexOf('upsert:dictation_attempts')).toBeLessThan(ops.indexOf('update:dictation_sessions'))
    expect(await h()).toMatchObject({ isComplete: true })
  })

  it('문항 적재가 두 번 실패 → 완주 갱신 · 점수 없음 · 완료 아님', async () => {
    await fixture(OK(sessionRow(1)), OK([]))
    await mount()
    await failNext('upsert:dictation_attempts', 2)
    await answer(TEXTS[0]!)
    const ops = (await writes()).map((x) => x.op)
    expect(ops).not.toContain('update:dictation_sessions')
    expect(ops).not.toContain('score')
    expect(await h()).toMatchObject({ isComplete: false, finishFailed: true })
    expect(await page.evaluate(() => (window as unknown as W).__pushes)).toEqual([])
  })
})

describe('합친 집계의 나머지 사실', () => {
  it('저장된 건너뜀 = 0점 · 그 타깃은 Again(1) 유지', async () => {
    await fixture(OK(sessionRow(2)), OK([att(0, { skipped: true })]))
    await mount()
    await answer(TEXTS[1]!)
    const c = await completion()
    expect(c.upd).toMatchObject({ completed_items: 2, avg_accuracy: 50 })
    expect(c.fsrs).toEqual({ alpha: 1, beta: 4 })
  })

  it('힌트 합 = 저장 힌트 + 새 힌트 · 힌트 없이 100% 인 가장 긴 문장은 저장 시도에서도 센다', async () => {
    // 0번 저장(힌트 0 · 100% · 5낱말) · 1번 저장(힌트 2 · 80%) · 2번 새로(힌트 1 · 100%)
    await fixture(OK(sessionRow(3)), OK([att(0), att(1, { acc: 80, hints: 2 })]))
    await mount()
    expect((await h()).index).toBe(2)
    await act('consumeHint', 1)
    await answer(TEXTS[2]!)
    const c = await completion()
    expect(c.upd).toMatchObject({ completed_items: 3, total_hints: 3, longest_perfect_words: 5 })
    expect(c.upd!.avg_accuracy).toBeCloseTo(93.33, 2)
  })

  it('힌트를 쓴 저장 시도의 타깃은 FSRS 에서 통째로 뺀다 — 같은 낱말이 뒤에서 높게 맞아도', async () => {
    // 0번 저장: alpha · 힌트 1(단계 모름). 2번 새로: alpha + beta 힌트 없이 100%. 1번 저장: beta · 힌트 0 · 100%
    await fixture(OK(sessionRow(3)), OK([att(0, { hints: 1 }), att(1)]))
    await mount()
    expect(await h()).toMatchObject({ restoredCount: 2, unknownHintCount: 1 })
    await answer(TEXTS[2]!)
    const c = await completion()
    expect(c.fsrs).toEqual({ beta: 4 })
    expect('alpha' in c.fsrs).toBe(false)
  })

  it('응답 순서가 뒤섞여도 번호로 정렬한다 → 다음 문항 2', async () => {
    await fixture(OK(sessionRow(3)), OK([att(1), att(0, { acc: 0 })]))
    await mount()
    expect(await h()).toMatchObject({ status: 'ready', index: 2, restoredCount: 2 })
    await answer(TEXTS[2]!)
    const c = await completion()
    expect(c.upd).toMatchObject({ completed_items: 3 })
    expect(c.upd!.avg_accuracy).toBeCloseTo(66.67, 2)
  })

  it('모든 문항이 저장됐지만 완주 기록 없음 → 자동 완주 없음 · 누르면 저장된 결과로 마침(재제출 없음)', async () => {
    await fixture(OK(sessionRow(2)), OK([att(0, { acc: 0 }), att(1)]))
    await mount()
    expect(await h()).toMatchObject({ status: 'ready', awaitingFinish: true, index: 1 })
    expect(await writes()).toEqual([])
    // 마지막 문항을 다시 제출 · 건너뛰기 · 다음 해도 아무 일 없다
    await act('submitAnswer', TEXTS[1]!, 1000)
    await act('skip')
    await act('next')
    expect(await writes()).toEqual([])
    await act('finishSaved')
    const c = await completion()
    expect(c.upd).toMatchObject({ completed_items: 2, avg_accuracy: 50 })
    expect(c.upserts).toEqual([])
  })

  it('저장된 시도가 없는 새 복원은 기존 집계 그대로', async () => {
    await fixture(OK(sessionRow(2)), OK([]))
    await mount()
    expect(await h()).toMatchObject({ index: 0, restoredCount: 0, awaitingFinish: false })
    await answer(TEXTS[0]!)
    await answer('wrong words')
    const c = await completion()
    expect(c.upd).toMatchObject({ completed_items: 2 })
    expect(c.upserts).toEqual([0, 1])
  })

  it('조회는 본인 · 이 세션으로 명시해 거른다', async () => {
    await fixture(OK(sessionRow(2)), OK([]))
    await mount()
    const reads = await page.evaluate(() => (window as unknown as W).__reads)
    expect(reads).toContain('dictation_attempts:session_id=s-1&user_id=u-owner')
  })
})

describe('T-0429 F01 — 채점 시도의 정렬이 빠지면 반복 타깃의 높은 등급이 세션 최저를 가리지 못한다', () => {
  for (const [name, wr] of [
    ['정렬 비었음', []],
    ['정렬에 타깃(Alpha) 토큰 없음', [{ expected: 'came', actual: 'came', status: 'correct', similarity: 1 }]],
  ] as const) {
    it(`저장 0번(alpha · 힌트 0 · ${name}) → unavailable · 뒤 문항의 alpha 를 맞혀 FSRS 4 로 보낼 길이 없다 · 쓰기 0`, async () => {
      // 2번 문항이 alpha 를 다시 담는다(반복 타깃). 고치기 전에는 복원이 통과해 2번을 맞히면 alpha=4 가 남았다.
      await fixture(OK(sessionRow(3)), OK([{ ...att(0), word_results: wr }, att(1)]))
      await mount()
      expect(await h()).toMatchObject({ status: 'unavailable', index: null })
      await act('submitAnswer', TEXTS[2]!, 1000)
      await act('next')
      const w = await writes()
      expect(w).toEqual([])
      expect(w.some((x) => x.op === 'fsrs')).toBe(false)
    })
  }

  it('대조: 같은 반복 타깃이라도 저장 정렬이 온전하면 복원 · 완주 · alpha 는 저장 등급(4)과 새 등급의 최저', async () => {
    await fixture(OK(sessionRow(3)), OK([att(0, { acc: 0 }), att(1)]))
    await mount()
    expect(await h()).toMatchObject({ status: 'ready', index: 2 })
    await answer(TEXTS[2]!)
    const c = await completion()
    // 저장 0번은 alpha 를 틀렸다(wrong → Again 1) — 뒤의 정답 4 가 그것을 가리지 않는다
    expect(c.fsrs.alpha).toBe(1)
  })
})

describe('못 믿을 저장 시도 → unavailable · 세션 · 캐시 · 쓰기 0', () => {
  const bad: Array<[string, unknown]> = [
    ['형태 불량(정확도 없음)', OK([{ ...att(0), accuracy: null }])],
    ['정확도 범위 밖', OK([{ ...att(0), accuracy: 140 }])],
    ['낱말 결과 불량', OK([{ ...att(0), word_results: [{ expected: 'a' }] }])],
    ['문항 범위 밖', OK([att(0), { ...att(1), item_idx: 5 }])],
    ['중복 번호', OK([att(0), att(0)])],
    ['자료 불일치(정답 문장 다름)', OK([{ ...att(0), expected: 'Another sentence.' }])],
    ['자료 불일치(타깃 다름)', OK([{ ...att(0), target_words: ['gamma'] }])],
    ['다른 주인 행', OK([{ ...att(0), user_id: 'u-other' }])],
    ['앞 문항 빈칸(1번만 저장)', OK([att(1)])],
    ['조회 오류', { data: null, error: { message: 'timeout' } }],
    ['조회 예외', 'throw'],
  ]
  for (const [name, attempts] of bad) {
    it(name, async () => {
      await fixture(OK(sessionRow(3)), attempts)
      await mount()
      expect(await h()).toMatchObject({ status: 'unavailable', index: null })
      expect(await page.evaluate(() => (window as unknown as W).__getSession('s-1') ?? null)).toBeNull()
      await act('submitAnswer', TEXTS[0]!, 1000)
      await act('skip')
      await act('next')
      expect(await writes()).toEqual([])
    })
  }
})

describe('DictationSessionClient — 저장 시도 안내 · 저장된 결과로 마치기', () => {
  const notice = () => page.locator('[data-dictation-restored-notice]')

  it('이어 푼 세션: 실제 수를 말하는 안내 · 넘침 없음', async () => {
    await fixture(OK(sessionRow(3)), OK([att(0, { hints: 1 }), att(1)]))
    await page.evaluate(() => (window as unknown as W).__mountClient('sessionId=s-1'))
    await settle()
    expect(await notice().isVisible()).toBe(true)
    const text = (await notice().textContent())!.replace(/\s+/g, ' ')
    expect(text).toContain('이전에 저장된 2문항')
    expect(text).toContain('단어 1개는 이번 복습 일정에 반영하지 않아요')
    expect(await notice().getAttribute('role')).toBe('status')
    for (const w of [1280, 1440]) {
      await page.setViewportSize({ width: w, height: 900 })
      await settle()
      const box = (await notice().boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(w)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
      if (SHOTS) await page.screenshot({ path: resolve(SHOTS, `notice-${w}.png`), fullPage: true })
    }
  })

  it('저장 시도가 없으면 안내도 없다', async () => {
    await fixture(OK(sessionRow(2)), OK([]))
    await page.evaluate(() => (window as unknown as W).__mountClient('sessionId=s-1'))
    await settle()
    expect(await notice().count()).toBe(0)
  })

  it('모두 저장된 세션: 키보드로 「저장된 답으로 결과 보기」 → 완주 1회 · 결과로 이동 · 44px · 초점 표시', async () => {
    await fixture(OK(sessionRow(2)), OK([att(0, { acc: 0 }), att(1)]))
    await page.evaluate(() => (window as unknown as W).__mountClient('sessionId=s-1'))
    await settle()
    expect(await page.locator('[data-dictation-restore="all-attempted"]').isVisible()).toBe(true)
    expect(await writes()).toEqual([])
    const btn = page.getByRole('button', { name: '저장된 답으로 결과 보기' })
    const cls = (await btn.getAttribute('class')) ?? ''
    expect(cls).toContain('min-h-[44px]')
    expect(cls).toContain('focus-visible:ring-2')
    for (const w of [1280, 1440]) {
      await page.setViewportSize({ width: w, height: 900 })
      await settle()
      await btn.focus()
      await page.keyboard.press('Shift+Tab')
      await page.keyboard.press('Tab')
      expect(await btn.evaluate((el) => el === document.activeElement)).toBe(true)
      if (CSS) {
        expect((await btn.boundingBox())!.height).toBeGreaterThanOrEqual(44)
        expect(await btn.evaluate((el) => getComputedStyle(el).boxShadow)).not.toBe('none')
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
      if (SHOTS) await page.screenshot({ path: resolve(SHOTS, `all-attempted-${w}.png`), fullPage: true })
    }
    await page.keyboard.press('Enter')
    await settle()
    await page.keyboard.press('Enter')
    await settle()
    const c = await completion()
    expect(c.upd).toMatchObject({ completed_items: 2, avg_accuracy: 50 })
    expect((await writes()).filter((x) => x.op === 'update:dictation_sessions')).toHaveLength(1)
    expect(c.upserts).toEqual([])
    expect(await page.evaluate(() => (window as unknown as W).__pushes)).toEqual(['/dictate/results?sessionId=s-1'])
  })
})
