// apps/web/src/lib/game/__tests__/session-recorder-once.test.ts
//
// 아케이드 세션 기록기(WordBlitz 등) — 게임 내부 종료 flush 뒤 언마운트 cleanup 이 다시 돌아도 scores 는 1회.
// React 를 최소 대역으로 바꿔 훅 본문만 실행한다(렌더 · DOM 없음). 실제 DB 쓰기 0.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ cleanups: [] as Array<() => void>, status: 'same' as 'same' | 'changed' | 'checking' }))

vi.mock('react', () => ({
  useRef: <T,>(v: T) => ({ current: v }),
  useEffect: (fn: () => void | (() => void)) => {
    const c = fn()
    if (typeof c === 'function') h.cleanups.push(c)
  },
}))
vi.mock('@/components/library/story/use-story-auth-guard', () => ({
  useStoryAuthGuard: () => ({ guard: { get status() { return h.status } }, status: h.status }),
}))
vi.mock('@/lib/game/arcade-meta', () => ({ awardArcadeXp: vi.fn() }))
vi.mock('@/lib/scores/record-score', () => ({ recordGameScore: vi.fn() }))
vi.mock('@/lib/game/record-result', () => ({ recordGameResult: vi.fn() }))

import { useGameSessionRecorder } from '../use-session-recorder'

const scope = { viewerId: 'user-a', kind: 'mine', demo: false } as never

function useMounted() {
  const recordScoreImpl = vi.fn<[unknown], Promise<undefined>>(async () => undefined)
  const rec = useGameSessionRecorder({ module: 'wordblitz' as never, scope, recordScoreImpl })
  const unmount = () => h.cleanups.splice(0).forEach((c) => c())
  return { rec, recordScoreImpl, unmount }
}

describe('useGameSessionRecorder — scores 1회', () => {
  beforeEach(() => {
    h.cleanups.length = 0
    h.status = 'same'
  })

  it('게임 종료 flush → 언마운트 flush → 다시 flush 해도 적재 1회 · 화면이 센 수 그대로', () => {
    const { rec, recordScoreImpl, unmount } = useMounted()
    rec.countCorrect()
    rec.countCorrect()
    rec.countWrong()
    rec.flush()
    unmount()
    rec.flush()
    expect(recordScoreImpl).toHaveBeenCalledTimes(1)
    expect(recordScoreImpl.mock.calls[0]![0]).toMatchObject({ expectedUserId: 'user-a', totalQuestions: 3, correctCount: 2, accuracy: 67 })
  })

  it('아무것도 안 풀었으면 언마운트에도 적재 0(빈 판을 남기지 않는다)', () => {
    const { recordScoreImpl, unmount } = useMounted()
    unmount()
    expect(recordScoreImpl).not.toHaveBeenCalled()
  })

  it('계정이 바뀐 판은 flush · 언마운트 모두 적재 0', () => {
    const { rec, recordScoreImpl, unmount } = useMounted()
    rec.countCorrect()
    h.status = 'changed'
    rec.flush()
    unmount()
    expect(recordScoreImpl).not.toHaveBeenCalled()
  })
})
