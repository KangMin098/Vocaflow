// apps/web/src/components/csat/session/__tests__/paper-drop-manual-failure.test.tsx
import { Children, isValidElement, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReadResult } from '@/lib/csat/reflow/read-paper'
import type { LearnerCatalog } from '@/lib/csat/session/catalog'
import { PaperDrop } from '../PaperDrop'

const state = vi.hoisted(() => ({ phase: undefined as unknown }))
const io = vi.hoisted(() => ({ save: vi.fn(), track: vi.fn() }))
vi.mock('react', async (importOriginal) => ({
  ...await importOriginal<typeof import('react')>(),
  useId: () => 'paper-test',
  useRef: () => ({ current: null }),
  useState: (initial: unknown) => typeof initial === 'boolean'
    ? [false, vi.fn()]
    : [state.phase, (next: unknown) => { state.phase = next }],
}))
vi.mock('@/lib/csat/reflow/read-paper', () => ({ readPaper: vi.fn() }))
vi.mock('@/lib/csat/session/store', () => ({ savePaper: io.save }))
vi.mock('@/lib/analytics/client', () => ({ track: io.track }))

type Props = { children?: ReactNode; onClick?: () => Promise<void>; disabled?: boolean; 'data-testid'?: string; role?: string }
function find(node: ReactNode, matches: (props: Props) => boolean): Props | undefined {
  for (const child of Children.toArray(node)) {
    if (!isValidElement<Props>(child)) continue
    if (matches(child.props)) return child.props
    const found = find(child.props.children, matches)
    if (found) return found
  }
}

const catalog: LearnerCatalog = { items: [], types: [], exams: { exam: { label: '시험', order: 1 } }, papers: {}, anchored: [] }
const loaded = vi.fn()
const render = () => PaperDrop({ catalog, needed: ['exam'], onLoaded: loaded })
function choose(finish: (examId: string) => Promise<ReadResult>) {
  state.phase = { kind: 'choose', guess: null, finish }
  const click = find(render(), (props) => Boolean(props.onClick))?.onClick
  if (!click) throw new Error('수동 회차 확인 버튼이 없습니다')
  return click
}

beforeEach(() => {
  vi.clearAllMocks()
  io.save.mockResolvedValue(undefined)
  vi.stubGlobal('document', { getElementById: vi.fn(() => ({ value: 'exam' })) })
})
afterEach(() => { vi.unstubAllGlobals() })

describe('문제지 회차 수동 선택의 실패 복구', () => {
  it('추출 마무리가 거절되면 읽는 중을 종료하고 파일을 다시 놓을 수 있다', async () => {
    const finish = vi.fn().mockRejectedValue(new Error('PDF finalization failed'))
    await expect(choose(finish)()).resolves.toBeUndefined()
    expect(finish).toHaveBeenCalledWith('exam')
    expect(state.phase).toEqual({ kind: 'error', message: '파일을 읽지 못했어요. 다른 파일로 다시 놓아 주세요.' })
    expect(find(render(), (props) => props['data-testid'] === 'paper-input')?.disabled).toBe(false)
    expect(find(render(), (props) => props.role === 'status')?.children).toBe('파일을 읽지 못했어요. 다른 파일로 다시 놓아 주세요.')
    expect(loaded).not.toHaveBeenCalled()
    expect(io.track).not.toHaveBeenCalled()
  })

  it('마무리를 기다리는 동안에는 파일 입력을 잠근다', async () => {
    let resolve!: (result: ReadResult) => void
    const pending = choose(() => new Promise<ReadResult>((done) => { resolve = done }))()
    expect(state.phase).toEqual({ kind: 'reading' })
    expect(find(render(), (props) => props['data-testid'] === 'paper-input')?.disabled).toBe(true)
    resolve({ kind: 'error', reason: 'unknown-exam', message: '준비되지 않은 회차' })
    await pending
    expect(state.phase).toEqual({ kind: 'error', message: '준비되지 않은 회차' })
  })

  it('성공한 문제지는 기존 저장과 학습 시작 경로로 한 번 전달한다', async () => {
    const paper = { exam_id: 'exam', sha256: 'synthetic-hash', version: 1, saved_at: '2026-11-06T00:00:00.000Z', items: [] }
    await choose(async () => ({ kind: 'ok', paper, known: false, failed: 0 }))()
    expect(io.save).toHaveBeenCalledTimes(1)
    expect(io.save).toHaveBeenCalledWith(paper)
    expect(loaded).toHaveBeenCalledTimes(1)
    expect(loaded).toHaveBeenCalledWith(paper)
    expect(io.track).toHaveBeenCalledWith({ name: 'csat_paper_read', props: { known: false, items: 0, failed: 0, chosen: true } })
    expect(state.phase).toEqual({ kind: 'idle' })
  })

  it('회차 선택 요소가 없으면 추출을 시작하지 않는다', async () => {
    vi.mocked(document.getElementById).mockReturnValue(null)
    const finish = vi.fn()
    await choose(finish)()
    expect(state.phase).toMatchObject({ kind: 'choose' })
    expect(finish).not.toHaveBeenCalled()
  })
})
