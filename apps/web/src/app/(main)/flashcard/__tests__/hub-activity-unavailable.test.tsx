// apps/web/src/app/(main)/flashcard/__tests__/hub-activity-unavailable.test.tsx
// Flashcard 허브(서버 page → FlashcardHubClient 실제 합성) — 학습 활동(daily_activity)을 읽지 못했을 때
//   연속 학습 「0 days」를 사실처럼 보이지 않는다(T-0432). 실제 0 연속은 그대로 「0 days」.
//   Supabase 서버 클라이언트 · 큐 · 성장 통계는 대역(double)이다 — 실제 Auth · DB 요청 0. 자동 재시도 없음.
//   선택적 PC 측정: FLASHCARD_HUB_CSS(실제 앱 CSS 컴파일 파일)가 있으면 chromium 1280 · 1440 에서 「—」 상태를 잰다.
//   없으면 그 묶음은 실행하지 않는다(NOT_RUN — 통과로 세지 않는다).
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const st = vi.hoisted(() => ({
  mode: 'user' as 'user' | 'guest',
  growth: null as null | { streak: number; activityUnavailable: boolean },
}))

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: () => {} }), usePathname: () => '/flashcard', useSearchParams: () => new URLSearchParams() }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: async () =>
        st.mode === 'guest' ? { data: { user: null }, error: null } : { data: { user: { id: 'u1' } }, error: null },
    },
  }),
}))
vi.mock('@/lib/learner/session-queue-query', () => ({
  fetchSessionQueue: async () => ({ words: [], vocabTotal: 0, capped: false }),
}))
vi.mock('@/lib/learner/growth-stats', () => ({
  fetchGrowthStats: async () => st.growth,
}))

import FlashcardHubPage from '../page'

async function render() {
  return renderToStaticMarkup(await FlashcardHubPage())
}

/** 히어로 지표 중 Streak 칸의 텍스트(라벨 제외 값+단위) */
function streakCell(html: string): string {
  // node 환경 — 마크업 문자열에서 Streak 라벨 다음 값 칸만 잘라 태그를 벗긴다
  const at = html.indexOf('>Streak</span>')
  if (at < 0) throw new Error('Streak 지표가 없다')
  const rest = html.slice(at + '>Streak</span>'.length)
  const end = rest.indexOf('</li>')
  return rest.slice(0, end).replace(/<[^>]*>/g, '').trim()
}

beforeEach(() => {
  st.mode = 'user'
  st.growth = null
})

describe('Flashcard 허브 — 활동을 읽지 못한 연속 학습은 0일이 아니다', () => {
  it('(a) activityUnavailable · streak 0 → 「—」, 「0days」 아님', async () => {
    st.growth = { streak: 0, activityUnavailable: true }
    const cell = streakCell(await render())
    expect(cell).toBe('—')
    expect(cell).not.toMatch(/0\s*days/)
  })

  it('(b) 활동을 읽었고 실제 연속 0 → 「0 days」 그대로', async () => {
    st.growth = { streak: 0, activityUnavailable: false }
    expect(streakCell(await render())).toBe('0days')
  })

  it('(c) 활동을 읽었고 연속 3 → 「3 days」', async () => {
    st.growth = { streak: 3, activityUnavailable: false }
    expect(streakCell(await render())).toBe('3days')
  })

  it('(d) 비로그인(성장 통계 null) → 「—」', async () => {
    st.mode = 'guest'
    st.growth = null
    expect(streakCell(await render())).toBe('—')
  })
})

const CSS = process.env.FLASHCARD_HUB_CSS
const SHOTS = process.env.FLASHCARD_HUB_SHOTS
const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, '../../../../..')
const req = createRequire(path.join(web, 'package.json'))

describe.runIf(!!CSS)('Flashcard 허브 「—」 연속 학습 — 실제 앱 CSS · PC', () => {
  for (const width of [1280, 1440]) {
    it(`${width}px — Streak 「—」 · 가로 넘침 없음 · 시작 단추 키보드 포커스 · 44px`, async () => {
      st.growth = { streak: 0, activityUnavailable: true }
      const html = await render()
      const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
      const browser = await chromium.launch()
      try {
        const page = await browser.newPage({ viewport: { width, height: 900 } })
        await page.route('**/*', (r) => r.abort())
        await page.setContent(`<!doctype html><html lang="ko"><head><meta charset="utf-8"></head><body><main id="main-content">${html}</main></body></html>`)
        await page.addStyleTag({ path: CSS as string })
        const streak = page.locator('li', { has: page.locator('span', { hasText: /^Streak$/ }) })
        expect(await streak.count()).toBe(1)
        expect((await streak.locator(':scope > span').nth(1).innerText()).trim()).toBe('—')
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
        // 키보드: 「—」 칸은 상호작용 요소가 아니다 — Tab 이 닿는 모든 요소에 보이는 포커스 표시가 있고,
        //   문장 속 인라인 링크(WCAG 2.5.8 인라인 예외)를 뺀 나머지는 44px 이상. 이 변경은 상호작용 요소를 더하지 않는다.
        const stops: Array<{ h: number; tag: string; text: string; inline: boolean; ring: boolean }> = []
        for (let i = 0; i < 8; i++) {
          await page.keyboard.press('Tab')
          const s = await page.evaluate(() => {
            const el = document.activeElement as HTMLElement | null
            if (!el || el === document.body) return null
            const r = el.getBoundingClientRect()
            const cs = getComputedStyle(el)
            return {
              h: r.height,
              tag: el.tagName,
              text: (el.textContent ?? '').trim().slice(0, 20),
              inline: cs.display === 'inline' && el.parentElement?.tagName === 'P',
              ring: cs.boxShadow !== 'none' || (cs.outlineStyle !== 'none' && cs.outlineWidth !== '0px'),
            }
          })
          if (!s || stops.some((x) => x.tag === s.tag && x.text === s.text)) break
          stops.push(s)
        }
        expect(stops.length, 'Tab 이 상호작용 요소에 닿지 않았다').toBeGreaterThan(0)
        for (const s of stops) {
          expect(s.ring, `${s.tag}「${s.text}」 포커스 표시 없음`).toBe(true)
          if (!s.inline) expect(s.h, `${s.tag}「${s.text}」 44px 미만`).toBeGreaterThanOrEqual(44)
        }
        console.log(`[pc ${width}] tab stops`, JSON.stringify(stops))
        if (SHOTS) {
          fs.mkdirSync(SHOTS, { recursive: true })
          await page.screenshot({ path: path.join(SHOTS, `flashcard-hub-streak-unavailable-${width}.png`), fullPage: true })
        }
      } finally {
        await browser.close()
      }
    }, 60_000)
  }
})
