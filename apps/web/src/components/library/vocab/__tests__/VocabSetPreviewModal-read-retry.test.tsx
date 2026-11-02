// apps/web/src/components/library/vocab/__tests__/VocabSetPreviewModal-read-retry.test.tsx
// @vitest-environment node
// T-0490 — 세트 미리보기 단어 읽기 실패에 명시적 「다시 불러오기」. 다시 불러오는 동안 안내 · 단추 유지(초점), 자동 재시도 없음.
// 실제 모달 조립 · 초점은 file:// 브라우저 하네스(output/claude-team/vocab-preview-read-retry/harness)가 잰다.
import fs from 'node:fs'
import path from 'node:path'
import type { ReactElement } from 'react'
import { renderToString } from 'react-dom/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase/client', () => ({ createClient: vi.fn() }))
vi.mock('@/components/game/CourseLauncher', () => ({ default: () => null }))

import { PreviewReadError, loadPreviewWords } from '../VocabSetPreviewModal'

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
    expect(src).toMatch(/const retrySeq = retry\.set === set \? retry\.seq : 0/)
    expect(src).toMatch(/\}, \[set, retrySeq\]\)/)
    // 다시 불러오는 동안은 오류를 지우지 않고 스피너로 바꾸지 않는다
    expect(src).toMatch(/if \(isRetry\) \{\s*setRetrying\(true\)\s*\} else \{\s*setLoading\(true\)\s*setError\(null\)/)
    expect(src).toMatch(/setError\(null\)\s*setWords\(out\.words\)/)
    expect(src).toMatch(/onRetry=\{\(\) => setRetry\(\{ set, seq: retrySeq \+ 1 \}\)\}/)
    expect(src).not.toMatch(/setInterval|setTimeout\([^)]*setRetry/)
  })
})
