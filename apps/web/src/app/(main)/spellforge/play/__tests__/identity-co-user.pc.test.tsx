// apps/web/src/app/(main)/spellforge/play/__tests__/identity-co-user.pc.test.tsx
// @vitest-environment node
// T-0486 — PC 1280/1440. getUser 가 user+AuthApiError 를 줄 때 실제 page 가 그린 확인 불가 화면을 실제 앱 CSS(SF_CSS)로 chromium 에 띄워
//   Tab 순서 · 보이는 초점 · 44px · 가로 넘침 0 · role=alert 1 을 잰다. SF_SHOTS 면 첫 초점 화면을 저장한다.
// SF_CSS 가 없으면 이 파일은 건너뛴다(skip 은 통과가 아니다).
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

describe.skipIf(!CSS)('SpellForge play — user+AuthApiError 의 확인 불가 화면 · PC 1280 · 1440 (실제 CSS, T-0486)', () => {
  const CO = { data: { user: { id: 'u1' } }, error: { name: 'AuthApiError', message: 'x' } }
  const cases = [
    { name: 'co-user-scope-unavailable', sp: { set: 'S1', from: '/text/T9' }, auth: CO, links: ['다시 열기', '읽던 곳으로 돌아가기'] },
    { name: 'co-user-identity-unavailable', sp: {}, auth: CO, links: ['다시 열기'] },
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
