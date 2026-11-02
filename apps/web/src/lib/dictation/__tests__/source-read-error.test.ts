// apps/web/src/lib/dictation/__tests__/source-read-error.test.ts
// T-0410 — 받아쓰기 설정의 자료 읽기 실패를 「받아쓸 수 없는 자료」로 바꾸지 않는다.
//   texts · shared_word_sets · shared_words 조회가 error 를 돌려주면 resolveDictationSource 가 던진다
//   → 기존 DictationSetupClient catch → 'failed'(다시 시도) 화면. 행이 없을 때(error 없음)는 그대로 null(→ 'missing').
//   바뀌지 않는 것: 내 단어(vocabularies · 활용형) 조회 실패는 타깃 없이 진행, get_chapter_content RPC 는 기존 null.
import { describe, expect, it, vi } from 'vitest'

// 활용형 조회는 이 계약 밖 — 빈 결과로 둔다(실패해도 타깃 없이 진행하는 기존 동작)
vi.mock('@/lib/workspace/scoped-words', () => ({ loadInflectedForms: async () => new Map<string, string[]>() }))

import { resolveDictationSource } from '../source'

type Res = { data: unknown; error: { message: string } | null }
const ERR = { data: null, error: { message: 'fetch failed' } }

/** 표마다 응답을 정하는 Supabase 대역 — 어떤 체인이든 마지막 await 에서 그 표의 응답을 준다 */
function client(tables: Record<string, Res>, rpc: Res = { data: null, error: null }) {
  const calls: string[] = []
  const builder = (res: Res) => {
    const b: Record<string, unknown> = {}
    for (const m of ['select', 'eq', 'order', 'limit', 'in']) b[m] = () => b
    b.maybeSingle = async () => res
    b.then = (ok: (r: Res) => unknown, bad?: (e: unknown) => unknown) => Promise.resolve(res).then(ok, bad)
    return b
  }
  return {
    calls,
    c: {
      from: (t: string) => {
        calls.push(t)
        return builder(tables[t] ?? { data: [], error: null })
      },
      rpc: async () => rpc,
    } as never,
  }
}

const TEXT_ROW = {
  id: 't1', title: 'My text', content: 'The river shifted its course after the flood. Farmers began to keep careful records.',
  translation: null, cefr_level: 'B1', library_book_id: null, chapter_idx: null, chapter_title: null,
}
const SET_ROW = { id: 's1', title: 'Set', cefr_level: 'B1', curation_query: null }
const WORD_ROWS = [
  { word: 'river', lemma: 'river', meaning_ko: '강', source_sentence: 'The river shifted its course after the flood.', example_en: null, chapter: 1 },
]

describe('읽기 실패는 던진다(→ 기존 failed · 다시 시도)', () => {
  it('texts 조회 error → reject(「받아쓸 수 없어요」 null 이 아니다)', async () => {
    const { c } = client({ texts: ERR })
    await expect(resolveDictationSource(c, { text: 't1', userId: 'u1' })).rejects.toThrow()
  })
  it('shared_word_sets 조회 error → reject', async () => {
    const { c } = client({ shared_word_sets: ERR })
    await expect(resolveDictationSource(c, { set: 's1', userId: 'u1' })).rejects.toThrow()
  })
  it('shared_words 조회 error → reject(빈 목록으로 삼키지 않는다)', async () => {
    const { c } = client({ shared_word_sets: { data: SET_ROW, error: null }, shared_words: ERR })
    await expect(resolveDictationSource(c, { set: 's1', chapter: 1, userId: 'u1' })).rejects.toThrow()
  })
})

describe('확인된 부재 · 기존 저하는 그대로', () => {
  it('texts 행 없음(error 없음) → null(기존 missing)', async () => {
    const { c } = client({ texts: { data: null, error: null } })
    expect(await resolveDictationSource(c, { text: 't1', userId: 'u1' })).toBeNull()
  })
  it('세트 없음 · 단어 0개(error 없음) → null', async () => {
    expect(await resolveDictationSource(client({ shared_word_sets: { data: null, error: null } }).c, { set: 's1', userId: null })).toBeNull()
    expect(
      await resolveDictationSource(client({ shared_word_sets: { data: SET_ROW, error: null }, shared_words: { data: [], error: null } }).c, { set: 's1', userId: null }),
    ).toBeNull()
  })
  it('본문 RPC(get_chapter_content) error 는 기존대로 null — 권한 거부와 구분할 수 없다', async () => {
    const { c } = client({ texts: { data: { ...TEXT_ROW, content: null, library_book_id: 'b1' }, error: null } }, ERR)
    expect(await resolveDictationSource(c, { text: 't1', userId: 'u1' })).toBeNull()
  })
  it('내 단어(vocabularies) 조회 error 는 타깃 없이 진행 — 자료는 그대로 열린다', async () => {
    const { c } = client({ texts: { data: TEXT_ROW, error: null }, vocabularies: ERR })
    const src = await resolveDictationSource(c, { text: 't1', userId: 'u1' })
    expect(src?.sentences.length).toBeGreaterThan(0)
    expect(src?.sentences.every((s) => s.targetWords.length === 0)).toBe(true)
  })
  it('정상 글 · 세트는 지금처럼 자료를 만든다', async () => {
    const t = await resolveDictationSource(client({ texts: { data: TEXT_ROW, error: null } }).c, { text: 't1', userId: null })
    expect(t?.kind).toBe('text')
    const s = await resolveDictationSource(
      client({ shared_word_sets: { data: SET_ROW, error: null }, shared_words: { data: WORD_ROWS, error: null } }).c,
      { set: 's1', chapter: 1, userId: null },
    )
    expect(s?.sentences.map((x) => x.text)).toEqual(['The river shifted its course after the flood.'])
  })
})

// ── 실제 DictationSetupClient + 실제 resolveDictationSource 합성(T-0410 E01) ──────────────────
//   통제 경계: next/navigation · Supabase 브라우저 클라이언트(아래 client 대역) · 개요 조회 · 인증 경계 훅.
//   DOM 라이브러리가 없어 React 훅을 이 화면 하나에만 작은 런타임으로 돌린다(useState/useEffect/useMemo/useCallback).
//   그 밖(하위 컴포넌트 정적 렌더)은 실제 React 다. 실 Auth · DB 접속 없음.
const H = vi.hoisted(() => ({
  active: false,
  states: [] as unknown[],
  deps: [] as Array<unknown[] | undefined>,
  pendingEffects: [] as Array<() => void>,
  i: 0,
  params: new URLSearchParams(),
  client: null as unknown,
  replaced: [] as string[],
  router: { replace: () => {}, push: () => {} },
}))

vi.mock('react', async (orig) => {
  const R = (await orig()) as typeof import('react')
  const same = (a?: unknown[], b?: unknown[]) => !!a && !!b && a.length === b.length && a.every((v, k) => Object.is(v, b[k]))
  const useState = ((init: unknown) => {
    if (!H.active) return R.useState(init as never)
    const k = H.i++
    if (!(k in H.states)) H.states[k] = typeof init === 'function' ? (init as () => unknown)() : init
    const set = (v: unknown) => {
      H.states[k] = typeof v === 'function' ? (v as (p: unknown) => unknown)(H.states[k]) : v
    }
    return [H.states[k], set]
  }) as typeof R.useState
  const useEffect = ((fn: () => void | (() => void), deps?: unknown[]) => {
    if (!H.active) return R.useEffect(fn, deps)
    const k = H.i++
    if (!same(H.deps[k], deps)) {
      H.deps[k] = deps
      H.pendingEffects.push(() => void fn())
    }
  }) as typeof R.useEffect
  const useMemo = ((fn: () => unknown, deps: unknown[]) => (H.active ? (H.i++, fn()) : R.useMemo(fn, deps))) as typeof R.useMemo
  const useCallback = ((fn: unknown, deps: unknown[]) => (H.active ? (H.i++, fn) : R.useCallback(fn as never, deps))) as typeof R.useCallback
  const patched = { ...R, useState, useEffect, useMemo, useCallback }
  return { ...patched, default: patched }
})
vi.mock('next/navigation', () => ({
  useRouter: () => H.router, // 실제 Next 처럼 안정된 참조(효과 deps)
  useSearchParams: () => H.params,
}))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => H.client }))
vi.mock('@/lib/dictation/persist', () => ({ fetchDictationOverview: async () => ({ span: 0 }) }))
vi.mock('@/components/library/story/use-story-auth-guard', () => ({ useStoryAuthGuard: () => ({ status: 'same' }) }))

import { createElement, isValidElement, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { writeFileSync } from 'node:fs'
import { DictationSetupClient } from '@/components/dictation/DictationSetupClient'

const tick = () => new Promise((r) => setTimeout(r, 0))

/** 화면 함수를 훅 런타임 아래에서 다시 그리며 효과를 돌리고, 결과 트리를 돌려준다 */
async function settle(rounds = 8): Promise<ReactElement> {
  let tree: ReactElement = createElement('div')
  for (let r = 0; r < rounds; r++) {
    H.active = true
    H.i = 0
    tree = (DictationSetupClient as () => ReactElement)()
    H.active = false
    const fx = H.pendingEffects.splice(0)
    fx.forEach((f) => f())
    for (let t = 0; t < 5; t++) await tick()
  }
  return tree
}

function mount(params: string, tables: Record<string, Res>) {
  H.states = []
  H.deps = []
  H.pendingEffects = []
  H.replaced = []
  H.params = new URLSearchParams(params)
  const { c, calls } = client(tables)
  const base = c as unknown as Record<string, unknown>
  H.client = { ...base, auth: { getUser: async () => ({ data: { user: { id: 'u1' } } }) } }
  return { calls, tables }
}

function findRetry(node: ReactNode): ReactElement<{ onClick: () => void }> | null {
  if (!isValidElement(node)) return Array.isArray(node) ? node.map(findRetry).find(Boolean) ?? null : null
  const p = node.props as { children?: ReactNode; onClick?: () => void; type?: string }
  if (node.type === 'button' && JSON.stringify(renderToStaticMarkup(node)).includes('다시 시도')) return node as ReactElement<{ onClick: () => void }>
  const kids = p.children
  return Array.isArray(kids) ? kids.map(findRetry).find(Boolean) ?? null : findRetry(kids)
}

const FAILED_COPY = '지금은 이 자료를 불러오지 못했어요'
const MISSING_COPY = '이 자료로는 받아쓸 수 없어요'

describe('실제 설정 화면 + 실제 resolver — 읽기 실패는 다시 시도, 행 없음은 missing', () => {
  const cases: Array<[string, string, Record<string, Res>]> = [
    ['texts', 'text=t1', { texts: ERR }],
    ['shared_word_sets', 'set=s1', { shared_word_sets: ERR }],
    ['shared_words', 'set=s1&chapter=1', { shared_word_sets: { data: SET_ROW, error: null }, shared_words: ERR }],
  ]
  for (const [table, params, tables] of cases) {
    it(`${table} 읽기 실패 → 실패 alert + [다시 시도], missing 문구 없음, 자동 재조회 없음`, async () => {
      const { calls } = mount(params, tables)
      const html = renderToStaticMarkup(await settle())
      expect(html).toContain('role="alert"')
      expect(html).toContain(FAILED_COPY)
      expect(html).toContain('다시 시도')
      expect(html).not.toContain(MISSING_COPY)
      // 스크린샷 증거용 — 환경변수가 있을 때만 실제 마크업을 파일로 남긴다(기본 실행은 아무것도 쓰지 않는다)
      if (process.env.T0410_DUMP_DIR) writeFileSync(`${process.env.T0410_DUMP_DIR}/failed-${table}.html`, html)
      const n = calls.length
      expect(n).toBeGreaterThan(0)
      await settle(6) // 시간을 더 줘도 스스로 다시 묻지 않는다
      expect(calls.length).toBe(n)
    })
  }

  it('명시적 [다시 시도] 한 번 → 같은 좌표로 다시 읽어 ready', async () => {
    const { calls, tables } = mount('text=t1', { texts: ERR })
    const failedTree = await settle()
    expect(renderToStaticMarkup(failedTree)).toContain(FAILED_COPY)
    const before = calls.filter((t) => t === 'texts').length
    tables.texts = { data: TEXT_ROW, error: null } // 연결 회복
    const btn = findRetry(failedTree)
    expect(btn).not.toBeNull()
    btn!.props.onClick()
    const html = renderToStaticMarkup(await settle())
    expect(calls.filter((t) => t === 'texts').length).toBe(before + 1)
    expect(html).not.toContain(FAILED_COPY)
    expect(html).not.toContain(MISSING_COPY)
    expect(html).toContain('My text')
  })

  it('texts 행 없음(error 없음) → 기존 missing, 다시 시도 없음', async () => {
    mount('text=t1', { texts: { data: null, error: null } })
    const html = renderToStaticMarkup(await settle())
    expect(html).toContain(MISSING_COPY)
    expect(html).not.toContain(FAILED_COPY)
    expect(html).not.toContain('다시 시도')
  })
})
