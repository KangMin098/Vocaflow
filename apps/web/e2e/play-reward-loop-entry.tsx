// apps/web/e2e/play-reward-loop-entry.tsx
// UI FIXTURE ONLY: 고정 성장 기록(PlayGrowth)으로 실제 PlayGrowthTree 를 그린다. 계정·DB 쓰기 없음.
import { createRoot } from 'react-dom/client'
import { PlayGrowthTree } from '../src/components/kids/PlayGrowthTree'
import type { PlayGrowth } from '../src/lib/play-content/growth'

const skill = (total: number) => ({ total, today: 2, week: 10 })
// 금화 = 놀이 400 + 낱말 60 + 논 날 25×2 = 510
const growth: PlayGrowth = {
  skills: { listen: skill(100), speak: skill(100), read: skill(100), write: skill(100) },
  words: { known: 60, met: 120, next: 80, previous: 50 },
  listening: { week: 0.8, lastWeek: 0.7 },
  daysThisWeek: 4,
  playDays: 25,
}
const childId = 'e2e-reward-child'
createRoot(document.getElementById('root')!).render(<main className="kids-root kids-world" data-fixture-only="no-db"><PlayGrowthTree growth={growth} childId={childId} levelOrder={3} /></main>)
