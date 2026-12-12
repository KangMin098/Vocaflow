// apps/web/src/components/csat/goal/__tests__/goal-s56-lesson-back-fresh.test.tsx
//
// S56(작업 F B-W20) — 꼭지를 마치고 「학습지도로 돌아가기」 를 누르면 남은 꼭지 수가 바로 맞아야 한다.
// 화면 안 이동(Next Link)은 라우터 캐시의 학습지도(동적 화면 30초)를 다시 보여 줘 「4꼭지 남음」 이 그대로였다.
// 꼭지 화면만 문서 전체 이동(<a>)으로 돌아간다 — 기록은 다시 쓰지 않는다(마침 저장은 마지막 채점 뒤 한 번 · 이동은 GET 뿐).
import fs from 'node:fs'
import path from 'node:path'

import Link from 'next/link'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ usePathname: () => '/csat/goal/lesson/x/y', useRouter: () => ({ push: () => {}, refresh: () => {} }) }))

import { BackLink } from '@/components/practice/DcpPlayer'

const read = (rel: string) => fs.readFileSync(path.resolve(__dirname, rel), 'utf8')

describe('BackLink — 완료 화면의 돌아가기', () => {
  it('fresh: 문서 전체 이동(<a>) · 같은 주소 · 같은 모양(S55 초점)', () => {
    const el = BackLink({ href: '/csat/goal', fresh: true, children: '학습지도로 돌아가기' })
    expect(el.type).toBe('a')
    const html = renderToStaticMarkup(el)
    expect(html).toContain('href="/csat/goal"')
    expect(html).toContain('data-fresh="true"')
    expect(html).toContain('focus-visible:outline-[var(--t1)]')
    expect(html).toContain('>학습지도로 돌아가기</a>')
  })
  it('기본(다른 연습 화면): 화면 안 이동(Link) 그대로', () => {
    const el = BackLink({ href: '/hub', fresh: false, children: '홈으로' })
    expect(el.type).toBe(Link)
    expect(renderToStaticMarkup(el)).not.toContain('data-fresh')
  })
  it('누르면 계측(onClick)만 부른다 — 저장 요청 없음', () => {
    const onClick = vi.fn()
    const el = BackLink({ href: '/csat/goal', fresh: true, onClick, children: 'x' })
    ;(el.props as { onClick: () => void }).onClick()
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})

describe('꼭지 화면은 fresh 로 돌아간다', () => {
  it('BankLessonRunner → DcpPlayer backFresh · 돌아갈 곳은 /csat/goal 그대로', () => {
    const src = read('../BankLessonRunner.tsx')
    // 돌아갈 곳은 trainingMapHref(삽입 훈련이 없으면 /csat/goal) — 2026-11-26 삽입 훈련 연결에서 계산값으로 바뀜
    expect(src).toContain('backHref={backHref} backCta="학습지도로 돌아가기" backFresh')
    expect(src).toContain('const backHref = trainingMapHref(training, productId)')
    // 마침 저장은 마지막 채점 뒤 한 번(돌아가기와 묶이지 않는다)
    expect(src).toContain('if (graded.current.size >= items.length) void saveFinish()')
  })
  it('DcpPlayer 의 기본은 끔 — 다른 연습 화면의 이동은 바뀌지 않는다', () => {
    expect(read('../../../practice/DcpPlayer.tsx')).toContain('backFresh = false,')
  })
})
