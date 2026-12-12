// apps/web/src/app/everyen/play/offline/page.tsx
import type { Metadata } from 'next'
import { PlayOfflineClient } from '@/components/kids/PlayOffline'
import '@/components/kids/kids.css'
import '@/components/kids/kids-tablet.css'
import '@/components/kids/kids-course-trail.css'

export const dynamic = 'force-static'
export const metadata: Metadata = { title: 'everyEn Play — 연결 없이 이어하기', robots: { index: false, follow: false }, manifest: '/everyen-play.webmanifest', other: { 'everyen-play-offline': '1' } }
export default function PlayOfflinePage() { return <PlayOfflineClient /> }
