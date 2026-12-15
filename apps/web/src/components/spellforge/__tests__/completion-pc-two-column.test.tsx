// apps/web/src/components/spellforge/__tests__/completion-pc-two-column.test.tsx
// SpellForge 완료 PC 2단 — lg 이상 왼쪽 요약(sticky) · 오른쪽 틀린 낱말·다음 행동.
//   (a) 정적 렌더: summary · detail 슬롯과 lg 2단 클래스
//   (b) APP_CSS 가 있으면 1280 · 1440 에서 두 기둥 위치 · 넘침을 잰다(DB 모의). SHOTS 를 주면 찍는다.
import fs from 'node:fs'
import path from 'node:path'

import { chromium } from '@playwright/test'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/scores/record-score', () => ({ useRecordGameScore: () => {} }))
vi.mock('@/lib/scores/previous-score', async (orig) => ({
  ...(await orig<typeof import('@/lib/scores/previous-score')>()),
  usePreviousAccuracy: () => 50,
}))
vi.mock('@/components/recommend/NextActionCard', () => ({ NextActionCard: () => null }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: () => {}, refresh: () => {} }), usePathname: () => '/spellforge/play' }))

import { SpellForgeCompletion } from '../SpellForgeCompletion'

const W = (id: string, text: string, meaning: string) => ({ id, text, meaning })
const html = () =>
  renderToStaticMarkup(
    <SpellForgeCompletion
      totalWords={10}
      correctCount={8}
      startedAt={new Date(0)}
      backHref="/spellforge"
      missedWords={[
        { word: W('1', 'resilient', '회복력 있는'), kind: 'skipped' },
        { word: W('2', 'meticulous', '꼼꼼한'), kind: 'retried' },
      ]}
    />,
  )

describe('SpellForge 완료 PC 2단', () => {
  it('(a) summary · detail 슬롯과 lg 2단 클래스', () => {
    const out = html()
    expect(out).toContain('data-slot="summary"')
    expect(out).toContain('data-slot="detail"')
    expect(out).toContain('lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]')
  })
})

const CSS = process.env.APP_CSS ? fs.readFileSync(path.resolve(process.env.APP_CSS), 'utf8') : ''
const SHOTS = process.env.SHOTS ? path.resolve(process.env.SHOTS) : null

describe.skipIf(!CSS)('(b) PC 1280 · 1440 실측', () => {
  it('두 기둥 나란히 · 요약 왼쪽 · 넘침 없음', async () => {
    const doc = `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><style>${CSS}</style></head><body style="background:var(--bg2)"><div style="height:64px"></div><main class="flex min-h-screen flex-col">${html()}</main></body></html>`
    const browser = await chromium.launch()
    try {
      for (const width of [1280, 1440]) {
        const page = await browser.newPage({ viewport: { width, height: 900 } })
        await page.setContent(doc)
        const m = await page.evaluate(() => {
          const r = (s: string) => document.querySelector(s)!.getBoundingClientRect()
          const a = r('[data-slot="summary"]'); const b = r('[data-slot="detail"]')
          return { aR: Math.round(a.right), bL: Math.round(b.left), doc: document.documentElement.scrollWidth, vw: innerWidth }
        })
        if (SHOTS) {
          fs.mkdirSync(SHOTS, { recursive: true })
          await page.screenshot({ path: path.join(SHOTS, `spellforge-done-${width}.png`) })
        }
        await page.close()
        expect(m.aR).toBeLessThanOrEqual(m.bL)
        expect(m.doc).toBeLessThanOrEqual(m.vw)
      }
    } finally {
      await browser.close()
    }
  }, 120_000)
})
