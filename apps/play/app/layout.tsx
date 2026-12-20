// apps/play/app/layout.tsx
// 패드 앱 셸의 바탕: 웹 Play 와 같은 스타일 묶음 + 셸 공급자(설정·로그인·세션).
import type { Metadata, Viewport } from 'next'
import '@/app/globals.css'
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
import { Shell } from '../lib/Shell'

export const metadata: Metadata = { title: 'everyEn Play', robots: { index: false, follow: false } }
export const viewport: Viewport = { width: 'device-width', initialScale: 1, maximumScale: 1, userScalable: false, viewportFit: 'cover', themeColor: '#a5e4e3' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="ko"><head><meta httpEquiv="Content-Security-Policy" content={process.env.PLAY_SHELL_CSP} /></head><body><PlayRotateGate /><Shell>{children}</Shell></body></html>
}
