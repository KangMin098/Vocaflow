// apps/web/src/app/kids/layout.tsx
import type { Metadata } from 'next'
import { BRAND_NAME, PLAY_APP_NAME, PLAY_APP_PATH } from '@/lib/brand'
import '@fontsource/jua/400.css'
import '@/components/kids/kids.css'
import '@/components/kids/kids-tablet.css'
import '@/components/kids/kids-guardian.css'
import '@/components/kids/kids-delight.css'
import '@/components/kids/kids-world.css'
import '@/components/kids/play-board.css'
import '@/components/kids/kids-course-trail.css'
import '@/components/kids/kids-home-dock.css'
import '@/components/kids/play-library.css'
import '@/components/kids/play-screens.css'
import '@/components/kids/play-landscape.css'
import '@/components/kids/play-motion.css'
import '@/components/kids/play-rotate.css'
import { PlayRotateGate } from '@/components/kids/PlayRotateGate'
import { KidsUsageSession } from '@/components/kids/KidsUsage'
import { PlayLocalRecordingsProvider } from '@/components/kids/PlayLocalRecordings'
import { PlayRecallProvider } from '@/components/kids/PlayRecall'
import { submitPlayRecall } from './_data/review-actions'
import { loadKidsAccount } from './_data/profiles'
import { PlayAccessibilityProvider } from '@/components/kids/PlayAccessibility'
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
  if (!kidsRewardsEnabled()) return <div className="kids-root"><PlayRotateGate /><PlayAccessibilityProvider>{children}</PlayAccessibilityProvider></div>
  const account = await loadKidsAccount()
  if (!account.selectedId) return <div className="kids-root"><PlayRotateGate /><PlayAccessibilityProvider>{children}</PlayAccessibilityProvider></div>
  const state = await loadKidsRewards(account.selectedId)
  return <div className="kids-root"><PlayRotateGate /><PlayAccessibilityProvider><PlayLocalRecordingsProvider key={account.selectedId} childId={account.selectedId}><KidsUsageSession key={account.selectedId} childId={account.selectedId} initialBudget={state.available ? state.timeBudget : null}><PlayRecallProvider childId={account.selectedId} submit={submitPlayRecall}>{children}</PlayRecallProvider></KidsUsageSession></PlayLocalRecordingsProvider></PlayAccessibilityProvider></div>
}
