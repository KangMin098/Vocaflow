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

import { REPO_ROOT, VIEWPORT, guardWrites, openLearnerContext, redact } from './b01-live-support'

const RUN = process.env.R0_A11Y_RUN === '1'
const OUT = process.env.R0_A11Y_OUT ?? path.resolve(__dirname, '../../test-results/r0-a11y.json')
const BOOK_ID = process.env.R0_A11Y_BOOK_ID ?? '42f3bce4-5cae-4cda-ae40-f1da16d8ad99'

const ANON_ROUTES = ['/', '/fit', '/library', `/library/books/${BOOK_ID}`, '/csat']
const LEARNER_ROUTES = ['/csat', '/csat/diagnosis?tab=map', '/csat/diagnosis?tab=records', '/dictate', '/wordvault', '/text']
/** URL 로 여는 모달 — 제출 전까지 쓰기가 없다. */
const LEARNER_MODAL_ROUTES = ['/csat/diagnosis?tab=records&modal=new']
/** 리더의 낱말 토큰 — 클릭하면 뜻 패널/조회 창이 열린다(저장 요청은 guardWrites 가 막는다). */
const WORD_TOKEN = '[data-word], [data-word-index], main span.cursor-pointer[title]'
const UUID_TEXT_HREF = /^\/text\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(\?|$)/

/** 리더 낱말 하나를 눌러 패널을 연 상태를 잰다. 토큰이 없으면 null(SKIP — 통과로 세지 않는다). */
async function scanWordPanel(page: Page, route: string, as: RouteResult['as']): Promise<RouteResult | null> {
  const token = page.locator(WORD_TOKEN).first()
  if (!(await token.isVisible({ timeout: 20_000 }).catch(() => false))) return null
  await token.click()
  await page.waitForTimeout(1_500)
  await settle(page)
  return scan(page, `${route} [낱말 패널]`, as, 'interaction')
}

/** 읽기 전용 — GET/HEAD/OPTIONS 와 Supabase 로그인 토큰 요청 외에는 하나도 보내지 않는다. */
export const isNonReadRequest = (method: string, url: string): boolean => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) return false
  return !new URL(url).pathname.startsWith('/auth/v1/token')
}

interface RouteResult {
  route: string
  as: 'anon' | 'learnerA'
  state: 'entry' | 'interaction'
  finalUrl: string
  violations: { id: string; impact: string | null; nodes: number; targets: string[]; html: string[] }[]
}

async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle', { timeout: 20_000 }).catch(() => undefined)
}

async function scan(page: Page, route: string, as: RouteResult['as'], state: RouteResult['state'] = 'entry'): Promise<RouteResult> {
  if (state === 'entry') {
    await page.goto(route, { waitUntil: 'domcontentloaded' })
    await settle(page)
  }
  const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  return {
    route,
    as,
    state,
    finalUrl: new URL(page.url()).pathname,
    violations: res.violations.map((v) => ({
      id: v.id,
      impact: v.impact ?? null,
      nodes: v.nodes.length,
      targets: v.nodes.slice(0, 5).map((n) => n.target.join(' ')),
      html: v.nodes.slice(0, 3).map((n) => `${n.html.slice(0, 240)} — ${(n.failureSummary ?? '').slice(0, 200)}`),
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
    const skipped: string[] = []
    // 상호작용 뒤 상태: 공개 도서 본문의 낱말 조회 창
    await scan(ap, `/library/books/${BOOK_ID}`, 'anon')
    const anonPanel = await scanWordPanel(ap, `/library/books/${BOOK_ID}`, 'anon')
    if (anonPanel) results.push(anonPanel)
    else skipped.push('anon /library/books 낱말 패널(토큰 없음)')
    await anon.close()
    blocked.push(`anon:${anonGuard.blocked['non-read']}`)

    let learnerBlocked = 0
    const ctx = await openLearnerContext(browser, 'A', '/wordvault', async (c) => {
      const g = await guardWrites(c, [guardRule])
      c.on('close', () => { learnerBlocked += g.blocked['non-read'] })
    })
    const lp = await ctx.newPage()
    for (const r of LEARNER_ROUTES) results.push(await scan(lp, r, 'learnerA'))
    for (const r of LEARNER_MODAL_ROUTES) results.push({ ...(await scan(lp, r, 'learnerA')), state: 'interaction' })

    // /text 리더: 학습자 A 의 서재(/text)에서 이미 등록된 텍스트 하나를 고른다(읽기 전용).
    let readerHref = process.env.R0_A11Y_TEXT_ID ? `/text/${process.env.R0_A11Y_TEXT_ID}` : undefined
    for (const view of ['scripts', 'books']) {
      if (readerHref) break
      await lp.goto(`/text?view=${view}`, { waitUntil: 'domcontentloaded' })
      await settle(lp)
      // 목록은 SWR 로 늦게 찬다
      await lp.locator('a[href^="/text/"]').first().waitFor({ timeout: 15_000 }).catch(() => undefined)
      const hrefs = await lp.locator('a[href^="/text/"]').evaluateAll((els) => els.map((e) => e.getAttribute('href') ?? ''))
      readerHref = hrefs.find((h) => UUID_TEXT_HREF.test(h))
    }
    if (readerHref) {
      results.push(await scan(lp, readerHref, 'learnerA'))
      const panel = await scanWordPanel(lp, readerHref, 'learnerA')
      if (panel) results.push(panel)
      else skipped.push('learnerA /text 리더 낱말 패널(토큰 없음)')
    } else skipped.push('learnerA /text 리더(등록 텍스트 없음)')
    await ctx.close()
    blocked.push(`learnerA:${learnerBlocked}`)

    fs.mkdirSync(path.dirname(OUT), { recursive: true })
    fs.writeFileSync(OUT, JSON.stringify({ blockedNonRead: blocked, skipped, results }, null, 2))

    const severe = results.flatMap((r) =>
      r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${r.route} ${v.id} (${v.nodes})`),
    )
    expect(severe, severe.join('\n')).toEqual([])

    // 통과했을 때만 실행 폴더 증거를 남긴다(실패는 위 expect 와 R0_A11Y_OUT 이 보여 준다).
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+$/, '')
    const runDir = path.join(REPO_ROOT, '.vfc-runs', `r0-a11y-learner-routes-${stamp}`)
    fs.mkdirSync(runDir, { recursive: true })
    const evidence = {
      kind: 'r0-a11y-learner-routes',
      verdict: 'PASS',
      finishedAt: new Date().toISOString(),
      criterion: 'axe serious/critical 위반 0',
      routes: results.length,
      byRoute: results.map((r) => ({ route: r.route, violations: r.violations.length })),
      skipped,
      blockedNonRead: blocked,
      rawOut: path.relative(REPO_ROOT, OUT),
    }
    fs.writeFileSync(path.join(runDir, 'evidence.json'), redact(JSON.stringify(evidence, null, 2)))
  })
})
