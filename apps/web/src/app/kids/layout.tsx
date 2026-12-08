// apps/web/src/app/kids/layout.tsx
import type { Metadata } from 'next'
import { BRAND_NAME, PLAY_APP_NAME, PLAY_APP_PATH } from '@/lib/brand'
import '@/components/kids/kids.css'
import '@/components/kids/kids-tablet.css'
import '@/components/kids/kids-guardian.css'
import '@/components/kids/kids-delight.css'
import '@/components/kids/kids-world.css'
import '@/components/kids/kids-course-trail.css'
import '@/components/kids/kids-home-dock.css'
import '@/components/kids/play-library.css'
import { KidsUsageSession } from '@/components/kids/KidsUsage'
import { PlayLocalRecordingsProvider } from '@/components/kids/PlayLocalRecordings'
import { loadKidsAccount } from './_data/profiles'
import { kidsRewardsEnabled, loadKidsRewards } from './_data/rewards-server'

export const metadata: Metadata = {
  title: { absolute: `${PLAY_APP_NAME} — 핍의 소리 섬` },
  applicationName: PLAY_APP_NAME,
  manifest: '/everyen-play.webmanifest',
  alternates: { canonical: PLAY_APP_PATH },
  openGraph: { siteName: BRAND_NAME, title: PLAY_APP_NAME },
  twitter: { title: PLAY_APP_NAME },
  robots: { index: false, follow: false },
}

export default async function KidsLayout({ children }: { children: React.ReactNode }) {
  if (!kidsRewardsEnabled()) return <div className="kids-root">{children}</div>
  const account = await loadKidsAccount()
  if (!account.selectedId) return <div className="kids-root">{children}</div>
  const state = await loadKidsRewards(account.selectedId)
  return <div className="kids-root"><PlayLocalRecordingsProvider key={account.selectedId} childId={account.selectedId}><KidsUsageSession key={account.selectedId} childId={account.selectedId} initialBudget={state.available ? state.timeBudget : null}>{children}</KidsUsageSession></PlayLocalRecordingsProvider></div>
}
