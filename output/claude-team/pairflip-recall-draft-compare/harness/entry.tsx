// output/claude-team/pairflip-recall-draft-compare/harness/entry.tsx
// 실제 PairFlipResultsGate → PairFlipResultScreen → PairFlipPairsList 를 대역 원천으로 마운트한다
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { PairFlipResultsGate, type StoredResult } from '@/components/pairflip/PairFlipResultsGate'
import type { StoryAuthChange, StoryAuthSource } from '@/components/library/story/use-story-auth-guard'

window.__saves = []
const listeners = new Set<(c: StoryAuthChange) => void>()
let uid: string | null = 'u-1'
const auth: StoryAuthSource = {
  subscribe(l) { listeners.add(l); return () => listeners.delete(l) },
  currentUserId: () => Promise.resolve(uid),
  testOnlyKnownUserId: () => uid,
}
const LONG_K = '국가와 교회의 분리에 반대하는 정치적 입장을 가리키는 아주 긴 뜻 설명으로 줄바꿈이 되는지 보는 문장'
const mk = (tag: string, words?: Partial<Record<string, [string, string]>>): StoredResult => {
  const w = (id: string, d: [string, string]) => words?.[id] ?? d
  const pr = [
    ['p1', 2, ['apple', '사과']], ['p2', 3, ['cherish', '소중히 여기다']], ['p3', 4, ['antidisestablishmentarianism', LONG_K]], ['p4', 1, ['run', '달리다']],
  ].map(([id, a, d]) => { const [word, meaning] = w(id as string, d as [string, string]); return { pairId: id as string, word, meaning, attempts: a as number, matchedAt: 0, fsrsRating: 3 as const } })
  return { level: 'normal', mode: 'word_meaning', totalPairs: 4, matchedPairs: 4, totalAttempts: 10, score: 900, maxCombo: 2, durationMs: 61000, hintsUsed: 0, pairResults: pr, owner: 'u-1', __tag: tag } as unknown as StoredResult
}
const R1 = mk('r1')
let set: (r: StoredResult) => void = () => {}
let bump: () => void = () => {}
function App() {
  const [r, setR] = useState(R1)
  const [, setN] = useState(0)
  set = setR; bump = () => setN((n) => n + 1)
  return <PairFlipResultsGate stored={r} authSource={auth} />
}
const api = {
  current: R1,
  newResult() { api.current = mk('r2'); flushSync(() => set(api.current)) },
  sameIdChange() { api.current = { ...api.current, pairResults: api.current.pairResults.map((p) => (p.pairId === 'p2' ? { ...p, word: 'treasure', meaning: '아끼다' } : p)) }; flushSync(() => set(api.current)) },
  sameObjectRerender() { flushSync(() => bump()) },
  switchAccount(next: string | null) { uid = next; flushSync(() => listeners.forEach((l) => l({ event: 'SIGNED_IN', userId: next }))) },
  restoreAccount() { uid = 'u-1' },
}
;(window as unknown as { __h: typeof api }).__h = api
createRoot(document.getElementById('root')!).render(<App />)
