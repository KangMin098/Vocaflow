// output/claude-team/browse-dictate-auth-read/harness/run.mjs
// 실제 페이지 함수 + 앱 CSS. 출처 file://(pathToFileURL). PC 1280/1440 · 두 페이지 × (일시 오류 · 거부).
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url))
const out = resolve(here, '..')
const root = resolve(here, '../../../..')
const { chromium } = createRequire(resolve(root, 'node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/package.json'))('playwright')
const origin = pathToFileURL(resolve(here, 'dist', 'index.html')).href
const result = { origin: 'file://', checks: {}, cases: {} }
const fail = []
const check = (n, ok, d) => { (result.checks[n] ??= []).push({ ok, d }); if (!ok) fail.push(`${n}: ${JSON.stringify(d)}`) }
const b = await chromium.launch()
const pages = { dictate: '/dictate', browse: '/wordvault/browse' }
for (const width of [1280, 1440]) {
  for (const [name, href] of Object.entries(pages)) {
    for (const auth of ['error', 'reject']) {
      const page = await b.newPage({ viewport: { width, height: 900 } })
      const errors = []; page.on('pageerror', (e) => errors.push(String(e)))
      await page.goto(`${origin}?page=${name}&auth=${auth}`)
      await page.waitForSelector('[data-testid="identity-unavailable"]', { timeout: 15000 })
      const m = await page.evaluate(() => {
        const v = document.querySelector('[data-testid="identity-unavailable"]')
        const a = v.querySelector('a'); const r = a.getBoundingClientRect(); const alert = v.querySelector('[role="alert"]')
        const tok = (prop, val) => { const d = document.createElement('div'); d.style[prop] = val; document.body.append(d); const c = getComputedStyle(d)[prop]; d.remove(); return c }
        return {
          h1: document.querySelectorAll('h1').length, alertText: alert?.textContent, href: a.getAttribute('href'), linkText: a.textContent.trim(), tag: a.tagName,
          h: r.height, w: r.width, redirects: window.__redirects, reads: window.__reads, loginLinks: document.querySelectorAll('a[href*="/login"]').length,
          scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth,
          titleSize: getComputedStyle(alert.querySelector('h2')).fontSize, bodySize: getComputedStyle(alert.querySelector('p')).fontSize, wordBreak: getComputedStyle(alert.querySelector('h2')).wordBreak,
          linkBg: getComputedStyle(a).backgroundColor, bg2: tok('backgroundColor', 'var(--bg2)'), linkColor: getComputedStyle(a).color, t1: tok('color', 'var(--t1)'),
        }
      })
      const key = `${width}-${name}-${auth}`
      result.cases[key] = m
      check('render', m.h1 === 1 && m.alertText?.includes('로그인 상태를 확인하지 못했어요') && errors.length === 0, { key, m, errors })
      check('states', m.redirects.length === 0 && m.reads === 0 && m.loginLinks === 0, { key, m })
      check('layout_pc', m.scrollW <= m.clientW, { key, m })
      check('readability_hierarchy', parseFloat(m.titleSize) > parseFloat(m.bodySize) && m.wordBreak === 'keep-all', { key, m })
      check('design_system', m.linkBg === m.bg2 && m.linkColor === m.t1, { key, m })
      // 키보드: Tab 으로 다시 열기 · 보이는 초점 · 44px · 기본 링크 · 자동 이동 없음
      let f = null
      for (let i = 0; i < 10 && !f; i++) {
        await page.keyboard.press('Tab')
        f = await page.evaluate(() => { const a = document.activeElement; return a?.tagName === 'A' ? { text: a.textContent.trim(), outline: getComputedStyle(a).outlineStyle, ow: getComputedStyle(a).outlineWidth, h: a.getBoundingClientRect().height } : null })
      }
      check('accessibility', !!f && f.text === '다시 열기' && f.outline !== 'none' && f.h >= 44 && m.tag === 'A', { key, f })
      check('journey_interaction', m.href === href && m.linkText === '다시 열기', { key, href: m.href })
      if (auth === 'error') await page.screenshot({ path: resolve(out, `pc-${width}-${name}-focus.png`) })
      await page.waitForTimeout(300)
      const late = await page.evaluate(() => ({ url: location.search, redirects: window.__redirects.length }))
      check('states', late.redirects === 0 && late.url.includes(`page=${name}`), { key, late })
      await page.close()
    }
  }
}
await b.close()
result.fail = fail; result.pass = fail.length === 0
writeFileSync(resolve(out, 'run-result.json'), JSON.stringify(result, null, 2))
console.log(result.pass ? 'PASS' : 'FAIL\n' + fail.join('\n'))
process.exit(result.pass ? 0 : 1)
