// output/claude-team/reviewed-choice-evidence-bridge/harness.tsx
// T-0327 격리 PC 하네스 — 실제 DcpPlayer(실제 DcpChoiceItem · MeaningEvidence). 채점 · 원인 기록은 대역, 로그인 · DB · 저장 없음.
// 영수증은 run.mjs 가 T-0323 실제 helper(f0140600b 사본)로 공개 입력에서 만들어 window.__FIXTURE__ 로 넣는다.
import { createRoot } from 'react-dom/client'
import type { DcpGradeOk, DcpItem } from '@/lib/learner/dcp'
import { DcpPlayer } from '@/components/practice/DcpPlayer'

type Fixture = { items: { item: DcpItem; reviewedEvidence: DcpGradeOk['reviewedEvidence'] }[] }
const w = window as unknown as { __FIXTURE__: Fixture; __CALLS__: { grade: unknown[]; cause: number } }
w.__CALLS__ = { grade: [], cause: 0 }
const i = Number(new URLSearchParams(location.search).get('i') ?? 0)
const { item, reviewedEvidence } = w.__FIXTURE__.items[i]!

async function grade(id: string, answer: Record<string, unknown>): Promise<DcpGradeOk> {
  w.__CALLS__.grade.push({ id, answer })
  await new Promise((r) => setTimeout(r, 60))
  return { ok: true, correct: false, attemptId: '99999999-9999-4999-8999-999999999999', answerKey: { answer: 3, explanation_ko: '(하네스 대역 해설)' }, reviewedEvidence }
}

createRoot(document.getElementById('root')!).render(
  <main style={{ maxWidth: 760, margin: '24px auto', padding: '0 16px' }}>
    <DcpPlayer
      items={[item]}
      causeChips={false}
      grade={grade}
      recordCause={async () => {
        w.__CALLS__.cause++
        return { ok: true } as never
      }}
    />
  </main>,
)
