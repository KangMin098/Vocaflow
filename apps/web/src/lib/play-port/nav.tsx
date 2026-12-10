// apps/web/src/lib/play-port/nav.tsx
'use client'
// Play 화면의 이동·새로고침 입구. 웹은 Next 라우터(서버가 화면 데이터를 다시 그림),
// 패드 앱 셸은 PlayNavProvider 로 「스냅샷 다시 받기」·「셸 안 이동」을 꽂는다. 화면은 이 훅만 쓴다.
import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'

export interface PlayNav { refresh: () => void; push: (href: string) => void }
const Nav = createContext<Partial<PlayNav>>({})

export function PlayNavProvider({ value, children }: { value: Partial<PlayNav>; children: ReactNode }) {
  return <Nav.Provider value={value}>{children}</Nav.Provider>
}

export function usePlayNav(): PlayNav {
  const router = useRouter()
  const custom = useContext(Nav)
  return useMemo(() => ({
    refresh: custom.refresh ?? (() => router.refresh()),
    push: custom.push ?? ((href: string) => router.push(href)),
  }), [custom.refresh, custom.push, router])
}
