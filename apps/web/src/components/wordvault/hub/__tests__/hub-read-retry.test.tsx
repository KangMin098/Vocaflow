// apps/web/src/components/wordvault/hub/__tests__/hub-read-retry.test.tsx
// T-0390 — 허브를 세지 못했을 때(state=error) 학습자가 브라우저 지식 없이 다시 불러올 수 있어야 한다.
//   ① 실제 오류일 때만 「다시 불러오기」 단추가 있다 — 로그인 필요 · 빈 단어장 · 정상 화면에는 없다.
//   ② 로그인 필요와 오류를 계속 구별한다(로그인 안내에 다시 불러오기를 붙이지 않는다).
//   ③ 단추는 기존 클라이언트 router.refresh 만 부르고, 마운트·재렌더로 저절로 부르지 않는다(effect 재시도 없음).
//   ④ 오류일 때 수치를 지어내지 않는다(0 단어 등).
// 상호작용(대기 중 · 초점 · 겹친 눌림 · 오류→오류 · 오류→준비)은 실제 브라우저 하네스
// output/claude-team/wordvault-hub-read-retry/run-harness.mjs 가 잰다. 실제 Auth/DB 재조회는 하지 않는다.
import fs from 'node:fs'
import path from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const router = vi.hoisted(() => ({ refresh: vi.fn() }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: router.refresh, push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
}))

import { WordVaultHub } from '../WordVaultHub'
import type { HubData } from '@/lib/wordvault/hub-query'

const render = (state: 'unauthenticated' | 'error' | 'ready', data: HubData | null = null) =>
  renderToStaticMarkup(<WordVaultHub data={data} facets={null} state={state} />)

beforeEach(() => router.refresh.mockClear())

describe('다시 불러오기는 실제 오류에만', () => {
  it('오류: 「다시 불러오기」 단추(type=button)와 사라지지 않았다는 안내', () => {
    const html = render('error')
    expect(html).toMatch(/<button[^>]*type="button"[^>]*>[\s\S]*다시 불러오기/)
    expect(html).toContain('단어가 사라진 건 아니에요')
  })

  it('오류: 수치를 지어내지 않는다', () => {
    expect(render('error')).not.toMatch(/\d+\s*(단어|개)/)
  })

  it('로그인 필요: 다시 불러오기가 없고 로그인 안내 그대로', () => {
    const html = render('unauthenticated')
    expect(html).toContain('로그인하면 내 단어장이 여기 나타나요.')
    expect(html).not.toContain('다시 불러오기')
    expect(html).not.toContain('<button')
  })

  it('준비됐지만 0 단어(진짜 빈 단어장): 다시 불러오기가 없다', () => {
    const html = render('ready', { total: 0 } as unknown as HubData)
    expect(html).not.toContain('다시 불러오기')
  })

  it('렌더(마운트)만으로 router.refresh 를 부르지 않는다', () => {
    render('error'); render('error')
    expect(router.refresh).not.toHaveBeenCalled()
  })
})

describe('재시도 구성 요소의 소스 계약', () => {
  const dir = path.resolve(__dirname, '..')
  // 기준선(구성 요소 없음)에서도 다른 반례가 따로 보이도록 읽기를 테스트 안으로 미룬다
  const read = () => fs.readFileSync(path.join(dir, 'HubReadRetry.tsx'), 'utf8')

  it('클라이언트 구성 요소이고 기존 router.refresh 를 쓴다(새 fetch API 없음)', () => {
    const src = read()
    expect(src.startsWith('// apps/web/src/components/wordvault/hub/HubReadRetry.tsx')).toBe(true)
    expect(src).toMatch(/'use client'/)
    expect(src).toMatch(/router\.refresh\(\)/)
    expect(src).not.toMatch(/\bfetch\(|supabase|createClient/)
  })

  it('effect 로 재시도하지 않는다', () => {
    const src = read()
    expect(src).not.toMatch(/useEffect|useLayoutEffect|setInterval|setTimeout/)
  })

  it('WordVaultHub 는 여전히 서버 구성 요소이고 데이터 계약(props)은 그대로다', () => {
    const hub = fs.readFileSync(path.join(dir, 'WordVaultHub.tsx'), 'utf8')
    expect(hub).not.toMatch(/'use client'/)
    expect(hub).toMatch(/state: 'unauthenticated' \| 'error' \| 'ready'/)
  })
})
