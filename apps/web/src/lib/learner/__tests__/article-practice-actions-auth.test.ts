// apps/web/src/lib/learner/__tests__/article-practice-actions-auth.test.ts
// @vitest-environment node
// T-0497 — /practice/article/[articleId] 의 계정 확인: getUser 가 세션 없음이 아닌 오류를 돌려주면(user 가 함께 와도)
//   「로그인한 뒤 글을 열어 주세요」(signed_out)가 아니라 lookup_failed 이고, 다른 조회(from · rpc)를 하지 않는다.
// 실제 loadArticlePractice 와 실제 page.tsx 를 부른다. 대역: @/lib/supabase/server(getUser 통제 · from/rpc 기록) · server-only ·
//   연습 화면 클라이언트 조각(ArticlePracticeBridge — 실패 화면에서는 그려지지 않는다). 실제 Auth · DB 0.
// AP_CSS · AP_SHOTS 를 주면 실제 page 가 그린 lookup_failed 화면을 실제 앱 CSS 로 chromium 에 띄워 PC 1280 · 1440 을 잰다.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { renderToString } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const ART = '267ef969-2a3a-4dc9-b6b7-a85246df543f'
const GATE_BODY = vi.hoisted(() => 'Lincoln spent summers at a quiet cottage.')

const st = vi.hoisted(() => ({
  auth: null as unknown,
  reject: false,
  calls: [] as string[],
  /** 관문 통과 장면 — 본인 글 · 같은 본문 · 후보 응답을 준다 */
  gate: false,
  items: { data: null as unknown, error: null as unknown },
  /** getUser 가 차례로 돌려줄 값 — 'reject' 는 거절. 비면 auth/reject 를 쓴다 */
  seq: [] as unknown[],
  submits: 0,
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => {
        st.calls.push('getUser')
        if (st.seq.length) {
          const next = st.seq.shift()
          if (next === 'reject') throw new Error('network down')
          return next
        }
        if (st.reject) throw new Error('network down')
        return st.auth
      },
    },
    from: (t: string) => {
      st.calls.push(`from:${t}`)
      const q: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'order', 'limit', 'in']) q[m] = () => q
      q.maybeSingle = async () => ({
        data: t === 'user_profiles' ? { status: 'active' }
          : st.gate && t === 'texts' ? { id: 'text-1' }
            : st.gate && t === 'library_articles' ? { content: GATE_BODY }
              : null,
        error: null,
      })
      // 마커 조회는 order → limit(행 배열) — maybeSingle 과 같은 답을 배열로(article-text-duplicates.test.ts)
      q.limit = async () => ({ data: st.gate && t === 'texts' ? [{ id: 'text-1' }] : [], error: null })
      return q
    },
    rpc: async (fn: string) => {
      st.calls.push(`rpc:${fn}`)
      if (fn === 'get_chapter_content') return { data: GATE_BODY, error: null }
      if (fn === 'article_practice_items') return st.items
      if (fn === 'submit_article_practice') st.submits++
      return { data: null, error: null }
    },
  }),
}))
vi.mock('@/components/practice/ArticlePracticeBridge', () => ({ ArticlePracticeBridge: () => null }))

import { loadArticlePractice, submitArticlePractice } from '../article-practice-actions'
import ArticlePracticePage from '@/app/(main)/practice/article/[articleId]/page'

const U1 = { id: 'u1' }
const withAuth = (user: typeof U1 | null, error: { name: string; message: string } | null) => {
  st.auth = { data: { user }, error }
}

beforeEach(() => {
  st.calls = []
  st.reject = false
  st.gate = false
  st.items = { data: null, error: null }
  st.seq = []
  st.submits = 0
  withAuth(U1, null)
})

describe('글 발췌문 연습 loader — 계정 확인 오류는 비로그인이 아니다 (T-0497)', () => {
  it('(a) user 없음 + AuthRetryableFetchError → lookup_failed · getUser 뒤 다른 조회 0', async () => {
    withAuth(null, { name: 'AuthRetryableFetchError', message: 'fetch failed' })
    const r = await loadArticlePractice(ART)
    expect(r).toEqual({ ok: false, reason: 'lookup_failed' })
    expect(st.calls).toEqual(['getUser'])
  })
  it('(b) user 와 AuthApiError 가 함께 → lookup_failed · getUser 뒤 다른 조회 0', async () => {
    withAuth(U1, { name: 'AuthApiError', message: 'invalid claim' })
    const r = await loadArticlePractice(ART)
    expect(r).toEqual({ ok: false, reason: 'lookup_failed' })
    expect(st.calls).toEqual(['getUser'])
  })
  it('(c) 대조: getUser 거절 → lookup_failed(기존 catch)', async () => {
    st.reject = true
    const r = await loadArticlePractice(ART)
    expect(r).toEqual({ ok: false, reason: 'lookup_failed' })
    expect(st.calls).toEqual(['getUser'])
  })
  it('대조: AuthSessionMissingError → signed_out 그대로', async () => {
    withAuth(null, { name: 'AuthSessionMissingError', message: 'Auth session missing!' })
    expect(await loadArticlePractice(ART)).toEqual({ ok: false, reason: 'signed_out' })
  })
  it('대조: 오류 없는 비로그인 → signed_out 그대로', async () => {
    withAuth(null, null)
    expect(await loadArticlePractice(ART)).toEqual({ ok: false, reason: 'signed_out' })
  })
  it('대조: user · 오류 없음 → 관문이 user_profiles 를 읽으며 진행', async () => {
    const r = await loadArticlePractice(ART)
    expect(st.calls.slice(0, 2)).toEqual(['getUser', 'from:user_profiles'])
    expect(r.ok).toBe(false) // 대역에 본인 글이 없어 not_opened — 계정 단계는 통과
    if (!r.ok) expect(r.reason).toBe('not_opened')
  })
  it('실제 page: user+AuthApiError → 확인 불가 문구(role=status) · 로그인 문구 없음', async () => {
    withAuth(U1, { name: 'AuthApiError', message: 'x' })
    const html = renderToString(await ArticlePracticePage({ params: { articleId: ART } }))
    expect(html).toContain('글 정보를 확인하지 못했어요')
    expect(html).toContain('data-reason="lookup_failed"')
    expect(html).not.toContain('로그인한 뒤 글을 열어 주세요')
  })
})

// 관문을 통과한 뒤의 계정 재확인 세 곳 — 뒤의 getUser 가 거절 · 세션 없음 외 오류여도 기존 의미를 지키고 터지지 않는다
const OK = { data: { user: U1 }, error: null }
const NON_SESSION = { data: { user: U1 }, error: { name: 'AuthApiError', message: 'x' } }
const ROW = { id: 'b69f287f-7d20-4770-8b88-8dfe0050ad0f', type: 'title', paragraph_idx: 0, payload: { passage: 'P', stem_ko: 'S', choices: ['a', 'b', 'c', 'd', 'e'] } }

describe('관문 뒤 계정 재확인 — 던짐을 기존 의미로 흡수 (T-0497)', () => {
  for (const [name, later] of [['거절', 'reject'], ['AuthApiError', NON_SESSION]] as const) {
    it(`복귀 링크(:121) · 후보 조회 실패 뒤 재확인 ${name} → query_failed · 복귀 정보 없음 · 터지지 않음`, async () => {
      st.gate = true
      st.items = { data: null, error: { code: 'XX000', message: 'boom' } }
      st.seq = [OK, later]
      const r = await loadArticlePractice(ART)
      expect(r).toEqual({ ok: false, reason: 'query_failed' })
    })
    it(`소유자 확인(:126) · 후보 성공 뒤 재확인 ${name} → lookup_failed · 문항 · 본문 없음`, async () => {
      st.gate = true
      st.items = { data: [ROW], error: null }
      st.seq = [OK, later]
      const r = await loadArticlePractice(ART)
      expect(r).toEqual({ ok: false, reason: 'lookup_failed' })
    })
    it(`제출(:183) · 재확인 ${name} → 실패 결과(기존 문구) · 채점 RPC 0 · 터지지 않음`, async () => {
      st.seq = [later]
      const r = await submitArticlePractice({ articleId: ART, textId: 'text-1', ownerId: 'u1' }, ROW.id, { choice: 2 })
      expect(r).toEqual({ ok: false, error: '로그인 상태가 바뀌었어요. 글을 다시 열어 주세요.' })
      expect(st.submits).toBe(0)
    })
  }
  it('대조: 관문 통과 · 후보 성공 · 같은 계정 → ok', async () => {
    st.gate = true
    st.items = { data: [ROW], error: null }
    const r = await loadArticlePractice(ART)
    expect(r.ok).toBe(true)
  })
  it('대조: 후보 조회 실패 · 같은 계정 → query_failed + 복귀 text-1', async () => {
    st.gate = true
    st.items = { data: null, error: { code: 'XX000', message: 'boom' } }
    expect(await loadArticlePractice(ART)).toEqual({ ok: false, reason: 'query_failed', returnTextId: 'text-1' })
  })
})

const CSS = process.env.AP_CSS
const SHOTS = process.env.AP_SHOTS

describe.skipIf(!CSS)('PC 1280 · 1440 — lookup_failed 화면 (실제 page · 실제 앱 CSS)', () => {
  for (const width of [1280, 1440]) {
    it(`${width}: 안내 role=status · 글 목록 링크 44px · 초점 링 · 가로 넘침 0`, async () => {
      withAuth(U1, { name: 'AuthApiError', message: 'x' })
      const body = renderToString(await ArticlePracticePage({ params: { articleId: ART } }))
      const req = createRequire(path.resolve(process.cwd(), 'package.json'))
      const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
      const browser = await chromium.launch()
      const page = await browser.newPage({ viewport: { width, height: 900 } })
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(String(e)))
      await page.setContent(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${fs.readFileSync(CSS!, 'utf8')}</style></head><body>${body}</body></html>`)
      await page.keyboard.press('Tab')
      const m = await page.evaluate(() => {
        const a = document.activeElement as HTMLElement
        const cs = getComputedStyle(a)
        return {
          focused: a.textContent?.trim() ?? '',
          h: a.getBoundingClientRect().height,
          ring: a.matches(':focus-visible') && (cs.boxShadow !== 'none' || cs.outlineStyle !== 'none'),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          status: document.querySelector('[data-testid="article-practice-reason"]')?.getAttribute('role') ?? null,
          reason: document.querySelector('[data-testid="article-practice-reason"]')?.textContent?.trim() ?? '',
        }
      })
      if (SHOTS) {
        fs.mkdirSync(SHOTS, { recursive: true })
        await page.screenshot({ path: path.join(SHOTS, `pc${width}-lookup-failed-focus.png`) })
        const file = path.join(SHOTS, 'pc-measurements.json')
        const prev = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as unknown[]) : []
        fs.writeFileSync(file, JSON.stringify([...prev, { width, ...m, page_errors: errors.length }], null, 2))
      }
      await browser.close()
      expect(m.focused).toContain('글 목록으로')
      expect(m.h).toBeGreaterThanOrEqual(44)
      expect(m.ring).toBe(true)
      expect(m.overflow).toBeLessThanOrEqual(0)
      expect(m.status).toBe('status')
      expect(m.reason).toContain('글 정보를 확인하지 못했어요')
      expect(errors).toEqual([])
    }, 60_000)
  }
})
