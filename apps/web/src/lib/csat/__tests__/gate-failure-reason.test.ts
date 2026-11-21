// apps/web/src/lib/csat/__tests__/gate-failure-reason.test.ts
//
// 작업 F E2E-A-2 · E2E-A-3(S38) — 보류 판정이 「실패」 했을 때(연결 끊김) 화면이 「보류 기간」 · 「지도 없음」 과 다른 말을 하도록
// 로더가 까닭을 넘긴다. 공개 여부는 그대로 fail-closed(판정 실패면 문항 · 골격을 내지 않는다).
import fs from 'node:fs'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const gate = vi.hoisted(() => ({ mode: 'error' as 'error' | 'held' | 'clear' }))

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    rpc: (_fn: string, args: Record<string, string[]>) => {
      if (gate.mode === 'error') return Promise.resolve({ data: null, error: { message: 'TypeError: fetch failed' } })
      const ids = args.p_items ?? args.p_exams ?? []
      return Promise.resolve({ data: gate.mode === 'held' ? ids : [], error: null })
    },
  }),
}))

import { loadCsatItemExplain } from '../learner'
import { loadRevealedSkeletonState } from '../skeleton'

describe('판정 실패의 까닭을 넘긴다 — 공개는 그대로 막는다', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'info').mockImplementation(() => {})
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('골격: 판정 실패 → 골격 없음 + failed(화면이 「불러오지 못했어요」) · 보류 → failed 아님 · 통과 → 골격', async () => {
    gate.mode = 'error'
    expect(await loadRevealedSkeletonState('M2309#42')).toEqual({ skeleton: null, failed: true })
    gate.mode = 'held'
    expect(await loadRevealedSkeletonState('M2309#42')).toEqual({ skeleton: null, failed: false })
    gate.mode = 'clear'
    const ok = await loadRevealedSkeletonState('M2309#42')
    expect(ok.failed).toBe(false)
    expect(ok.skeleton?.sentences.length).toBeGreaterThan(0)
    // 구운 골격이 없는 문항은 「없음」 이지 「실패」 가 아니다
    expect(await loadRevealedSkeletonState('M2309#999')).toEqual({ skeleton: null, failed: false })
  })

  it('문항: 판정 실패 → held + gateFailed · 실제 보류 → held 만(관리자 경로는 관문 밖 그대로)', async () => {
    gate.mode = 'error'
    expect(await loadCsatItemExplain('2025#38')).toEqual({ item: null, error: null, held: true, gateFailed: true })
    gate.mode = 'held'
    expect(await loadCsatItemExplain('2025#38')).toEqual({ item: null, error: null, held: true })
  })

  it('문항 화면: 보류와 판정 실패를 다른 말로 · 실패면 다시 불러오기 링크 · 같은 testid(item-held)', () => {
    const page = fs.readFileSync(path.join(__dirname, '../../../app/(app)/csat/item/[slug]/page.tsx'), 'utf8')
    expect(page).toContain("data-reason={failed ? 'gate_failure' : 'embargo'}")
    expect(page).toContain('이 문항을 열 수 있는지 지금 확인하지 못했어요.')
    expect(page).toContain('data-testid="item-held-retry">다시 불러오기')
    expect(page).toContain('풀이 기록을 모으는 기간이 끝나면 다시 열려요.')
    // 두 관문(처음 · 마지막) 모두 같은 알림을 쓴다
    expect(page.split('<ItemHeldNotice failed=').length - 1).toBe(2)
    expect(page).toContain('mapFailed={loaded.mapFailed}')
  })
})
