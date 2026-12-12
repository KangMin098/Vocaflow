// apps/web/src/components/kids/HubWalletContext.tsx
'use client'
// 성장 허브가 탭 머리에 한 지갑(HubWallet)을 그리고 있는지 알리는 신호.
// true 이면 각 탭은 자기 금화 숫자를 따로 그리지 않고(같은 금액이 두 번 보이지 않게), 금화 연출의 도착점은 허브 지갑(`[data-hub-wallet]`)으로 삼는다.
// 허브 밖(단독 화면·시험)에서는 false — 탭은 예전처럼 자기 금화를 보인다.
import { createContext, useContext, type ReactNode } from 'react'

const HubWalletContext = createContext(false)

export function HubWalletProvider({ shown, children }: { shown: boolean; children: ReactNode }) {
  return <HubWalletContext.Provider value={shown}>{children}</HubWalletContext.Provider>
}

/** 허브 머리 지갑이 보이는 중인가. */
export function useHubWallet(): boolean {
  return useContext(HubWalletContext)
}

/** 허브 머리 지갑 노드를 찾는 선택자(금화 비행 도착점). */
export const HUB_WALLET_SELECTOR = '[data-hub-wallet]'
