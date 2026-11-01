// output/claude-team/dcp-insert-proposed-context/harness.tsx
// T-0321 격리 PC 하네스 — 실제 DcpPlayer + DcpInsertItem. 채점은 대역(window 제어) · 로그인 · DB · 저장 없음.
//   ?base=1  기준선(편집 전 HEAD DcpItems) 번들에서도 같은 화면을 그린다
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { DcpGradeResult, DcpItem } from '@/lib/learner/dcp'
import { DcpPlayer } from '@/components/practice/DcpPlayer'

type W = {
  __GRADE_CALLS__: { id: string; answer: unknown }[]
  __GRADE_MODE__: 'hold' | 'fail' | 'ok'
  __RELEASE__: (() => void) | null
  __SWAP__: (kind: 'sameId' | 'other' | 'changedText' | 'rerender') => void
  __RENDERS__: number
}
const w = window as unknown as W
w.__GRADE_CALLS__ = []
w.__GRADE_MODE__ = 'hold'
w.__RELEASE__ = null

const LONG =
  'Notwithstanding the extraordinarily_long_unbroken_token_that_should_wrap_without_overflowing_the_card_boundary_at_any_desktop_width, the committee nevertheless reconsidered its earlier, rather hastily formed conclusions about the archive.'
const base = (): DcpItem => ({
  id: 'insert-1',
  type: 'insert',
  paragraphIdx: 0,
  payload: {
    remaining: ['The archive opened in 1921 with only three rooms.', LONG, 'Today it welcomes thousands of visitors every year.'],
    insert_sentence: 'Over the following decades, however, donations steadily filled every shelf and corridor.',
    gap_count: 4,
  },
})

async function grade(id: string, answer: Record<string, unknown>): Promise<DcpGradeResult> {
  w.__GRADE_CALLS__.push({ id, answer })
  if (w.__GRADE_MODE__ === 'fail') {
    await new Promise((r) => setTimeout(r, 50))
    return { ok: false, error: 'harness: grade failed' } as DcpGradeResult
  }
  if (w.__GRADE_MODE__ === 'hold') await new Promise<void>((r) => (w.__RELEASE__ = r))
  return { ok: true, correct: false, attemptId: null, answerKey: { position: 2 } }
}

function App() {
  const [items, setItems] = useState<DcpItem[]>(() => [base()])
  const [, setTick] = useState(0)
  w.__RENDERS__ = (w.__RENDERS__ ?? 0) + 1
  w.__SWAP__ = (kind) => {
    if (kind === 'rerender') return setTick((t) => t + 1)
    setItems((prev) => {
      const cur = prev[0]!
      if (kind === 'sameId') return [{ ...cur, payload: { ...(cur.payload as object) } as DcpItem['payload'] }]
      if (kind === 'other') return [{ ...base(), id: 'insert-2', payload: { remaining: ['Short one.', 'Short two.'], insert_sentence: 'Brand new.', gap_count: 3 } }]
      return [{ ...cur, payload: { ...(cur.payload as object), insert_sentence: 'A different inserted sentence.' } as DcpItem['payload'] }]
    })
  }
  return (
    <main style={{ maxWidth: 720, margin: '24px auto', padding: '0 16px' }}>
      <DcpPlayer items={items} grade={grade} recordCause={async () => ({ ok: true }) as never} />
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
