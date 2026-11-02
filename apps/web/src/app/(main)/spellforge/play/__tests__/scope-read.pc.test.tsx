// apps/web/src/app/(main)/spellforge/play/__tests__/scope-read.pc.test.tsx
// @vitest-environment node
// T-0401 — PC 1280/1440 화면 확인. 실제 page(서버 컴포넌트)가 그린 HTML 을 실제 앱 CSS(globals.css + Tailwind, SF_CSS)와 함께 chromium 에 띄워
// 키보드 Tab 순서 · 보이는 초점 · 44px · 가로 넘침을 잰다. 조회 · 계정은 scope-read.test 와 같은 대역(실제 Auth · DB 없음).
// SF_CSS 가 없으면 이 파일은 건너뛴다(skip 은 통과가 아니다 — 보고에 NOT_RUN 으로 적는다).
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

const st = vi.hoisted(() => ({ auth: null as unknown, scoped: null as null | { words: unknown[]; title: string } }))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser: () => Promise.resolve(st.auth) } }) }))
vi.mock('@/lib/spellforge/scoped-words', () => ({ fetchScopedSpellForgeWords: async () => st.scoped }))
vi.mock('@/lib/spellforge/hub-words', () => ({ fetchDueSpellForgeWords: async () => [] }))

import SpellForgePlayPage from '../page'

const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, '../../../../../..')
const req = createRequire(path.join(web, 'package.json'))
const CSS = process.env.SF_CSS
const SHOTS = process.env.SF_SHOTS

describe.skipIf(!CSS)('SpellForge play 조회 불가 화면 — PC 1280 · 1440 (실제 CSS)', () => {
  const cases = [
    { name: 'scope-unavailable', sp: { set: 'S1', from: '/text/T9' }, auth: { data: { user: { id: 'u1' } }, error: null }, links: ['다시 열기', '읽던 곳으로 돌아가기'] },
    { name: 'identity-unavailable', sp: {}, auth: { data: { user: null }, error: { name: 'AuthRetryableFetchError', message: 'x' } }, links: ['다시 열기'] },
  ]
  for (const width of [1280, 1440]) {
    for (const c of cases) {
      it(`${width} · ${c.name}: Tab 순서 · 초점 · 44px · 넘침 없음`, async () => {
        st.auth = c.auth
        st.scoped = null
        const body = renderToString(await SpellForgePlayPage({ searchParams: c.sp }))
        const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
        const browser = await chromium.launch()
        const page = await browser.newPage({ viewport: { width, height: 900 } })
        await page.setContent(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${fs.readFileSync(CSS!, 'utf8')}</style></head><body>${body}</body></html>`)
        const seen: { text: string; h: number; ring: boolean }[] = []
        for (let i = 0; i < c.links.length; i++) {
          await page.keyboard.press('Tab')
          seen.push(
            await page.evaluate(() => {
              const el = document.activeElement as HTMLElement
              const cs = getComputedStyle(el)
              return { text: el.textContent?.trim() ?? '', h: el.getBoundingClientRect().height, ring: el.matches(':focus-visible') && (cs.boxShadow !== 'none' || cs.outlineStyle !== 'none') }
            }),
          )
          if (SHOTS && i === 0) await page.screenshot({ path: path.join(SHOTS, `pc-${width}-${c.name}.png`) })
        }
        expect(seen.map((s) => s.text)).toEqual(c.links)
        for (const s of seen) {
          expect(s.h).toBeGreaterThanOrEqual(44)
          expect(s.ring).toBe(true)
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
        expect(await page.locator('[role="alert"]').count()).toBe(1)
        await browser.close()
      }, 60_000)
    }
  }
})
