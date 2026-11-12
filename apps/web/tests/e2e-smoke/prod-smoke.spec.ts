// apps/web/tests/e2e-smoke/prod-smoke.spec.ts
// 프로덕션 스모크 — 읽기 전용(GET 탐색만 · 로그인·폼 제출·쓰기 없음).
// SMOKE_BASE_URL 이 없으면 skip 이 아니라 실패한다(미실행은 통과가 아니다).
import { test, expect, type Page } from '@playwright/test'

const BASE = process.env.SMOKE_BASE_URL

test.beforeAll(() => {
  expect(BASE, 'SMOKE_BASE_URL 미설정 — 스모크 대상 URL 을 지정해야 한다').toBeTruthy()
})

/** 페이지 오류·콘솔 error 를 모은다. 외부 분석 스크립트의 네트워크 차단 소음은 제외. */
function watchErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() !== 'error') return
    const text = m.text()
    if (/ERR_BLOCKED_BY_CLIENT|favicon/i.test(text)) return
    errors.push(`console: ${text}`)
  })
  return errors
}

const PAGES: { path: string; name: string; landmark: (page: Page) => Promise<void> }[] = [
  { path: '/', name: '랜딩', landmark: async (p) => expect(p.locator('h1').first()).toBeVisible() },
  { path: '/fit', name: '수준 맞춤(/fit)', landmark: async (p) => expect(p.locator('h1').first()).toBeVisible() },
  {
    path: '/login',
    name: '로그인',
    landmark: async (p) => expect(p.locator('input[type="email"], input[type="password"]').first()).toBeVisible(),
  },
  { path: '/library/books', name: '라이브러리', landmark: async (p) => expect(p.locator('main').first()).toBeVisible() },
  // /csat 은 (app) 영역 — 비로그인이면 로그인으로 보낼 수 있다. 어느 쪽이든 200 과 본문이 있어야 한다.
  { path: '/csat', name: '기출 진입', landmark: async (p) => expect(p.locator('main, form').first()).toBeVisible() },
]

for (const entry of PAGES) {
  test(`${entry.name} ${entry.path} — 200 · 랜드마크 · 콘솔 오류 없음`, async ({ page }) => {
    const errors = watchErrors(page)
    const res = await page.goto(entry.path, { waitUntil: 'domcontentloaded' })
    expect(res, `${entry.path} 응답 없음`).not.toBeNull()
    expect(res!.status(), `${entry.path} → ${res!.url()}`).toBe(200)
    await entry.landmark(page)
    await page.waitForLoadState('load')
    expect(errors, errors.join('\n')).toEqual([])
  })
}

// 헬스 전용 엔드포인트는 없다 — DB 를 읽는 sitemap 이 런타임 환경변수·DB 연결의 사실상 헬스 체크다(deploy.yml 과 같은 기준).
test('sitemap.xml — 200 · 콘텐츠 상세 포함(DB 연결)', async ({ request }) => {
  const res = await request.get('/sitemap.xml')
  expect(res.status()).toBe(200)
  const n = ((await res.text()).match(/<loc>/g) ?? []).length
  expect(n, `sitemap <loc> ${n}개`).toBeGreaterThanOrEqual(20)
})

test('robots.txt — 200', async ({ request }) => {
  const res = await request.get('/robots.txt')
  expect(res.status()).toBe(200)
})
