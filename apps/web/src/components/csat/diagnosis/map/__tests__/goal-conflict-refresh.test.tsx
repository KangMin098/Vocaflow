// apps/web/src/components/csat/diagnosis/map/__tests__/goal-conflict-refresh.test.tsx
// J05 — 목표 저장 409 goal_changed: 낡은 목표 버전·같은 요청 키로 영영 409 를 반복하지 않는다(서버 snapshot 재조회 + 새 키)
// DOM 환경이 없어 React 훅을 얇게 대체하고 useGoal 을 한 번 호출한 클로저(apply)로 요청 순서를 본다.
import { afterEach, describe, expect, it, vi } from 'vitest'

const refresh = vi.fn()
const errs: (string | null)[] = []
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
vi.mock('react', async (orig) => {
  const real = await orig<typeof import('react')>()
  let n = 0
  return {
    ...real,
    useState: (init: unknown) => {
      const i = n++
      const v = typeof init === 'function' ? (init as () => unknown)() : init
      // 세 번째 useState = err (extra · draft · err 순)
      return [v, i % 4 === 2 ? (x: string | null) => errs.push(x) : () => {}]
    },
    useTransition: () => [false, (fn: () => void) => fn()],
    useRef: (v: unknown) => ({ current: v }),
    useEffect: () => {},
  }
})

import { useGoal } from '../GoalBar'

const data = { model: { goal: 80, goalSet: true }, v4: { target: { goal: { id: 10 } } }, settings: { goal_presets: [80, 90] } } as never

afterEach(() => { vi.unstubAllGlobals(); refresh.mockReset(); errs.length = 0 })

function stub(status: number, body: object) {
  const keys: string[] = []
  vi.stubGlobal('fetch', vi.fn(async (_u: string, init: RequestInit) => {
    keys.push((JSON.parse(String(init.body)) as { clientKey: string }).clientKey)
    return new Response(JSON.stringify(body), { status })
  }))
  return keys
}

describe('useGoal — goal_changed 충돌', () => {
  it('409 goal_changed 면 서버를 다시 읽고 다음 적용은 새 요청 키로 보낸다', async () => {
    const keys = stub(409, { error: 'x', code: 'goal_changed' })
    const g = useGoal(data)
    await g.apply(90)
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(errs.at(-1)).toContain('다른 곳에서 목표가 바뀌었어요')
    await g.apply(90)
    expect(keys).toHaveLength(2)
    expect(keys[0]).not.toBe(keys[1])
  })
  it('그 밖의 실패는 같은 요청 키를 유지하고 재조회하지 않는다(응답 유실 재시도)', async () => {
    const keys = stub(500, { error: 'boom' })
    const g = useGoal(data)
    await g.apply(90)
    await g.apply(90)
    expect(keys).toHaveLength(2)
    expect(keys[0]).toBe(keys[1])
    expect(refresh).not.toHaveBeenCalled()
    expect(errs.at(-1)).toBe('boom')
  })
})
