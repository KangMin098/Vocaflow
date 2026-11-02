// apps/web/src/components/marketing/__tests__/legal-page-targets.test.tsx
// T-0498 — 약관 · 개인정보 처리방침 공용 LegalPage: 목차 링크 · 문의 메일 링크가 44px 이상 · 보이는 초점 링.
//   (a) 실제 LegalPage 렌더: 목차 링크 전부 · mailto 링크에 min-h-[44px] · focus-visible 링 클래스
//   (b) APP_CSS(필수) + SHOTS: PC 1280 · 1440 실측 — Tab 도달 · 높이 ≥ 44 · 초점 링 · 가로 넘침 0 · 페이지 오류 0 ·
//       목차 클릭이 그 절로 이동(해시) · 기준선 높이 기록
//   (c) 회귀: 목차 문구 · 앵커 · 절 제목 그대로, aria-current 는 활성 항목에만(SSR 초기에는 없음)
import fs from 'node:fs'
import path from 'node:path'

import { renderToStaticMarkup } from 'react-dom/server'
import { chromium } from '@playwright/test'
import { describe, expect, it } from 'vitest'

import { LegalPage, type LegalSection } from '../LegalPage'

const SECTIONS: LegalSection[] = [
  { id: 'purpose', title: '목적', paragraphs: ['이 약관은 서비스 이용 조건을 정합니다.'] },
  { id: 'privacy', title: '개인정보 처리', paragraphs: ['개인정보는 학습 기록 제공에만 씁니다.'], bullets: ['수집 항목: 이메일', '보관 기간: 탈퇴 시까지'] },
  { id: 'withdraw', title: '탈퇴와 기록 삭제', paragraphs: ['탈퇴하면 학습 기록을 지웁니다. '.repeat(30)] },
]
const html = () => renderToStaticMarkup(<LegalPage title="이용약관" intro="안내" effectiveDate="2026-05-01" version="1.0" sections={SECTIONS} />)
const tocTags = (s: string) => [...s.matchAll(/<a[^>]*href="#[^"]+"[^>]*>/g)].map((m) => m[0])
const mailTag = (s: string) => s.match(/<a[^>]*href="mailto:legal@vocaflow\.app"[^>]*>/)?.[0] ?? ''

describe('(a) 목차 · 문의 링크 — 44px · 초점 링', () => {
  it('목차 링크 3개 모두', () => {
    const tags = tocTags(html())
    expect(tags).toHaveLength(3)
    for (const t of tags) {
      expect(t).toContain('min-h-[44px]')
      expect(t).toContain('focus-visible:ring-2')
    }
  })
  it('mailto 링크', () => {
    const t = mailTag(html())
    expect(t).toContain('min-h-[44px]')
    expect(t).toContain('focus-visible:ring-2')
  })
})

describe('(c) 회귀', () => {
  it('목차 문구 · 앵커 · 절 제목 그대로, SSR 초기 aria-current 없음', () => {
    const out = html()
    expect(tocTags(out).map((t) => t.match(/href="([^"]+)"/)![1])).toEqual(['#purpose', '#privacy', '#withdraw'])
    for (const s of SECTIONS) {
      expect(out).toContain(`id="${s.id}"`)
      expect(out).toContain(s.title)
    }
    expect(out).not.toContain('aria-current')
    expect(out).toContain('legal@vocaflow.app')
  })
})

/** box-shadow 중 투명하지 않은 색 · 퍼짐 > 0 인 층이 있으면 보이는 링(tailwind ring) */
const ringVisible = (shadow: string) =>
  shadow !== 'none' &&
  shadow.split(/,(?![^(]*\))/).some((part) => {
    const color = (part.match(/rgba?\([^)]*\)/) || [''])[0]
    const transparent = /rgba\([^)]*,\s*0\)/.test(color)
    const lengths = (part.replace(/rgba?\([^)]*\)/, '').match(/-?[\d.]+px/g) || []).map(parseFloat)
    return !transparent && (lengths[3] ?? 0) > 0
  })

const CSS = process.env.APP_CSS ? fs.readFileSync(path.resolve(process.env.APP_CSS), 'utf8') : ''
const SHOTS = process.env.SHOTS ? path.resolve(process.env.SHOTS) : null
const LABEL = process.env.SHOT_LABEL ?? 'fixed'

describe.skipIf(!CSS)('(b) PC 1280 · 1440 — 실제 앱 CSS', () => {
  it('Tab 도달 · ≥ 44 · 초점 링 · 넘침 0 · 오류 0 · 목차 이동', async () => {
    const doc = `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><style>${CSS}</style></head><body><a href="#top" id="before">앞 링크</a>${html()}</body></html>`
    const browser = await chromium.launch()
    const measures: Record<number, { links: Array<{ href: string; reached: boolean; w: number; h: number; focused: boolean; shadow: string }>; hashAfterClick: string; ov: { doc: number; vw: number }; errors: string[] }> = {}
    try {
      for (const width of [1280, 1440]) {
        const page = await browser.newPage({ viewport: { width, height: 900 } })
        const errors: string[] = []
        page.on('pageerror', (e) => errors.push(String(e)))
        await page.setContent(doc)
        const links = []
        for (const href of ['#purpose', '#privacy', '#withdraw', 'mailto:legal@vocaflow.app']) {
          await page.focus('#before')
          let reached = false
          for (let i = 0; i < 12 && !reached; i++) {
            await page.keyboard.press('Tab')
            reached = await page.evaluate((h) => document.activeElement?.getAttribute('href') === h, href)
          }
          await page.waitForTimeout(250)
          const m = await page.locator(`a[href="${href}"]`).first().evaluate((el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { w: r.width, h: r.height, focused: el === document.activeElement, shadow: cs.boxShadow } })
          links.push({ href, reached, ...m })
        }
        if (SHOTS) {
          fs.mkdirSync(SHOTS, { recursive: true })
          await page.locator('a[href="#privacy"]').focus()
          await page.waitForTimeout(250)
          await page.screenshot({ path: path.join(SHOTS, `pc-${width}-${LABEL}-legal-toc.png`) })
        }
        await page.locator('a[href="#withdraw"]').click()
        const hashAfterClick = await page.evaluate(() => location.hash)
        const ov = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: innerWidth }))
        measures[width] = { links, hashAfterClick, ov, errors }
        await page.close()
      }
    } finally {
      await browser.close()
      if (SHOTS) fs.writeFileSync(path.join(SHOTS, `measure-${LABEL}.json`), JSON.stringify(measures, null, 2))
    }
    for (const m of Object.values(measures)) {
      for (const l of m.links) {
        expect(l.reached).toBe(true)
        expect(l.h).toBeGreaterThanOrEqual(44)
        expect(l.focused).toBe(true)
        expect(ringVisible(l.shadow)).toBe(true)
      }
      expect(m.hashAfterClick).toBe('#withdraw')
      expect(m.ov.doc).toBeLessThanOrEqual(m.ov.vw)
      expect(m.errors).toEqual([])
    }
  }, 120_000)
})
