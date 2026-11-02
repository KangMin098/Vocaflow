// apps/web/src/components/pairflip/__tests__/result-home-link-target.test.tsx
// T-0439 — PairFlip 결과 화면의 원점 복귀 링크(「PairFlip 홈으로」)는 다른 결과 화면 조작과 같이 44px 이상이다.
//   (a) 실제 PairFlipResultScreen 렌더 결과: 그 링크에 min-h-[44px] · 초점 링 클래스, 주소 · 문구 그대로.
//   (b) APP_CSS(컴파일된 앱 CSS) + SHOTS(폴더)가 있으면 PC 1280 · 1440 에서 실제 높이 · Tab 초점 링 · 가로 넘침을 재고 찍는다.
import fs from 'node:fs'
import path from 'node:path'

import { renderToStaticMarkup } from 'react-dom/server'
import { chromium } from '@playwright/test'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('next/link', async () => {
  const { createElement } = await import('react')
  return { default: ({ href, children, ...rest }: { href: string; prefetch?: boolean; children: React.ReactNode }) => { delete (rest as { prefetch?: boolean }).prefetch; return createElement('a', { ...rest, href }, children) } }
})
vi.mock('@/lib/pairflip/learning-records', () => ({ saveLearningRecords: vi.fn(async () => {}) }))

import { PairFlipResultScreen } from '../PairFlipResultScreen'
import type { PairFlipResultData } from '../types'

const RESULT: PairFlipResultData = {
  level: 'normal',
  mode: 'word_meaning',
  totalPairs: 6,
  matchedPairs: 5,
  totalAttempts: 9,
  maxCombo: 3,
  hintsUsed: 1,
  score: 840,
  durationMs: 95_000,
  phase: 'won',
  pairResults: ['harbor', 'lantern', 'tide', 'anchor', 'beacon'].map((w, i) => ({ pairId: `p${i}`, word: w, meaning: `뜻 ${i}`, attempts: 1 + (i % 2), matchedAt: 1_700_000_000_000 + i * 1000, fsrsRating: 3 as const })),
}

const html = () => renderToStaticMarkup(<PairFlipResultScreen result={RESULT} />)
const homeTag = (s: string) => s.match(/<a[^>]*href="\/pairflip"[^>]*>PairFlip 홈으로<\/a>/)?.[0] ?? null

describe('결과 화면 원점 복귀 링크 — 44px', () => {
  it('(a) 「PairFlip 홈으로」 링크: min-h-[44px] · 초점 링 · /pairflip 그대로', () => {
    const tag = homeTag(html())
    expect(tag).not.toBeNull()
    expect(tag).toContain('min-h-[44px]')
    expect(tag).toContain('focus-visible:ring-2')
  })
  it('(c) 다른 결과 내용은 그대로(통계 · 다음 행동)', () => {
    const out = html()
    expect(out).toContain('5/6')
    expect(out).toContain('×3')
    expect(out).toContain('1:35')
  })
})

const CSS = process.env.APP_CSS ? fs.readFileSync(path.resolve(process.env.APP_CSS), 'utf8') : ''
const SHOTS = process.env.SHOTS ? path.resolve(process.env.SHOTS) : null
const LABEL = process.env.SHOT_LABEL ?? 'fixed'

describe.skipIf(!CSS || !SHOTS)('(b) PC 1280 · 1440 실측(실제 앱 CSS)', () => {
  it('높이 · Tab 초점 링 · 가로 넘침 · 페이지 오류', async () => {
    const doc = `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><style>${CSS}</style></head><body><a href="#" id="before">앞 링크</a>${html()}</body></html>`
    const browser = await chromium.launch()
    const measures: Record<string, unknown> = {}
    try {
      for (const width of [1280, 1440]) {
        const page = await browser.newPage({ viewport: { width, height: 900 } })
        const errors: string[] = []
        page.on('pageerror', (e) => errors.push(String(e)))
        await page.setContent(doc)
        const link = page.locator('a[href="/pairflip"]', { hasText: 'PairFlip 홈으로' })
        await link.focus()
        // 키보드 초점으로 도달 — 앞 링크에서 Tab 을 눌러 그 링크에 닿을 때까지
        await page.focus('#before')
        let reached = false
        for (let i = 0; i < 60 && !reached; i++) {
          await page.keyboard.press('Tab')
          reached = await link.evaluate((el) => el === document.activeElement)
        }
        const m = await link.evaluate((el) => {
          const r = el.getBoundingClientRect(); const cs = getComputedStyle(el)
          return { w: r.width, h: r.height, boxShadow: cs.boxShadow, minHeight: cs.minHeight }
        })
        const ov = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: innerWidth }))
        await link.scrollIntoViewIfNeeded()
        fs.mkdirSync(SHOTS!, { recursive: true })
        await page.screenshot({ path: path.join(SHOTS!, `pc-${width}-${LABEL}-home-link.png`) })
        measures[width] = { ...m, reachedByTab: reached, ov, errors }
        await page.close()
        if (LABEL === 'fixed') {
          expect(reached).toBe(true)
          expect(m.h).toBeGreaterThanOrEqual(44)
          expect(m.boxShadow).not.toBe('none')
          expect(ov.doc).toBeLessThanOrEqual(ov.vw)
          expect(errors).toEqual([])
        }
      }
    } finally {
      await browser.close()
      if (SHOTS) fs.writeFileSync(path.join(SHOTS, `measure-${LABEL}.json`), JSON.stringify(measures, null, 2))
    }
  }, 120_000)
})
