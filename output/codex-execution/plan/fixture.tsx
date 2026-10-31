// output/codex-execution/plan/fixture.tsx
// Reused T-0241 fixture; synthetic owner and materials, actual PlanClient.
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { PlanClient } from '@/components/plan/PlanClient'
import type { AvailableMaterials, PlanItem } from '@/lib/learner/plan-actions'

const W = window as unknown as { __init: { items: PlanItem[]; failed: boolean; viewerId: string | null; matsViewer?: string | null } }
const art = (id: string, title: string) => ({ id, title, subtitle: null, slug: null, vLevel: 3, coverUrl: null, coverEmoji: null, source: 'bbc', category: null, chapterCount: 0, bookId: null, chapterIdx: null, feedLabel: null })
const MATS = (viewerId: string | null): AvailableMaterials => ({ viewerId, books: [], articles: [art('a1', 'Article One'), art('a2', 'Article Two'), art('a3', 'Article Three')], wordSets: [], scripts: [art('s1', 'A Private Script One'), art('s2', 'A Private Script Two')] })
const EMPTY: AvailableMaterials = { viewerId: null, books: [], articles: [], wordSets: [], scripts: [] }
const WEEK = ['10/27', '10/28', '10/29', '10/30', '10/31', '11/1', '11/2']
export const ITEM = (id: string, title: string): PlanItem => ({ id, materialType: 'book', materialId: `b-${id}`, modules: ['read'], title, subtitle: null, href: `/library/${id}`, slug: null, vLevel: 3, chapters: [], weekdays: [3], chapterCount: 12, coverUrl: null, coverEmoji: null, source: null })
function App() {
  const [p, setP] = useState(W.__init)
  const [m, setM] = useState<{ mats: AvailableMaterials; failed: boolean }>({ mats: MATS(W.__init.matsViewer !== undefined ? W.__init.matsViewer : W.__init.viewerId), failed: false })
  return (
    <>
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" data-testid="props-same" onClick={() => setP((x) => ({ ...x, items: [ITEM('p9', 'Same Viewer New Props')], failed: false }))}>같은 viewer props 교체</button>
        <button type="button" data-testid="props-failed" onClick={() => setP((x) => ({ ...x, failed: true }))}>같은 viewer 실패 props</button>
        <button type="button" data-testid="props-transient" onClick={() => setP({ items: [], failed: true, viewerId: null })}>일시 인증 실패 props</button>
        <button type="button" data-testid="props-other" onClick={() => setP({ items: [ITEM('q1', 'Viewer B Plan')], failed: false, viewerId: 'user-b' })}>다른 viewer props</button>
        <button type="button" data-testid="props-login-failed" onClick={() => setP({ items: [], failed: true, viewerId: 'user-a' })}>로그인 직후 첫 조회 실패 props</button>
        <button type="button" data-testid="props-mats-failed" onClick={() => setM({ mats: EMPTY, failed: true })}>자료 조회 실패 props</button>
      </div>
      <PlanClient initialItems={p.items} initialFailed={p.failed} viewerId={p.viewerId} materials={m.mats} initialMaterialsFailed={m.failed} todayWeekday={3} weekDates={WEEK} />
    </>
  )
}
document.documentElement.dataset.skin = 'tines'
document.body.setAttribute('data-learner-pc-color', 'tines')
createRoot(document.getElementById('root')!).render(<main id="main-content" style={{ padding: 24 }}><App /></main>)
