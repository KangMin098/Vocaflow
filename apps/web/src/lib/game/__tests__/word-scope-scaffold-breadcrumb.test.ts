// apps/web/src/lib/game/__tests__/word-scope-scaffold-breadcrumb.test.ts
//
// T-0397 최종 수렴 — 공용 소비자(GamePlayScaffold)에서 단어 읽기가 실패하면, **보이는** 세션 브레드크럼이
//   훅의 사실대로 문구(「불러오지 못해」)를 말하고 「내 단어장이 채워지면」(빈 단어장 주장)을 말하지 않는다.
//   실제 use-word-scope → 실제 gameResourceContext(T-0416 어댑터) → 실제 ResourceContext → 실제 SessionFrame 을 chromium 에 마운트.
//   이중은 Supabase 브라우저 클라이언트 · 라우터 · 링크 · 브리핑 · 기록기뿐(word-scope-harness realFrame). 실제 Auth · DB 0.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { driver, noForms, readError, rows, sessionMissing, startHarness, USER_A, userOk, type Harness } from './word-scope-harness'

let h: Harness
let d: ReturnType<typeof driver>
beforeAll(async () => {
  h = await startHarness('', { realFrame: true })
  d = driver(h.page, h.origin)
}, 120_000)
afterAll(async () => {
  await h?.close()
  if (h) expect(h.external()).toBe(0)
})

const position = () => h.page.getByTestId('session-position').innerText()
const breadcrumbLink = () => h.page.locator('nav[aria-label="현재 학습 리소스"] a')

describe('GamePlayScaffold → SessionFrame 브레드크럼 — 실패 문구는 사실대로', () => {
  it('단어 읽기 { error }: 브레드크럼이 「불러오지 못해」 · 「채워지면」 없음 · 라벨/주소 그대로', async () => {
    await d.open('scaffold')
    await d.settle('getUser', userOk(USER_A))
    await d.settle('from:vocabularies', readError)
    const pos = await position()
    expect(pos).toContain('불러오지 못해')
    expect(pos).not.toContain('채워지면')
    expect(await h.page.locator('body').innerText()).not.toContain('내 단어장이 채워지면')
    expect(await breadcrumbLink().getAttribute('href')).toBe('/wordvault')
    expect(await breadcrumbLink().getAttribute('aria-label')).toContain('맛보기 단어')
    await d.unmount()
  })

  it('세션 없음 확정(일반 맛보기): 기존 「내 단어장이 채워지면」 그대로', async () => {
    await d.open('scaffold')
    await d.settle('getUser', sessionMissing)
    expect(await position()).toContain('채워지면')
    await d.unmount()
  })

  it('정상 내 단어: 맛보기 문구 없음(내 단어 브레드크럼)', async () => {
    await d.open('scaffold')
    await d.settle('getUser', userOk(USER_A))
    await d.settle('from:vocabularies', rows('s', 4))
    await d.settle('from:shared_dictionary', noForms)
    const text = await h.page.locator('body').innerText()
    expect(text).not.toContain('맛보기 단어')
    expect(text).not.toContain('불러오지 못해')
    await d.unmount()
  })
})
