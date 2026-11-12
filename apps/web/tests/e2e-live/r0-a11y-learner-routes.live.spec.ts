// apps/web/tests/e2e-live/r0-a11y-learner-routes.live.spec.ts
//
// R0 학습자 경로 axe-core 점검(VG-L3-D2-02 · R0-SECURITY 의 접근성 부분).
//   · 읽기 전용 탐색만 한다 — guardWrites 로 GET/HEAD 가 아닌 요청을 전부 막는다(로그인 토큰 요청만 예외).
//   · 익명 경로는 새 컨텍스트, 로그인 경로는 학습자 A(qa-withenv --dotenv 로 자격 주입 · 값은 출력하지 않는다).
//   · R0_A11Y_RUN=1 일 때만 돈다. 결과 JSON 은 R0_A11Y_OUT(기본 test-results/r0-a11y.json)에 남긴다.
//
//   node D:/workspace/Vocaflow-AI-Control/bin/qa-withenv.mjs --dotenv D:/workspace/Vocaflow-AI-Control/.env.lcp-story-dev-e2e.local -- \
//     env R0_A11Y_RUN=1 pnpm exec playwright test -c playwright.live.config.ts r0-a11y-learner-routes
import fs from 'node:fs'
import path from 'node:path'

import AxeBuilder from '@axe-core/playwright'
import { test, expect, type BrowserContext, type Page } from '@playwright/test'

import { VIEWPORT, guardWrites, openLearnerContext } from './b01-live-support'

const RUN = process.env.R0_A11Y_RUN === '1'
const OUT = process.env.R0_A11Y_OUT ?? path.resolve(__dirname, '../../test-results/r0-a11y.json')
const BOOK_ID = process.env.R0_A11Y_BOOK_ID ?? '42f3bce4-5cae-4cda-ae40-f1da16d8ad99'

const ANON_ROUTES = ['/', '/fit', '/library', `/library/books/${BOOK_ID}`, '/csat']
const LEARNER_ROUTES = ['/csat', '/csat/diagnosis?tab=map', '/dictate', '/wordvault']

/** 읽기 전용 — GET/HEAD/OPTIONS 와 Supabase 로그인 토큰 요청 외에는 하나도 보내지 않는다. */
export const isNonReadRequest = (method: string, url: string): boolean => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) return false
  return !new URL(url).pathname.startsWith('/auth/v1/token')
}

interface RouteResult {
  route: string
  as: 'anon' | 'learnerA'
  finalUrl: string
  violations: { id: string; impact: string | null; nodes: number; targets: string[] }[]
}

async function scan(page: Page, route: string, as: RouteResult['as']): Promise<RouteResult> {
  await page.goto(route, { waitUntil: 'domcontentloaded' })
  await page.waitForLoadState('networkidle', { timeout: 20_000 }).catch(() => undefined)
  const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  return {
    route,
    as,
    finalUrl: new URL(page.url()).pathname,
    violations: res.violations.map((v) => ({
      id: v.id,
      impact: v.impact ?? null,
      nodes: v.nodes.length,
      targets: v.nodes.slice(0, 5).map((n) => n.target.join(' ')),
    })),
  }
}

test.describe('R0 학습자 경로 axe 점검', () => {
  test.skip(!RUN, 'R0_A11Y_RUN=1 일 때만(읽기 전용 live 점검)')

  test('serious/critical 위반 0', async ({ browser }) => {
    const results: RouteResult[] = []
    const blocked: string[] = []
    const guardRule = { name: 'non-read', match: isNonReadRequest, cap: 0 }

    const anon: BrowserContext = await browser.newContext({ viewport: VIEWPORT })
    const anonGuard = await guardWrites(anon, [guardRule])
    const ap = await anon.newPage()
    for (const r of ANON_ROUTES) results.push(await scan(ap, r, 'anon'))
    await anon.close()
    blocked.push(`anon:${anonGuard.blocked['non-read']}`)

    let learnerBlocked = 0
    const ctx = await openLearnerContext(browser, 'A', '/wordvault', async (c) => {
      const g = await guardWrites(c, [guardRule])
      c.on('close', () => { learnerBlocked += g.blocked['non-read'] })
    })
    const lp = await ctx.newPage()
    for (const r of LEARNER_ROUTES) results.push(await scan(lp, r, 'learnerA'))
    await ctx.close()
    blocked.push(`learnerA:${learnerBlocked}`)

    fs.mkdirSync(path.dirname(OUT), { recursive: true })
    fs.writeFileSync(OUT, JSON.stringify({ blockedNonRead: blocked, results }, null, 2))

    const severe = results.flatMap((r) =>
      r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${r.route} ${v.id} (${v.nodes})`),
    )
    expect(severe, severe.join('\n')).toEqual([])
  })
})
