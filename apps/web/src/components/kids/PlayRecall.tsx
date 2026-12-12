// apps/web/src/components/kids/PlayRecall.tsx
'use client'
// 놀이 속 「다시 떠올리기」 입구 — 동료 「Remember ___?」·박물관 되살리기·계절 무대 낱말의 첫 응답을
// 다시 만나기와 같은 증거(play_review_receipts)로 남긴다. 판정은 서버가 한다(PlayPort submitRecall).
// 입구가 없거나(비로그인·체험) 저장이 거절되면 null — 놀이는 그대로 이어지고, 화면은 「기록됨」을 주장하지 않는다.
import { createContext, useCallback, useContext, useMemo, useRef, type ReactNode } from 'react'

export type PlayRecallSubmit = (childId: string, word: string, choice: string, shown: number) => Promise<{ correct: boolean }>
/** 첫 응답을 보낸다. 기록되면 서버 판정(true/false), 기록되지 않으면 null. 같은 낱말은 한 화면 세션에 한 번만 보낸다. */
export type PlayRecall = (word: string, choice: string, shown: number) => Promise<boolean | null>

const RecallContext = createContext<PlayRecall | null>(null)

export function PlayRecallProvider({ childId, submit, children }: { childId: string | null | undefined; submit?: PlayRecallSubmit | null; children: ReactNode }) {
  const sent = useRef(new Set<string>())
  const recall = useCallback<PlayRecall>(async (word, choice, shown) => {
    if (!childId || !submit) return null
    const key = word.toLowerCase()
    if (sent.current.has(key)) return null
    sent.current.add(key)
    try { return (await submit(childId, key, choice.toLowerCase(), shown)).correct } catch { return null }
  }, [childId, submit])
  const value = useMemo(() => (childId && submit ? recall : null), [childId, submit, recall])
  return <RecallContext.Provider value={value}>{children}</RecallContext.Provider>
}

/** 「다시 떠올리기」 입구. 입구가 없으면 null(화면은 기록 문구를 숨긴다). */
export function usePlayRecall(): PlayRecall | null {
  return useContext(RecallContext)
}
