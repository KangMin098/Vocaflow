// apps/web/src/app/kids/layout.tsx
import type { Metadata } from 'next'
import '@/components/kids/kids.css'
import '@/components/kids/kids-tablet.css'
import '@/components/kids/kids-guardian.css'
import '@/components/kids/kids-delight.css'
import '@/components/kids/kids-world.css'
import '@/components/kids/kids-course-trail.css'
import '@/components/kids/kids-home-dock.css'
import { KidsUsageSession } from '@/components/kids/KidsUsage'
import { loadKidsAccount } from './_data/profiles'
import { kidsRewardsEnabled, loadKidsRewards } from './_data/rewards-server'

export const metadata: Metadata = { title: 'Kids — 핍의 소리 섬', robots: { index: false, follow: false } }

export default async function KidsLayout({ children }: { children: React.ReactNode }) {
  if (!kidsRewardsEnabled()) return <div className="kids-root">{children}</div>
  const account = await loadKidsAccount()
  if (!account.selectedId) return <div className="kids-root">{children}</div>
  const state = await loadKidsRewards(account.selectedId)
  return <div className="kids-root"><KidsUsageSession key={account.selectedId} childId={account.selectedId} initialBudget={state.available ? state.timeBudget : null}>{children}</KidsUsageSession></div>
}
