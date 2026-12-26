// @vitest-environment happy-dom
// apps/web/src/components/csat/imprint/__tests__/ImprintBoard.test.tsx
// 각인판(seq 12 A4) — 만나지 않은 칸은 점선(0) · 차례 칸은 뛴다(data-due) · 누르면 한 곳만 빈 한 줄 ·
//   틀린 조각은 돌아오고 원장 why · 맞히면 막대 ③ 이 차고 다음 차례가 3일 뒤로. 한 줄은 채운 유형 하나만 받아 온다.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { DissectionRecord } from '@/lib/csat/dissect'
import { TAKEAWAYS } from '@/lib/csat/takeaway'

const NOW = Date.parse('2026-12-22T09:00:00.000Z')
const DAY = 86_400_000
const iso = (ms: number) => new Date(ms).toISOString()

const h = vi.hoisted(() => ({
  record: null as unknown as DissectionRecord,
  saved: true,
  fetched: [] as string[],
  events: [] as unknown[],
}))

vi.mock('@/lib/analytics/client', () => ({ track: (e: unknown) => h.events.push(e) }))
vi.mock('@/components/csat/home/useCsatRecord', () => ({
  useCsatRecord: () => ({ record: h.record, synced: true, reason: null, dueBefore: 0, now: NOW }),
}))
vi.mock('@/lib/csat/session/store', () => ({
  updateDissectionRecord: async (fn: (r: DissectionRecord) => DissectionRecord) => {
    if (!h.saved) return { record: h.record, saved: false }
    h.record = fn(h.record)
    return { record: h.record, saved: true }
  },
}))

import { ImprintBoard } from '../ImprintBoard'

const BLANK = TAKEAWAYS['R-BLANK']
const base = (): DissectionRecord => ({
  version: 1, seed: 1, onboarded: true, predictions: [], queue: [], completed: [],
  formulas: [
    { tag: 'a', text: BLANK.line, type: 'R-BLANK', sources: ['2026#31'], from: 'theater', cases: { '2026#31': 'cue' } },
    { tag: 'b', text: 'x', type: 'R-ORDER', sources: ['2026#36'], from: 'theater', cases: { '2026#36': 'cue' } },
  ],
  imprint: {
    'R-BLANK': { fills: 0, lastAt: iso(NOW - 2 * DAY), due: iso(NOW - DAY) },
    'R-ORDER': { fills: 0, lastAt: iso(NOW), due: iso(NOW + DAY) },
  },
})

let root: Root
let host: HTMLDivElement
const $ = (sel: string) => host.querySelector(sel) as HTMLElement | null
const flush = async () => {
  for (let i = 0; i < 6; i++) await act(async () => { await Promise.resolve() })
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  h.record = base()
  h.saved = true
  h.fetched = []
  h.events = []
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => { f(0); return 0 })
  vi.stubGlobal('fetch', async (url: string) => {
    h.fetched.push(url)
    if (url === '/api/csat/imprint') return new Response(JSON.stringify({ ok: true, transfer: ['R-BLANK'], recallable: ['R-BLANK', 'R-ORDER'] }))
    const type = new URL(url, 'http://x').searchParams.get('type')
    if (type === 'R-BLANK') return new Response(JSON.stringify({ ok: true, takeaway: { core: BLANK.core, method: BLANK.method, line: BLANK.line, fill: BLANK.fill } }))
    return new Response(JSON.stringify({ ok: false }), { status: 403 })
  })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  await act(async () => root.render(<ImprintBoard />))
  await flush()
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('각인판', () => {
  it('막대 상태 · 점선 · 차례 표시는 기록에서', async () => {
    const board = $('[data-testid="imprint-board"]')!
    expect(board.getAttribute('data-due-count')).toBe('1')
    const blank = $('[data-testid="imprint-cell-R-BLANK"]')!
    expect(blank.getAttribute('data-state')).toBe('2')
    expect(blank.getAttribute('data-due')).toBe('true')
    expect($('[data-testid="imprint-cell-R-ORDER"]')!.getAttribute('data-due')).toBe('false')
    // 만나지 않은 유형은 접혀 있고, 펼치면 26개가 다 나온다
    expect($('[data-testid="imprint-cell-R-GIST"]')).toBeNull()
    expect($('[data-testid="imprint-board-more"]')!.textContent).toContain('24개')
    await act(async () => $('[data-testid="imprint-board-more"]')!.click())
    expect($('[data-testid="imprint-cell-R-GIST"]')!.getAttribute('data-state')).toBe('0')
    expect(host.querySelectorAll('[data-testid^="imprint-cell-"]').length).toBeGreaterThan(20)
    // 한 줄 글자는 홈에 실리지 않는다 — 누르기 전에는 받아 오지도 않는다
    expect(host.textContent).not.toContain(BLANK.core)
    expect(h.fetched).toEqual(['/api/csat/imprint'])
    expect($('[data-testid="imprint-board-go"]')).not.toBeNull()
  })

  it('만나지 않은 칸 · 차례 아닌 칸은 한 줄을 받아 오지 않는다', async () => {
    await act(async () => $('[data-testid="imprint-board-more"]')!.click())
    await act(async () => $('[data-testid="imprint-cell-R-GIST"]')!.click())
    await act(async () => $('[data-testid="imprint-cell-R-ORDER"]')!.click())
    await flush()
    expect(h.fetched.some((u) => u.includes('?type='))).toBe(false)
    expect($('[data-testid="imprint-recall"]')).toBeNull()
    expect($('[data-testid="imprint-board-caption"]')!.textContent).toContain('내일')
  })

  it('누르면 한 곳만 빈 한 줄 · 틀린 조각은 돌아오고 why · 맞히면 막대 ③ 과 다음 차례', async () => {
    await act(async () => $('[data-testid="imprint-cell-R-BLANK"]')!.click())
    await flush()
    expect(h.fetched).toContain('/api/csat/imprint?type=R-BLANK')
    const recall = $('[data-testid="imprint-recall"]')!
    expect(recall.getAttribute('data-form')).toBe('line')
    expect(host.querySelectorAll('[data-testid="imprint-recall-hole"]')).toHaveLength(1)
    expect($('[data-testid="imprint-recall-line"]')!.textContent).not.toContain(BLANK.fill!.holes[0])

    const decoy = BLANK.fill!.decoys[0]
    await act(async () => $(`[data-testid="imprint-pick-${decoy.text}"]`)!.click())
    await flush()
    expect($(`[data-testid="imprint-pick-${decoy.text}"]`)!.getAttribute('data-back')).toBe('true')
    expect($('[data-testid="imprint-board-caption"]')!.textContent).toContain(decoy.why)
    expect(h.record.imprint!['R-BLANK'].fills).toBe(0)

    await act(async () => $(`[data-testid="imprint-pick-${BLANK.fill!.holes[0]}"]`)!.click())
    await flush()
    expect($('[data-testid="imprint-recall"]')!.getAttribute('data-done')).toBe('true')
    expect($('[data-testid="imprint-recall-line"]')!.textContent).toBe(BLANK.line)
    const e = h.record.imprint!['R-BLANK']
    expect(e.fills).toBe(1)
    expect(Date.parse(e.due) - NOW).toBe(3 * DAY)
    const cell = $('[data-testid="imprint-cell-R-BLANK"]')!
    expect(cell.getAttribute('data-state')).toBe('3')
    expect(cell.getAttribute('data-due')).toBe('false')
    expect($('[data-testid="imprint-board"]')!.getAttribute('data-due-count')).toBe('0')
    expect($('[data-testid="imprint-recall-next"]')!.textContent).toContain('3일 뒤')
    expect(h.events).toContainEqual({ name: 'csat_imprint', props: { part: 'board', act: 'recalled', root: 'R1' } })
  })

  it('저장 실패면 막대를 올리지 않는다', async () => {
    await act(async () => $('[data-testid="imprint-cell-R-BLANK"]')!.click())
    await flush()
    h.saved = false
    await act(async () => $(`[data-testid="imprint-pick-${BLANK.fill!.holes[0]}"]`)!.click())
    await flush()
    expect($('[data-testid="imprint-recall"]')!.getAttribute('data-done')).toBe('false')
    expect($('[data-testid="imprint-cell-R-BLANK"]')!.getAttribute('data-state')).toBe('2')
  })
})
