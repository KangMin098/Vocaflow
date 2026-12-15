// apps/web/src/components/pairflip/__tests__/result-pc-two-column.test.tsx
// PairFlip 결과 화면 PC 2단 — lg 이상에서 왼쪽 요약(sticky) · 오른쪽 상세가 나란히 놓인다.
//   (a) 정적 렌더: summary · detail 슬롯과 lg 2단 클래스.
//   (b) APP_CSS(컴파일된 앱 CSS)가 있으면 1280 · 1440 에서 실제 두 기둥의 위치 · 가로 넘침을 잰다(DB 쓰기 없음).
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

describe('PairFlip 결과 PC 2단', () => {
  it('(a) summary · detail 슬롯과 lg 2단 클래스', () => {
    const out = html()
    expect(out).toContain('data-slot="summary"')
    expect(out).toContain('data-slot="detail"')
    expect(out).toContain('lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]')
    expect(out).toContain('lg:sticky')
  })
})

const CSS = process.env.APP_CSS ? fs.readFileSync(path.resolve(process.env.APP_CSS), 'utf8') : ''

describe.skipIf(!CSS)('(b) PC 1280 · 1440 실측(실제 앱 CSS)', () => {
  it('두 기둥이 나란히 · 요약이 왼쪽 · 가로 넘침 없음', async () => {
    const doc = `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><style>${CSS}</style></head><body><div style="height:64px"></div>${html()}</body></html>`
    const browser = await chromium.launch()
    try {
      for (const width of [1280, 1440]) {
        const page = await browser.newPage({ viewport: { width, height: 900 } })
        await page.setContent(doc)
        const m = await page.evaluate(() => {
          const r = (s: string) => document.querySelector(s)!.getBoundingClientRect()
          const a = r('[data-slot="summary"]'); const b = r('[data-slot="detail"]')
          return { aL: a.left, aR: a.right, bL: b.left, aT: a.top, bT: b.top, doc: document.documentElement.scrollWidth, vw: innerWidth, pos: getComputedStyle(document.querySelector('[data-slot="summary"]')!).position }
        })
        await page.close()
        expect(m.aR).toBeLessThanOrEqual(m.bL)
        expect(Math.abs(m.aT - m.bT)).toBeLessThan(2)
        expect(m.pos).toBe('sticky')
        expect(m.doc).toBeLessThanOrEqual(m.vw)
      }
    } finally {
      await browser.close()
    }
  }, 120_000)
})
