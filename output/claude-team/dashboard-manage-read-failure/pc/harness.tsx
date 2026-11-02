// output/claude-team/dashboard-manage-read-failure/pc/harness.tsx
// T-0396 격리 PC 하네스 — 실제 ManageSection(+ManageReadRetry)을 마운트한다. router.refresh 만 window 대역. 로그인 · DB 없음.
//   ?state=ok | empty | level | all
import { createRoot } from 'react-dom/client'
import { ManageSection } from '@/components/dashboard/ManageSection'
import type { ManageOverview } from '@/lib/learner/manage-overview'

const w = window as unknown as { __REFRESH__: number }
w.__REFRESH__ = 0
const state = new URLSearchParams(location.search).get('state') ?? 'ok'
const base: ManageOverview = {
  userName: '민지',
  vLevel: 5,
  knownWordCount: 0,
  currentStreak: 0,
  todayWords: 0,
  plan: { itemCount: 2, activityCount: 3, topMaterials: [] },
  latestReport: { week_start: '2026-10-26', total_words: 40, empathetic_note: null },
  readFailed: { level: false, plan: false, report: false },
}
const o: ManageOverview =
  state === 'empty'
    ? { ...base, vLevel: null, plan: null, latestReport: null }
    : state === 'level'
      ? { ...base, vLevel: null, readFailed: { level: true, plan: false, report: false } }
      : state === 'all'
        ? { ...base, vLevel: null, plan: null, latestReport: null, readFailed: { level: true, plan: true, report: true } }
        : base
createRoot(document.getElementById('root')!).render(
  <main style={{ maxWidth: 1180, margin: '24px auto', padding: '0 24px' }}>
    <ManageSection overview={o} />
  </main>,
)
