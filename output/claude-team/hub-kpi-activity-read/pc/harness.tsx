// output/claude-team/hub-kpi-activity-read/pc/harness.tsx
// T-0409 격리 PC 하네스 — 실제 buildWayfinder + ProductFrame 을 마운트한다. 로그인 · DB · 네트워크 없음.
//   ?state=ok | empty | unavailable
import { createRoot } from 'react-dom/client'
import { ProductFrame } from '@/components/hub/portal/sections'
import { computeReach } from '@/lib/learner/reach-math'
import { forecastMemory } from '@/lib/learner/memory-forecast'
import { buildWayfinder, type WayfinderPast } from '@/lib/learner/wayfinder'

const state = new URLSearchParams(location.search).get('state') ?? 'ok'
const past: WayfinderPast =
  state === 'unavailable'
    ? { activeDays: 0, prevActiveDays: 0, streak: 0, unavailable: true }
    : state === 'empty'
      ? { activeDays: 0, prevActiveDays: 0, streak: 0 }
      : { activeDays: 7, prevActiveDays: 2, streak: 9 }
const model = buildWayfinder({
  blocks: [
    { key: 'review', name: '복습', headline: '기억이 흐려진 11개를 다시 만나요', href: '/flashcard/play', done: true, locked: false },
    { key: 'read', name: '읽기', headline: '오늘의 지문을 읽어요', href: '/library/books', done: false, locked: false },
  ],
  isDiagnosed: true,
  pathname: '/hub',
  reach: computeReach([0, 0, 10, 9, 1, 2, 15, 88, 149, 38, 0, 0], 312, 7),
  forecast: forecastMemory([], new Date('2026-09-05T03:00:00.000Z'), 7),
  past,
  counts: { attention: 11, fresh: 8 },
})
createRoot(document.getElementById('root')!).render(
  <main style={{ maxWidth: 1360, margin: '24px auto', padding: '0 40px' }}>
    <ProductFrame model={model} books={[]} facts={{ books: 312, articles: 250, comics: 106, curatedSets: 55 }} />
  </main>,
)
