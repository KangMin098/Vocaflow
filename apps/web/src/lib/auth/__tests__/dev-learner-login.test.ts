// apps/web/src/lib/auth/__tests__/dev-learner-login.test.ts
//
// 개발 전용 학습자 자동 로그인 게이트 — 프로덕션 무효 · opt-in · 자격증명 둘 다 있어야 켜진다.
import { afterEach, describe, expect, it, vi } from 'vitest'

import { devLearnerLogin } from '../dev-bypass'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('devLearnerLogin', () => {
  it('프로덕션이면 플래그 · 자격증명이 있어도 null', () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('DEV_AUTO_LOGIN', '1')
    vi.stubEnv('DEV_LEARNER_EMAIL', 'learner@example.test')
    vi.stubEnv('DEV_LEARNER_PASSWORD', 'pw')
    expect(devLearnerLogin()).toBeNull()
  })

  it('개발이어도 DEV_AUTO_LOGIN=1 이 없으면 null', () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.stubEnv('DEV_AUTO_LOGIN', '')
    vi.stubEnv('DEV_LEARNER_EMAIL', 'learner@example.test')
    vi.stubEnv('DEV_LEARNER_PASSWORD', 'pw')
    expect(devLearnerLogin()).toBeNull()
  })

  it('자격증명 하나라도 비면 null', () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.stubEnv('DEV_AUTO_LOGIN', '1')
    vi.stubEnv('DEV_LEARNER_EMAIL', 'learner@example.test')
    vi.stubEnv('DEV_LEARNER_PASSWORD', '')
    expect(devLearnerLogin()).toBeNull()
  })

  it('개발 · opt-in · 자격증명이 모두 있으면 그 계정', () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.stubEnv('DEV_AUTO_LOGIN', '1')
    vi.stubEnv('DEV_LEARNER_EMAIL', 'learner@example.test')
    vi.stubEnv('DEV_LEARNER_PASSWORD', 'pw')
    expect(devLearnerLogin()).toEqual({ email: 'learner@example.test', password: 'pw' })
  })
})
