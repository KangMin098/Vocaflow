// apps/web/src/components/practice/__tests__/dcp-outcome-unknown.test.tsx
// 결과 모름(outcomeUnknown · 서버 액션 reject) 뒤 DcpPlayer 는 「제출을 한 번 더 눌러 주세요」(빨간 채점 실패)를 그리지 않고
// 중립 안내(두 번 기록될 수 있어요)를 직접 낸다 — 구문 연습 세션 · 교재 연습처럼 자기 안내가 없는 호출자용. 고른 답은 그대로(answering).
// 자기 안내를 따로 두는 호출자(기사 연습 다리)는 outcomeUnknownNotice=false 로 끈다. 훅 드라이버(DOM · 네트워크 0).
import { Children, isValidElement, type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { DcpGradeOk, DcpGradeResult, DcpItem } from '@/lib/learner/dcp'
import { OUTCOME_UNKNOWN_COPY } from '@/lib/learner/article-practice-contract'

const hooks = vi.hoisted(() => ({ states: [] as unknown[], refs: [] as { current: unknown }[], stateIndex: 0, refIndex: 0 }))
vi.mock('react', async (importOriginal) => ({
  ...await importOriginal<typeof import('react')>(),
  useEffect: () => {},
  useState: (initial: unknown) => {
    const index = hooks.stateIndex++
    if (!(index in hooks.states)) hooks.states[index] = initial
    return [hooks.states[index], (next: unknown) => {
      hooks.states[index] = typeof next === 'function' ? next(hooks.states[index]) : next
    }]
  },
  useRef: (initial: unknown) => {
    const index = hooks.refIndex++
    return hooks.refs[index] ?? (hooks.refs[index] = { current: initial })
  },
}))
vi.mock('@/lib/learner/dcp-actions', () => ({ gradeDcpItem: vi.fn(), recordDcpErrorCause: vi.fn() }))

import { DcpPlayer } from '../DcpPlayer'

type Props = { children?: ReactNode; onSubmit?: (answer: Record<string, unknown>) => Promise<void>; role?: string; 'data-testid'?: string }
function find(node: ReactNode, matches: (props: Props) => boolean): Props | undefined {
  for (const child of Children.toArray(node)) {
    if (!isValidElement<Props>(child)) continue
    if (matches(child.props)) return child.props
    const found = find(child.props.children, matches)
    if (found) return found
  }
}
function text(node: ReactNode): string {
  let out = ''
  for (const child of Children.toArray(node)) {
    if (typeof child === 'string' || typeof child === 'number') out += String(child)
    else if (isValidElement<Props>(child)) out += text(child.props.children)
  }
  return out
}

const items: DcpItem[] = [{ id: 'a', type: 'order', paragraphIdx: 0, payload: { presented: ['First.', 'Second.', 'Third.'] } }]
const answer = { order: [0, 1, 2] }
const success: DcpGradeOk = { ok: true, correct: true, attemptId: 'att-1', answerKey: null }
const unknown: DcpGradeResult = { ok: false, error: OUTCOME_UNKNOWN_COPY, outcomeUnknown: true }
const rejected: DcpGradeResult = { ok: false, error: '채점을 처리하지 못해 이 답은 기록되지 않았어요. 다시 제출해 주세요.' }
const grade = vi.fn<[string, Record<string, unknown>], Promise<DcpGradeResult>>()

function render(extra: Record<string, unknown> = {}) {
  hooks.stateIndex = 0; hooks.refIndex = 0
  return DcpPlayer({ items, grade, ...extra })
}
async function submitOnce(extra: Record<string, unknown> = {}) {
  const callback = find(render(extra), (props) => Boolean(props.onSubmit))?.onSubmit
  if (!callback) throw new Error('제출할 문항이 없습니다')
  await callback(answer)
  return render(extra)
}
const unknownNotice = (tree: ReactNode) => find(tree, (p) => p['data-testid'] === 'dcp-outcome-unknown')
const failureAlert = (tree: ReactNode) => find(tree, (p) => p.role === 'alert')

beforeEach(() => {
  hooks.states = []; hooks.refs = []
  grade.mockReset()
})

describe('DcpPlayer — 결과 모름은 재제출을 부추기지 않는다', () => {
  it('outcomeUnknown 응답 → 중립 안내 · 빨간 채점 실패 없음 · 문항은 그대로(다시 풀 수 있음)', async () => {
    grade.mockResolvedValue(unknown)
    const tree = await submitOnce()
    const notice = unknownNotice(tree)
    expect(notice).toBeDefined()
    expect(text(notice?.children)).toBe(OUTCOME_UNKNOWN_COPY)
    expect(failureAlert(tree)).toBeUndefined()
    expect(find(tree, (p) => Boolean(p.onSubmit))).toBeDefined()
    expect(grade).toHaveBeenCalledTimes(1)
  })

  it('서버 액션 reject(응답 없음) → 같은 중립 안내 · 예외 원문 비노출', async () => {
    grade.mockRejectedValue(new Error('PRIVATE_SERVER_ERROR'))
    const tree = await submitOnce()
    expect(unknownNotice(tree)).toBeDefined()
    expect(failureAlert(tree)).toBeUndefined()
    expect(text(tree)).not.toContain('PRIVATE_SERVER_ERROR')
  })

  it('서버 거부(outcomeUnknown 없음) → 기존 빨간 채점 실패(한 번 더 제출) · 중립 안내 없음', async () => {
    grade.mockResolvedValue(rejected)
    const tree = await submitOnce()
    expect(failureAlert(tree)).toBeDefined()
    expect(unknownNotice(tree)).toBeUndefined()
  })

  it('outcomeUnknownNotice=false(자기 안내를 두는 호출자) → 플레이어는 안내를 그리지 않는다', async () => {
    grade.mockResolvedValue(unknown)
    const tree = await submitOnce({ outcomeUnknownNotice: false })
    expect(unknownNotice(tree)).toBeUndefined()
    expect(failureAlert(tree)).toBeUndefined()
  })

  it('다음 제출이 성공하면 안내가 사라진다', async () => {
    grade.mockResolvedValueOnce(unknown).mockResolvedValueOnce(success)
    await submitOnce()
    const tree = await submitOnce()
    expect(unknownNotice(tree)).toBeUndefined()
    expect(grade).toHaveBeenCalledTimes(2)
  })
})
