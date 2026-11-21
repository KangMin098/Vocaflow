// apps/web/tests/e2e-lineart/seed-reader.ts
// 작업 L e2e 공용 — 새 테스트 계정으로 시드 도서(A Study in Scarlet)를 내 학습에 추가하고 1장 읽기 화면 주소를 얻는다.
// 계정은 실행마다 새로 만든다(fresh-account). 비밀번호는 어디에도 남기지 않는다(로그인 상태 파일만).
import type { Browser, Page } from '@playwright/test'

import { freshAccount } from '../e2e/utils/fresh-account'

/** 라인아트 장면 스펙 시드가 있는 도서 — library_books.id (A Study in Scarlet · standard_ebooks) */
export const SEED_BOOK_ID = 'b7706416-107f-4758-9402-f90603c7310c'
/** 스펙이 없는 비교 도서 — 같은 원천(standard_ebooks)의 발행 도서 The Scarlet Pimpernel */
export const NO_SPEC_BOOK_ID = '4d44ae41-d846-432e-a819-6e727db51f6a'

export type SeedReader = { email: string; statePath: string; textPath: string }

/** 도서 상세의 「내 학습에 추가」 → /text/<id>(1장). 이미 추가돼 있으면 이어 읽기 링크를 누른다. */
export async function openChapterOne(page: Page, bookId: string): Promise<string> {
  await page.goto(`/library/books/${bookId}`, { waitUntil: 'domcontentloaded', timeout: 120_000 })
  const add = page.getByRole('button', { name: '내 학습에 추가' })
  await add.waitFor({ state: 'visible', timeout: 60_000 })
  // 하이드레이션 전 클릭은 무동작 — 네트워크가 잠잠해질 때까지 기다린다
  await page.waitForLoadState('networkidle', { timeout: 60_000 }).catch(() => undefined)
  await add.click()
  await page.waitForURL(/\/text\/[0-9a-f-]{36}/, { timeout: 120_000 })
  const u = new URL(page.url())
  return u.pathname
}

export async function seedReader(browser: Browser, tag: string, bookId = SEED_BOOK_ID): Promise<SeedReader> {
  const acct = await freshAccount(browser, tag)
  const baseURL = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3100'
  const ctx = await browser.newContext({ baseURL, storageState: acct.statePath, viewport: { width: 1440, height: 900 } })
  try {
    const page = await ctx.newPage()
    const textPath = await openChapterOne(page, bookId)
    return { email: acct.email, statePath: acct.statePath, textPath }
  } finally {
    await ctx.close()
  }
}

/** 화면이 가라앉을 때까지 — 글꼴 · 본문 · 플레이어 */
export async function settleReader(page: Page): Promise<void> {
  await page.locator('article .reading-prose').first().waitFor({ state: 'visible', timeout: 90_000 })
  await page.getByRole('region', { name: '오디오 플레이어' }).waitFor({ state: 'attached', timeout: 30_000 })
  await page.evaluate(async () => {
    await document.fonts.ready
  })
  await page.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => undefined)
  await page.waitForTimeout(800)
}
