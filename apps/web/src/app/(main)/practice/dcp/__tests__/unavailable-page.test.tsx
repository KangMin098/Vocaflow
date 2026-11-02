// apps/web/src/app/(main)/practice/dcp/__tests__/unavailable-page.test.tsx
// T-0475 — 실제 /practice/dcp 페이지를 SSR 로 그린다. 처방 조회만 통제한다(실제 Auth/DB 없음).
//   읽기 실패(unavailable) → 「잠긴 게 아니에요」 경고 + 같은 주소 다시 불러오기(44px · 초점 표시) + 돌아가기. 잠김 · 오늘 완료 안내는 그대로.
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const ctl = vi.hoisted(() => ({
  r: { active: false, items: [] as unknown[], steered: false, doneToday: false, unavailable: false },
}))
vi.mock('@/lib/learner/dcp-actions', () => ({ fetchDcpPracticeItems: async () => ctl.r }))
vi.mock('next/navigation', () => ({ redirect: vi.fn() }))

import DcpPracticePage from '../page'

const render = async (from?: string) => renderToStaticMarkup(await DcpPracticePage({ searchParams: from ? { from } : {} }))
const hrefs = (html: string) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1].replaceAll('&amp;', '&'))

beforeEach(() => {
  ctl.r = { active: false, items: [], steered: false, doneToday: false, unavailable: false }
})

describe('/practice/dcp 읽기 실패 화면', () => {
  it('unavailable → role=alert 실패 안내 · 잠김 문구 없음 · 다시 불러오기(같은 주소 · from 보존) · 돌아가기', async () => {
    ctl.r.unavailable = true
    const html = await render('/practice')
    expect(html).toContain('role="alert"')
    expect(html).toContain('구문 연습을 지금 불러오지 못했어요. 잠긴 게 아니에요.')
    expect(html).not.toContain('학습 단계가 무르익으면 열려요')
    expect(html).not.toContain('오늘 준비된 구문 연습이 없어요')
    const reload = html.match(/<a[^>]*data-testid="dcp-practice-reload"[^>]*>/)?.[0] ?? ''
    expect(reload).toContain('min-h-[44px]')
    expect(reload).toContain('focus-visible:ring-2')
    expect(hrefs(html)).toContain('/practice/dcp?from=%2Fpractice')
    expect(html).toContain('연습로 돌아가기')
  })

  it('from 없음 → 다시 불러오기는 /practice/dcp', async () => {
    ctl.r.unavailable = true
    expect(hrefs(await render())).toContain('/practice/dcp')
  })

  it('잠김(정상 응답 · 안 열림) → 기존 안내 그대로 · 경고 없음', async () => {
    const html = await render()
    expect(html).toContain('학습 단계가 무르익으면 열려요')
    expect(html).not.toContain('role="alert"')
    expect(html).not.toContain('dcp-practice-reload')
  })

  it('오늘 완료 → 완료 안내 그대로', async () => {
    ctl.r.doneToday = true
    const html = await render()
    expect(html).toContain('오늘 구문 연습은 다 했어요')
    expect(html).not.toContain('role="alert"')
  })
})
