// apps/web/src/components/library/vocab/__tests__/VocabSetPreviewModal-read-retry.test.tsx
// @vitest-environment node
// T-0490 — 세트 미리보기 단어 읽기 실패에 명시적 「다시 불러오기」. 다시 불러오는 동안 안내 · 단추 유지(초점), 자동 재시도 없음.
// 실제 모달 조립 · 초점은 file:// 브라우저 하네스(output/claude-team/vocab-preview-read-retry/harness)가 잰다.
import fs from 'node:fs'
import path from 'node:path'
import type { ReactElement } from 'react'
import { renderToString } from 'react-dom/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createRequire } from 'node:module'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase/client', () => ({ createClient: vi.fn() }))
vi.mock('@/components/game/CourseLauncher', () => ({ default: () => null }))
vi.mock('@/components/ui/Dialog', () => ({ Dialog: ({ footer }: { footer?: React.ReactNode }) => <section role="dialog">{footer}</section> }))

import { PreviewReadError, loadPreviewWords, VocabSetPreviewModal } from '../VocabSetPreviewModal'
import type { PublishedVocabSet } from '@/lib/library/vocab/queries'

describe('VocabSetPreviewModal subscription error display', () => {
  const set = { id: 's1', title: 'Chapter words', category: 'themed', wordCount: 8 } as PublishedVocabSet
  const draw = (extra: { errorMessage?: string | null; isPending?: boolean; isSubscribed?: boolean } = {}) => renderToString(
    <VocabSetPreviewModal set={set} isSubscribed={false} isPending={false} onToggle={() => {}} onClose={() => {}} {...extra} />,
  )
  it.each([false, true])('shows a caller failure beside the enabled 44px action, subscribed=%s', (isSubscribed) => {
    const html = draw({ errorMessage: '변경 결과를 확인하지 못했어요.', isSubscribed })
    expect(html).toContain('role="dialog"')
    expect(html).toContain('role="alert"')
    expect(html).toContain('변경 결과를 확인하지 못했어요.')
    expect(html).toContain(isSubscribed ? '구독 해지' : '내 단어장에 추가')
    expect(html).toContain('min-h-[44px]')
    expect(html).toContain('focus-visible:')
    expect(html).not.toContain('disabled=""')
  })
  it('keeps the error visible while the existing retry action is pending', () => {
    const html = draw({ errorMessage: '확인하지 못했어요.', isPending: true })
    expect(html).toContain('role="alert"')
    expect(html).toContain('disabled=""')
  })
  it('omitting the new prop produces the same controls as an explicitly empty error', () => {
    expect(draw()).toBe(draw({ errorMessage: null }))
    expect(draw()).not.toContain('role="alert"')
  })
})

/** shared_words 질의 대역 — 호출 순서대로 결과를 돌려준다(체인 어디서 끝나도 thenable) */
function scripted(results: Array<{ data: unknown; error: unknown } | 'throw'>) {
  const calls: string[] = []
  const client = {
    from: (t: string) => {
      calls.push(t)
      const r = results.shift() ?? { data: [], error: null }
      const chain: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'not', 'order', 'limit', 'range']) chain[m] = () => chain
      chain.then = (ok: (v: unknown) => void, bad: (e: unknown) => void) => (r === 'throw' ? bad(new Error('network')) : ok(r))
      return chain
    },
  }
  return { client: client as unknown as SupabaseClient, calls }
}
const row = (word: string) => ({ word, meaning_ko: '뜻', part_of_speech: 'n', cefr_level: 'A2', korean_learner_note: null })
const live = () => false

describe('VocabSetPreviewModal read retry', () => {
  it('(a) failure block: role=alert message + type=button 다시 불러오기 (44px, focus ring)', () => {
    const html = renderToString(<PreviewReadError message="단어를 불러오지 못했어요" retrying={false} onRetry={() => {}} />)
    expect(html).toContain('role="alert"')
    expect(html).toContain('단어를 불러오지 못했어요')
    const btn = html.match(/<button[^>]*data-testid="vocab-preview-retry"[^>]*>/)?.[0] ?? ''
    expect(btn).toContain('type="button"')
    expect(btn).toContain('min-h-[44px]')
    expect(btn).toContain('focus-visible:')
    expect(btn).not.toContain('aria-disabled="')
    expect(html).toContain('다시 불러오기')
  })

  it('(b) one retry per press; a press while retrying is ignored; the button stays mounted (busy)', () => {
    const onRetry = vi.fn()
    const idle = PreviewReadError({ message: 'x', retrying: false, onRetry }) as ReactElement<{ children: ReactElement[] }>
    const btn = (el: ReactElement<{ children: ReactElement[] }>) => el.props.children[1] as ReactElement<{ onClick: () => void }>
    btn(idle).props.onClick()
    expect(onRetry).toHaveBeenCalledTimes(1)
    const busy = PreviewReadError({ message: 'x', retrying: true, onRetry }) as ReactElement<{ children: ReactElement[] }>
    btn(busy).props.onClick()
    btn(busy).props.onClick()
    expect(onRetry).toHaveBeenCalledTimes(1)
    const html = renderToString(busy)
    expect(html).toContain('aria-busy="true"')
    expect(html).toContain('aria-disabled="true"')
    expect(html).toContain('role="alert"')
  })

  it('(b/c) loadPreviewWords: failure on any read → failed; success → words; rejection → failed (not stuck loading)', async () => {
    expect(await loadPreviewWords(scripted([{ data: null, error: { message: 'x' } }]).client, 's', live)).toEqual({ status: 'failed' })
    expect(await loadPreviewWords(scripted([{ data: [], error: null }, { data: null, error: { message: 'x' } }]).client, 's', live)).toEqual({ status: 'failed' })
    expect(await loadPreviewWords(scripted([{ data: [{ chapter: 2 }], error: null }, { data: null, error: { message: 'x' } }]).client, 's', live)).toEqual({ status: 'failed' })
    expect(await loadPreviewWords(scripted(['throw']).client, 's', live)).toEqual({ status: 'failed' })
    const ok = await loadPreviewWords(scripted([{ data: [], error: null }, { data: [row('apple'), row('pear')], error: null }]).client, 's', live)
    expect(ok).toEqual({ status: 'ok', chaptered: false, words: [expect.objectContaining({ word: 'apple' }), expect.objectContaining({ word: 'pear' })] })
  })

  it('(d) a cancelled read (set switched / closed) is discarded, never applied', async () => {
    let cancelled = false
    const s = scripted([{ data: [], error: null }, { data: [row('late')], error: null }])
    const p = loadPreviewWords(s.client, 's', () => cancelled)
    cancelled = true
    expect(await p).toEqual({ status: 'cancelled' })
  })

  it('(e) composition: the retry seq is bound to the open set, retry keeps error mounted, success clears it; no auto retry', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../VocabSetPreviewModal.tsx'), 'utf8')
    // R2 — 재시도 번호는 세트와 **지금 열린 세션**에 함께 묶인다(닫았다 다시 열면 새 진입)
    expect(src).toMatch(/const retrySeq = retry\.set === set && retry\.session === session\.n && session\.set === set \? retry\.seq : 0/)
    expect(src).toMatch(/if \(session\.set !== set\) setSession\(\{ set, n: session\.n \+ 1 \}\)/)
    expect(src).toMatch(/\}, \[set, retrySeq\]\)/)
    // 다시 불러오는 동안은 오류를 지우지 않고 스피너로 바꾸지 않는다
    expect(src).toMatch(/if \(isRetry\) \{\s*setRetrying\(true\)\s*\} else \{\s*setLoading\(true\)\s*setError\(null\)/)
    expect(src).toMatch(/setError\(null\)\s*setWords\(out\.words\)/)
    expect(src).toMatch(/onRetry=\{\(\) => setRetry\(\{ set, session: session\.n, seq: retrySeq \+ 1 \}\)\}/)
    expect(src).not.toMatch(/setInterval|setTimeout\([^)]*setRetry/)
  })
})

// ── R2 — 실제 모달 조립(chromium): 세션이 바뀌면 같은 세트 객체라도 새 진입으로 초기화한다 ─────────────
// 목록(VocabSetGrid)처럼 모달을 마운트한 채 set 만 바꾼다(닫기 = null, 카드는 같은 객체를 재사용).
// 반례(리뷰 그대로): A 읽기 실패 → 다시 불러오기 성공(retry.set=A · seq>0) → 닫기 → B 열어 B 단어 → 닫기
//   → 같은 A 객체 재진입(읽기 지연) — 지연되는 동안 B 단어가 A 제목 아래 보이면 안 된다(불러오는 중이어야 한다).
// 대역: 브라우저 Supabase 클라이언트(shared_words 질의마다 이름 붙은 대기 약속 — set_id 로 이름) · 게임 코스 런처. 외부 요청 0.
//   PREVIEW_SRC 로 기준 커밋 원본을 넣으면 같은 시나리오로 기준선을 잰다.
const WEB = path.resolve(__dirname, '../../../../..')
const TARGET = 'src/components/library/vocab/VocabSetPreviewModal.tsx'
const vitestRequire = createRequire(createRequire(path.resolve(WEB, 'package.json')).resolve('vitest/package.json'))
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
  '@/lib/supabase/client': `export function createClient() {
  return { from() {
    let id = null
    const p = new Proxy(function () {}, { get(_t, k) {
      if (k === 'then') { const d = window.__defer(id); return d.then.bind(d) }
      return (col, val) => { if (k === 'eq' && col === 'set_id') id = val; return p }
    } })
    return p
  } }
}`,
  '@/components/game/CourseLauncher': `export default function CourseLauncher() { return null }`,
  'next/navigation': `export function useRouter() { return { push() {}, replace() {}, back() {}, refresh() {}, prefetch() {} } }
export function usePathname() { return '/library/vocab' }
export function useSearchParams() { return new URLSearchParams('') }`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, children, prefetch, ...rest }, ref) { return createElement('a', { ...rest, ref, href: typeof href === 'string' ? href : '#' }, children) })`,
}
const mkSet = (id: string, title: string) => ({ id, title, description: null, category: 'theme', categoryNode: null, additionalCategoryIds: [], cefrLevel: 'A2', coverEmoji: null, sortOrder: 0, wordCount: 2, subscriberCount: 0, createdAt: '2026-01-01' })
const ENTRY = `import { createElement as h, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { VocabSetPreviewModal } from '@/components/library/vocab/VocabSetPreviewModal'
window.__pending = []
window.__defer = (name) => new Promise((res, rej) => { window.__pending.push({ name, res, rej }) })
// 목록과 같다 — 세트 객체는 한 번 만들고 재사용한다
window.__sets = { A: ${JSON.stringify(mkSet('set-a', 'Set A'))}, B: ${JSON.stringify(mkSet('set-b', 'Set B'))} }
function Host() {
  const [set, setSet] = useState(null)
  window.__open = (k) => flushSync(() => setSet(k ? window.__sets[k] : null))
  return h(VocabSetPreviewModal, { set, isSubscribed: false, isPending: false, onToggle() {}, onClose() { setSet(null) } })
}
createRoot(document.getElementById('root')).render(h(Host))
window.__ready = true`

async function buildHarness(): Promise<string> {
  const override = process.env.PREVIEW_SRC
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true, write: false, format: 'iife', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"', 'process.env.NEXT_PUBLIC_SUPABASE_URL': '""', 'process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY': '""' },
    nodePaths: [path.resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts', '.css': 'empty' },
    logLevel: 'silent',
    plugins: [{
      name: 'doubles',
      setup(b) {
        const names = Object.keys(DOUBLES).map((n) => n.replace(/[/.@]/g, (c) => '\\' + c)).join('|')
        b.onResolve({ filter: new RegExp(`^(${names})$`) }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path]!, loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => {
          const rel = 'src/' + a.path.slice(2)
          if (override && (rel === TARGET || rel + '.tsx' === TARGET)) return { path: path.resolve(override) }
          return b.resolve('./' + rel, { resolveDir: WEB, kind: a.kind })
        })
      },
    }],
  })
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"></head><body><div id="root"></div><script>${out.outputFiles[0]!.text.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

type W = Window & { __ready?: boolean; __open: (k: 'A' | 'B' | null) => void; __pending: Array<{ name: string; res: (v: unknown) => void; rej: (e: unknown) => void }> }

describe('(f) R2 — 실제 모달: 재시도한 A → 닫기 → B → 닫기 → 같은 A 객체 재진입(지연)은 새 진입이다', () => {
  let browser: Browser
  let page: Page
  const errors: string[] = []
  beforeAll(async () => {
    const html = await buildHarness()
    browser = await chromium.launch()
    page = await browser.newPage()
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.route('**/*', (r) => (r.request().url().startsWith('http://h.test/') ? r.fulfill({ contentType: 'text/html', body: html }) : r.abort()))
    await page.goto('http://h.test/')
    await page.waitForFunction(() => (window as unknown as W).__ready)
  }, 120_000)
  afterAll(async () => { await browser?.close() })

  const tick = () => page.evaluate(() => new Promise((r) => setTimeout(r, 30)))
  const open = async (k: 'A' | 'B' | null) => { await page.evaluate((x) => (window as unknown as W).__open(x), k); await tick() }
  /** 그 세트의 다음 대기 질의를 끝낸다 — ok 면 단어 행, fail 이면 오류 */
  const settle = async (id: string, how: 'chapter-none' | 'fail' | string[]) => {
    await page.evaluate(([n, h]) => {
      const w = window as unknown as W
      const i = w.__pending.findIndex((p) => p.name === n)
      if (i < 0) throw new Error('no pending ' + n)
      const p = w.__pending.splice(i, 1)[0]!
      if (h === 'fail') p.res({ data: null, error: { message: 'read failed' } })
      else if (h === 'chapter-none') p.res({ data: [], error: null })
      else p.res({ data: (h as string[]).map((word) => ({ word, meaning_ko: word + ' 뜻', part_of_speech: 'n', cefr_level: 'A2', korean_learner_note: null })), error: null })
    }, [id, how] as const)
    await tick()
  }
  const body = () => page.evaluate(() => document.body.innerText)

  it('지연되는 동안 B 단어가 A 제목 아래 보이지 않고 「불러오는 중」, A 응답 뒤 A 단어', async () => {
    // A: 실패 → 다시 불러오기 → 성공
    await open('A')
    await settle('set-a', 'fail')
    expect(await body()).toContain('단어를 불러오지 못했어요')
    await page.getByTestId('vocab-preview-retry').click()
    await tick()
    await settle('set-a', 'chapter-none')
    await settle('set-a', ['apple-a', 'anchor-a'])
    expect(await body()).toContain('apple-a')
    // 닫기 → B 열어 B 단어 → 닫기
    await open(null)
    await open('B')
    await settle('set-b', 'chapter-none')
    await settle('set-b', ['banana-b', 'beacon-b'])
    expect(await body()).toContain('banana-b')
    await open(null)
    // 같은 A 객체 재진입 — 읽기 지연(아직 응답 없음)
    await open('A')
    const during = await body()
    expect(during).toContain('Set A')
    expect(during).not.toContain('banana-b')
    expect(during).not.toContain('beacon-b')
    expect(during).toContain('단어를 불러오는 중')
    // A 응답 → A 단어
    await settle('set-a', 'chapter-none')
    await settle('set-a', ['apple-a', 'anchor-a'])
    const after = await body()
    expect(after).toContain('apple-a')
    expect(after).not.toContain('banana-b')
    expect(errors).toEqual([])
  }, 60_000)
})
