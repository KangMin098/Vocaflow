// apps/web/tests/e2e/utils/fresh-account.ts
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import type { Browser, BrowserContext } from '@playwright/test'

/**
 * 새 테스트 계정 — 앱의 /signup 화면으로 가입하고 로그인된 storageState 를 돌려준다.
 *
 * 규칙: 테스트는 항상 새로 만든 계정을 쓴다(공유 runtime 계정의 앞선 공개 · 판단 기록이
 * 판단 먼저 문항의 첫 상태를 바꿔 스펙이 계정 이력에 따라 갈라졌다 — 2026-11-15 run15).
 * 이메일: `e2e-csat-<short>-<8hex>@example.com`(example.com 은 합성 도메인으로 분류된다).
 * 비밀번호는 무작위로 만들고 출력하지 않는다. 남기지도 않는다(로그인 상태 파일만 남긴다).
 * 상태 파일은 playwright-auth/ 아래(test-results 가 아니다 — 실행마다 지워지지 않게).
 */
export type FreshAccount = {
  email: string
  storageState: Awaited<ReturnType<BrowserContext['storageState']>>
  statePath: string
}

const created: string[] = []
/** 이 프로세스에서 만든 계정 이메일 — 보고용 */
export function createdAccounts(): readonly string[] {
  return created
}

export async function freshAccount(browser: Browser, short: string): Promise<FreshAccount> {
  const tag = short.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24) || 'x'
  const email = `e2e-csat-${tag}-${crypto.randomBytes(4).toString('hex')}@example.com`
  const password = `E2e!${crypto.randomBytes(12).toString('base64url')}9a`
  // 픽스처 안(storageState 덮어쓰기)에서 만든 컨텍스트는 설정의 baseURL 을 받지 못한다 — 직접 준다
  const baseURL = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000'
  const ctx = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 } })
  try {
    const page = await ctx.newPage()
    let lastError: unknown = null
    // GoTrue 가입이 잠깐 멈추는 구간이 있다 — 백오프로 두 번까지 더 시도한다(같은 이메일 · 이미 가입됐으면 로그인으로)
    for (const wait of [0, 5_000, 15_000]) {
      if (wait) await page.waitForTimeout(wait)
      try {
        // 하이드레이션 전에 채우면 React 상태가 비어 제출이 막힌다 — 네트워크가 잠잠해질 때까지 기다린다
        await page.goto('/signup', { waitUntil: 'networkidle', timeout: 90_000 })
        await page.locator('input[type="email"]').waitFor({ state: 'visible', timeout: 30_000 })
        await page.locator('input[type="text"]').first().fill(`E2E ${tag}`)
        await page.locator('input[type="email"]').fill(email)
        await page.locator('input[type="password"]').first().fill(password)
        const boxes = page.locator('input[type="checkbox"]')
        // 필수 동의 두 개(이용약관 · 개인정보) — 마케팅(셋째)은 고르지 않는다
        await boxes.nth(0).check({ force: true })
        await boxes.nth(1).check({ force: true })
        await page.locator('button[type="submit"]').click()
        await page.waitForURL((u) => !/\/signup(\?|$)/.test(u.pathname + u.search) && !u.pathname.startsWith('/signup'), { timeout: 30_000 })
        if (/\/login/.test(page.url())) throw new Error(`가입 뒤 로그인 화면으로 갔다: ${new URL(page.url()).pathname}`)
        lastError = null
        break
      } catch (e) {
        const shown = (await page.getByTestId('auth-error').textContent().catch(() => null)) ?? ''
        lastError = new Error(`새 계정 가입 실패(${new URL(page.url()).pathname}) ${shown.trim()} — ${e instanceof Error ? e.message.split(/\r?\n/)[0] : String(e)}`)
        if (await page.getByTestId('auth-error').isVisible().catch(() => false)) {
          const msg = (await page.getByTestId('auth-error').textContent().catch(() => '')) ?? ''
          // 이미 가입된 이메일(앞 시도가 실제로는 성공) — 로그인으로 잇는다
          if (/이미|already/i.test(msg)) {
            await page.goto('/login', { waitUntil: 'domcontentloaded' })
            await page.locator('input[type="email"]').fill(email)
            await page.locator('input[type="password"]').fill(password)
            await page.locator('button[type="submit"]').click()
            await page.waitForURL(/\/(hub|wordvault|workspace|main|csat)/, { timeout: 30_000 })
            lastError = null
            break
          }
        }
      }
    }
    if (lastError) throw lastError
    const storageState = await ctx.storageState()
    const statePath = path.join('playwright-auth', `.fresh-${tag}.json`)
    fs.mkdirSync(path.dirname(statePath), { recursive: true })
    fs.writeFileSync(statePath, JSON.stringify(storageState))
    created.push(email)
    // 보고용 — 이메일만(비밀번호 없음)
    const log = process.env.E2E_FRESH_ACCOUNT_LOG
    if (log) fs.appendFileSync(log, `${email}\n`)
    return { email, storageState, statePath }
  } finally {
    await ctx.close()
  }
}

/**
 * 이 페이지의 컨텍스트에 새 계정의 로그인 상태(쿠키)를 넣는다 — 옛 `login(page)`(공유 runtime 계정 로그인)를 대신한다.
 * 한 번 부를 때마다 새 계정을 만든다(테스트마다 처음 여는 문항을 가정하는 스펙용). 만든 계정 이메일을 돌려준다.
 */
export async function loginFresh(page: import('@playwright/test').Page, short: string): Promise<string> {
  const browser = page.context().browser()
  if (!browser) throw new Error('브라우저 없음 — 새 계정을 만들 수 없다')
  const acct = await freshAccount(browser, short)
  await page.context().addCookies(acct.storageState.cookies)
  // 옛 로그인처럼 앱 화면에 서 있는 채로 돌려준다(뒤이은 localStorage 조작 · 상대 주소가 about:blank 에서 깨지지 않게)
  await page.goto('/hub', { waitUntil: 'domcontentloaded', timeout: 120_000 })
  return acct.email
}
