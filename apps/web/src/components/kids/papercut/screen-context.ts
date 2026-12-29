// apps/web/src/components/kids/papercut/screen-context.ts
// 지금 그리는 종이 화면(PapercutRoot 의 screen) — 활동 안쪽 컴포넌트가 「종이 장면으로 그릴지」를 묻는 곳.
// 스위치 판정은 PapercutRoot 를 두르는 호출부(KidsApp)가 한 번만 한다: 루트 밖(옛 화면·단독 테스트)이면 null → 옛 모습 그대로.
'use client'
import { createContext, useContext } from 'react'

export type PaperScreen = 'home' | 'map' | 'activity' | 'complete'
export const PaperScreenContext = createContext<PaperScreen | null>(null)
/** Cosmetic identity only; scoring and saved progress never read this. */
export const PaperIslandContext = createContext<string | null>(null)

export function usePaperIslandId(): string | null {
  return useContext(PaperIslandContext)
}

export function usePaperScreen(): PaperScreen | null {
  return useContext(PaperScreenContext)
}
