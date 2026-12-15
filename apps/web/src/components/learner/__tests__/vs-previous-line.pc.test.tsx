// apps/web/src/components/learner/__tests__/vs-previous-line.pc.test.tsx
// 「지난번 대비」 PC 실측 — APP_CSS(컴파일된 앱 CSS)가 있을 때만. 1280 · 1440 에서 카드 폭(lg 이상 기둥 채움) · 막대 차오름 · 넘침을 잰다.
// SHOTS 를 주면 화면을 찍는다. DB 읽기는 모의(직전 60%).
import fs from 'node:fs'
import path from 'node:path'

import { chromium } from '@playwright/test'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/scores/previous-score', async (orig) => ({
  ...(await orig<typeof import('@/lib/scores/previous-score')>()),
  usePreviousAccuracy: () => 60,
}))

import { VsPreviousLine } from '../VsPreviousLine'

const CSS = process.env.APP_CSS ? fs.readFileSync(path.resolve(process.env.APP_CSS), 'utf8') : ''
const SHOTS = process.env.SHOTS ? path.resolve(process.env.SHOTS) : null

describe.skipIf(!CSS)('VsPreviousLine PC 실측', () => {
  it('카드 폭(lg 이상 기둥 채움) · 막대 최종 폭 · 가로 넘침', async () => {
    const markup = renderToStaticMarkup(
      <div className="mx-auto w-full max-w-[600px] p-8 text-center">
        <VsPreviousLine module="flashcard" accuracy={85} className="-mt-4 mb-8" />
      </div>,
    )
    // 정적 렌더는 0% 에서 시작한다 — 브라우저에서 마운트 뒤 값을 흉내 내 최종 폭으로 바꾼다
    const finalMarkup = markup.replace('width:0%', 'width:60%').replace('width:0%', 'width:85%')
    const browser = await chromium.launch()
    try {
      for (const width of [1280, 1440]) {
        const page = await browser.newPage({ viewport: { width, height: 700 } })
        await page.setContent(`<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><style>${CSS}</style></head><body style="background:var(--bg2)">${finalMarkup}</body></html>`)
        const m = await page.evaluate(() => {
          const fig = document.querySelector('figure')!.getBoundingClientRect()
          const bars = [...document.querySelectorAll('[data-bar] > div')].map((b) => Math.round(b.getBoundingClientRect().width))
          const tracks = [...document.querySelectorAll('[data-bar]')].map((b) => Math.round(b.getBoundingClientRect().width))
          return { figW: Math.round(fig.width), bars, tracks, doc: document.documentElement.scrollWidth, vw: innerWidth }
        })
        if (SHOTS) {
          fs.mkdirSync(SHOTS, { recursive: true })
          await page.screenshot({ path: path.join(SHOTS, `vs-previous-${width}.png`), clip: { x: (width - 600) / 2, y: 0, width: 600, height: 220 } })
        }
        await page.close()
        expect(m.figW).toBe(536) // lg 이상은 요약 기둥 폭을 채운다(600 - p-8 양쪽)
        expect(Math.abs(m.bars[0] - m.tracks[0] * 0.6)).toBeLessThan(2)
        expect(Math.abs(m.bars[1] - m.tracks[1] * 0.85)).toBeLessThan(2)
        expect(m.doc).toBeLessThanOrEqual(m.vw)
      }
    } finally {
      await browser.close()
    }
  }, 120_000)
})
