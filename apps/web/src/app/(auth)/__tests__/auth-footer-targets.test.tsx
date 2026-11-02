// apps/web/src/app/(auth)/__tests__/auth-footer-targets.test.tsx
// T-0494 — 인증 4화면 공용 레이아웃: 바닥글 「이용약관」 · 「개인정보 처리방침」 링크가 44px 이상 · 보이는 초점 링.
//   (a) 실제 AuthLayout 렌더: 두 링크에 min-h-[44px] · focus-visible 링 클래스, 주소 · 문구 그대로
//   (b) APP_CSS(필수) + SHOTS: PC 1280 · 1440 실측 — Tab 도달 · 높이 ≥ 44 · 초점 링 · 가로 넘침 0 · 페이지 오류 0(기준선 높이도 기록)
//   (c) 회귀: 머리말 로고 · 테마 단추는 그대로 44px 이상, 바닥글 문구 그대로
import fs from 'node:fs'
import path from 'node:path'

import { renderToStaticMarkup } from 'react-dom/server'
import { chromium } from '@playwright/test'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ usePathname: () => '/signup' }))
vi.mock('next/link', async () => {
  const { createElement } = await import('react')
  return { default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => { delete (rest as { prefetch?: unknown }).prefetch; return createElement('a', { ...rest, href }, children) } }
})
vi.mock('next/image', async () => {
  const { createElement } = await import('react')
  return { default: ({ src, alt, className }: { src: string; alt: string; className?: string }) => createElement('img', { src, alt, className }) }
})
vi.mock('@/components/layout/auth-reference.css', () => ({}))

import AuthLayout from '../layout'

const html = () => renderToStaticMarkup(<AuthLayout><form><label htmlFor="e">이메일</label><input id="e" /></form></AuthLayout>)
const footerLink = (s: string, href: string) => s.match(new RegExp(`<a[^>]*href="${href}"[^>]*>[^<]*</a>`))?.[0] ?? null

describe('(a) 바닥글 법적 링크 — 44px · 초점 링', () => {
  it.each([['/terms', '이용약관'], ['/privacy', '개인정보 처리방침']])('%s', (href, text) => {
    const tag = footerLink(html(), href)
    expect(tag).not.toBeNull()
    expect(tag).toContain('min-h-[44px]')
    expect(tag).toContain('focus-visible:ring-2')
    expect(tag).toContain(`>${text}</a>`)
  })
})

describe('(c) 회귀', () => {
  it('로고 · 테마 단추 44px 클래스 그대로 · 바닥글 문구 그대로', () => {
    const out = html()
    const logo = out.match(/<a[^>]*href="\/"[^>]*>/)?.[0] ?? ''
    const theme = out.match(/<button[^>]*aria-label="테마 전환"[^>]*>/)?.[0] ?? ''
    expect(logo).toContain('min-h-[44px]')
    expect(theme).toContain('min-h-[44px]')
    expect(theme).toContain('min-w-[44px]')
    expect(out).toContain('© 2026 Vocaflow')
  })
})

/** box-shadow 중 투명하지 않은 색 · 퍼짐(4번째 길이) > 0 인 층이 하나라도 있으면 보이는 링(tailwind ring 은 box-shadow 로 그린다) */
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
  it('Tab 도달 · ≥ 44 · 초점 링 · 가로 넘침 0 · 페이지 오류 0', async () => {
    const doc = `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><style>${CSS}</style></head><body>${html()}</body></html>`
    const browser = await chromium.launch()
    const measures: Record<number, unknown> = {}
    try {
      for (const width of [1280, 1440]) {
        const page = await browser.newPage({ viewport: { width, height: 900 } })
        const errors: string[] = []
        page.on('pageerror', (e) => errors.push(String(e)))
        await page.setContent(doc)
        const links: Record<string, unknown> = {}
        for (const href of ['/terms', '/privacy']) {
          await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
          let reached = false
          for (let i = 0; i < 20 && !reached; i++) {
            await page.keyboard.press('Tab')
            reached = await page.evaluate((h) => document.activeElement?.getAttribute('href') === h, href)
          }
          await page.waitForTimeout(250)
          links[href] = { reached, ...(await page.locator(`footer a[href="${href}"]`).evaluate((el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { w: r.width, h: r.height, focused: el === document.activeElement, shadow: cs.boxShadow, outline: `${cs.outlineStyle} ${cs.outlineWidth}` } })) }
        }
        const header = await page.evaluate(() => ['header a[href="/"]', 'header button'].map((s) => { const r = document.querySelector(s)!.getBoundingClientRect(); return { s, w: r.width, h: r.height } }))
        const ov = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: innerWidth }))
        if (SHOTS) {
          fs.mkdirSync(SHOTS, { recursive: true })
          await page.locator('footer a[href="/privacy"]').focus()
          await page.screenshot({ path: path.join(SHOTS, `pc-${width}-${LABEL}-auth-footer.png`), fullPage: true })
        }
        measures[width] = { links, header, ov, errors }
        await page.close()
      }
    } finally {
      await browser.close()
      if (SHOTS) fs.writeFileSync(path.join(SHOTS, `measure-${LABEL}.json`), JSON.stringify(measures, null, 2))
    }
    for (const m of Object.values(measures) as Array<{ links: Record<string, { reached: boolean; h: number; focused: boolean; shadow: string }>; header: Array<{ h: number; w: number }>; ov: { doc: number; vw: number }; errors: string[] }>) {
      for (const l of Object.values(m.links)) {
        expect(l.reached).toBe(true)
        expect(l.h).toBeGreaterThanOrEqual(44)
        expect(l.focused).toBe(true)
        expect(ringVisible(l.shadow)).toBe(true)
      }
      for (const hd of m.header) expect(hd.h).toBeGreaterThanOrEqual(44)
      expect(m.ov.doc).toBeLessThanOrEqual(m.ov.vw)
      expect(m.errors).toEqual([])
    }
  }, 120_000)
})
