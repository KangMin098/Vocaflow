// apps/web/src/app/(app)/csat/layout.tsx
// Server-rendered scope also supplies CSAT tokens to dialogs portaled into document.body.
// 학습지도 v5 「목표까지」 들어오는 길(S45)은 엔진 스위치(서버 env)에 묶는다 — 여기서 한 번 읽어 레일 · 홈에 내려 준다(기본 꺼짐 → 링크 없음). M2: 화면 v2 스위치(CSAT_MAP_SCREEN_V2=1)도 켜져야 보인다.
import { GoalEntryProvider } from '@/components/csat/home/GoalEntry'
import { isV5 } from '@/lib/csat/map/v5/engine'
import { BundleNavProvider, NavV3Provider } from '@/components/csat/nav/CsatNav'
import { bundlesEnabled } from '@/lib/csat/bundles/load'
import { navV3On } from '@/lib/csat/nav-v3'

export default function CsatLayout({ children }: { children: React.ReactNode }) {
  return <div data-design-scope="csat"><NavV3Provider on={navV3On(process.env.CSAT_NAV_V3)}><BundleNavProvider on={bundlesEnabled()}><GoalEntryProvider on={isV5() && process.env.CSAT_MAP_SCREEN_V2 === '1'}>{children}</GoalEntryProvider></BundleNavProvider></NavV3Provider></div>
}
