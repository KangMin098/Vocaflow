// apps/web/src/lib/csat/__tests__/theater-reveal-failure.test.ts
//
// 「정답 보기」 실패 사유 — 판본 변경(409) · 보류(423) · 로그인(401/403) · 신원 확인 실패(503 identity_unavailable) 를
//   「잠시 뒤 다시 눌러 주세요」 하나로 뭉개지 않는다. 이전 AnalysisTheater 는 상태 코드 · 본문을 버리고 failed 만 두었다.
import { describe, expect, it } from 'vitest'

import { REVEAL_FAILED_TEXT, revealFailureReason, revealRetryable } from '../theater-reveal-failure'

describe('revealFailureReason', () => {
  it('401 · 403 → auth', () => {
    expect(revealFailureReason(401, { error: '로그인이 필요해요' })).toBe('auth')
    expect(revealFailureReason(403, null)).toBe('auth')
  })
  it('503 identity_unavailable → identity(로그인 안내가 아니다) · 그 밖 503 → fetch', () => {
    expect(revealFailureReason(503, { error: '…', code: 'identity_unavailable' })).toBe('identity')
    expect(revealFailureReason(503, { ok: false, error: '지금은 정답을 열 수 없어요' })).toBe('fetch')
  })
  it('409 → version · 423 → held', () => {
    expect(revealFailureReason(409, { ok: false, error: '해설이 새 판본으로 바뀌었어요' })).toBe('version')
    expect(revealFailureReason(423, { held: 'exam_embargo' })).toBe('held')
  })
  it('네트워크 예외(status 없음) · 400 · 500 · 200 모양 불일치 → fetch', () => {
    expect(revealFailureReason(null, null)).toBe('fetch')
    expect(revealFailureReason(400, { error: '요청 형식이 올바르지 않아요' })).toBe('fetch')
    expect(revealFailureReason(500, null)).toBe('fetch')
    expect(revealFailureReason(200, { ok: true })).toBe('fetch')
  })
})

describe('문구 · 재시도 가능성', () => {
  it('version 은 「새로 열어 주세요」 · held 는 보류 · auth 는 로그인 — 「잠시 뒤 다시」 가 아니다', () => {
    expect(REVEAL_FAILED_TEXT.version).toContain('새로 열어')
    expect(REVEAL_FAILED_TEXT.held).toContain('보류')
    expect(REVEAL_FAILED_TEXT.auth).toContain('로그인')
    for (const k of ['version', 'held', 'auth'] as const) expect(REVEAL_FAILED_TEXT[k]).not.toContain('잠시 뒤 다시')
    expect(REVEAL_FAILED_TEXT.fetch).toContain('잠시 뒤 다시')
  })
  it('fetch · identity 만 같은 단추로 다시 시도할 만하다', () => {
    expect(revealRetryable('fetch')).toBe(true)
    expect(revealRetryable('identity')).toBe(true)
    expect(revealRetryable('version')).toBe(false)
    expect(revealRetryable('held')).toBe(false)
    expect(revealRetryable('auth')).toBe(false)
  })
})
