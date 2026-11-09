// apps/web/src/lib/csat/session/__tests__/resume-decision.test.ts
//
// 해부 「이어서」 — 서버 사본을 못 읽은 채 기기에 이어 갈 세트가 없으면 새 세트를 짜지 않는다(다른 기기의 진행 세트를 덮지 않게).
//   이전 SessionRunner 는 reason 을 버리고 `rec.active` 가 없으면 곧바로 composeDissection → active 저장 · 전송했다.
import { describe, expect, it } from 'vitest'

import { resumeDecision } from '../resume-decision'

describe('resumeDecision', () => {
  it('resume 아님 → 언제나 compose(서버 상태와 무관)', () => {
    expect(resumeDecision({ resume: false, reason: null, activeValid: false })).toBe('compose')
    expect(resumeDecision({ resume: false, reason: 'server_unavailable', activeValid: false })).toBe('compose')
    expect(resumeDecision({ resume: false, reason: null, activeValid: true })).toBe('compose')
  })
  it('resume + 유효한 진행 세트 → resume(서버를 못 읽어도 기기 세트로 이어 간다)', () => {
    expect(resumeDecision({ resume: true, reason: null, activeValid: true })).toBe('resume')
    expect(resumeDecision({ resume: true, reason: 'server_unavailable', activeValid: true })).toBe('resume')
  })
  it('resume + 세트 없음 + 서버 못 읽음 → unavailable(새 세트로 덮지 않는다)', () => {
    expect(resumeDecision({ resume: true, reason: 'server_unavailable', activeValid: false })).toBe('unavailable')
  })
  it('resume + 세트 없음 + 서버 정상 · 로그인 안 함 · 전환 → compose(확인된 부재 · 기존 동작)', () => {
    expect(resumeDecision({ resume: true, reason: null, activeValid: false })).toBe('compose')
    expect(resumeDecision({ resume: true, reason: 'signed_out', activeValid: false })).toBe('compose')
    expect(resumeDecision({ resume: true, reason: 'switched', activeValid: false })).toBe('compose')
    expect(resumeDecision({ resume: true, reason: 'local_unsaved', activeValid: false })).toBe('compose')
  })
})
