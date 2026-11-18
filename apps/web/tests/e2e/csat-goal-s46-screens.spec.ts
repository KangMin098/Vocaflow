// apps/web/tests/e2e/csat-goal-s46-screens.spec.ts
//
// **평가 고리 두 바퀴 뒤 화면(S46 §1-2).** S45 의 합성 학습자 셋(csat-goal-eval-loop.spec.ts 의 로그인 상태 파일)으로 /csat/goal 을 열어
// 목표 · 계획 · 2주 점검 · 「이번 주에 할 것」 · 다음 교재 없음 안내를 화면 사진으로 남기고, 「다음에 무엇을 하면 되는지」 가 한 화면에 있는지 센다.
// 보기만 한다 — 다만 S46_ACT=1 이면 g2 에서 「모으는 중 칸 한 번에 이어 가기」 를 실제로 눌러 본다(S45 계정의 점검 고르기 쓰기 · S46 §0).
// 실행: S46_STATE=<S45 state.json> S46_SHOTS=<폴더> S46_OUT=<jsonl> CSAT_GOAL_E2E=v5 PLAYWRIGHT_BASE_URL=http://localhost:3106 — 없으면 건너뛴다(통과 아님).
import fs from 'node:fs'

import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const BASE = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000'
const STATE = process.env.S46_STATE
const SHOTS = process.env.S46_SHOTS
const OUT = process.env.S46_OUT
const log = (o: unknown) => { if (OUT) fs.appendFileSync(OUT, JSON.stringify(o) + '\n') }

test.setTimeout(600_000)

for (const who of ['g1', 'g2', 'kice3']) {
  test(`두 바퀴 뒤 화면 — ${who}`, async ({ browser }) => {
    test.skip(!STATE || !fs.existsSync(STATE) || process.env.CSAT_GOAL_E2E !== 'v5', 'S45 상태 파일 · CSAT_GOAL_E2E=v5 서버에서만(건너뜀은 통과가 아니다)')
    const st = JSON.parse(fs.readFileSync(STATE!, 'utf8')) as Record<string, { storage: unknown }>
    const ctx = await browser.newContext({ storageState: st[who].storage as never, viewport: { width: 1440, height: 900 }, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
    await ctx.route('**/api/analytics/event', (route) => route.fulfill({ json: { ok: true } }))
    const page = await ctx.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 200)}`))
    page.on('response', (r) => { if (r.status() >= 500) errors.push(`${r.status()} ${new URL(r.url()).pathname}`) })
    await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
    await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })
    const text = async (id: string) => { const l = page.getByTestId(id); return (await l.count()) ? ((await l.first().textContent()) ?? '').replace(/\s+/g, ' ').trim() : null }
    // 「다음에 할 것」 이 화면에 있는가 — 이번 주에 할 것 · 계획 고치기 물음 · 점검 고를 것 · 추천 회차 · 응답지 넣기
    const next = {
      weekTaskLines: await page.locator('[data-testid="week-tasks"] li').count(),
      planChangeAsk: await page.getByTestId('plan-rebuild').count(),
      checkpoints: await page.getByTestId('checkpoint').count(),
      checkpointChoices: await page.locator('[data-testid="checkpoint"] button').count(),
      recommend: await page.getByTestId('recommend').count(),
      openSheet: await page.getByTestId('open-sheet').count(),
      allDone: await page.locator('[data-testid^="bank-all-done-"]').count(),
      newEdition: await page.locator('[data-testid^="bank-new-edition-"]').count(),
      scoreMet: await text('score-met-cells-left'),
      nextBox: await text('checkpoint-next'),
    }
    console.log(`[s46] ${who} ${JSON.stringify(next)}`)
    log({ who, next })
    if (SHOTS) {
      await page.screenshot({ path: `${SHOTS}/${who}-full.png`, fullPage: true })
      for (const id of ['current', 'gap', 'plan', 'checkpoints', 'week-tasks']) {
        const l = page.getByTestId(id)
        if (await l.count()) await l.first().screenshot({ path: `${SHOTS}/${who}-${id}.png` })
      }
    }
    // g2 — 모으는 중 칸을 한 번에 이어 가 본다
    if (who === 'g2' && process.env.S46_ACT === '1' && (await page.getByTestId('keep-all-collecting').count())) {
      const before = next.checkpoints
      await page.getByTestId('keep-all-collecting').click()
      await page.getByTestId('goal-notice').filter({ hasText: '모으는 중인 칸을 같은 방법으로 이어 가요' }).waitFor({ timeout: 300_000 })
      const after = await page.getByTestId('checkpoint').count()
      const weekLines = await page.locator('[data-testid="week-tasks"] li').count()
      console.log(`[s46] g2 한 번에 이어 가기: 점검 ${before} → ${after} · 이번 주에 할 것 줄 ${weekLines}`)
      log({ who, keepAll: { before, after, weekLines, nextBox: await text('checkpoint-next') } })
      expect(after).toBeLessThan(before)
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/${who}-after-keep-all.png`, fullPage: true })
    }
    const axe = await new AxeBuilder({ page }).include('[data-testid="goal-reach"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    expect(axe.violations.map((v) => `${v.id}(${v.impact}) ×${v.nodes.length}`)).toEqual([])
    // 다음에 할 것이 적어도 하나는 화면에 있어야 한다(막다른 화면 없음)
    expect(next.weekTaskLines + next.planChangeAsk + next.checkpointChoices + next.openSheet).toBeGreaterThan(0)
    expect(errors).toEqual([])
    await ctx.close()
  })
}
