// apps/web/src/components/kids/PlayHomeView.tsx
'use client'
import { KidsHome } from './KidsApp'
import { bindHome, type PlayHomeData } from '@/lib/play-port/home'
import type { PlayCommands } from '@/lib/play-port/contract'

/** 홈 스냅샷 + 데이터 입구(웹: 서버 액션 · 패드 앱: HTTP) → 같은 Play 홈 화면. */
export function PlayHomeView({ data, port }: { data: PlayHomeData; port: PlayCommands }) {
  return <KidsHome key={data.selectedProfileId ?? 'none'} {...bindHome(data, port)} />
}
