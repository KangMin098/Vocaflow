// output/claude-team/spellforge-missed-meaning-compare/harness/entry.tsx
// 실제 SpellForgeCompletion → MissedWordRow → MissedMeaningRecall 을 대역 세션 권한으로 마운트한다
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { SpellForgeCompletion, type MissedWord } from '@/components/spellforge/SpellForgeCompletion'

declare global { interface Window { __scores: unknown[]; __h: Record<string, (...a: never[]) => void>; __allow: boolean } }
window.__scores = []
window.__allow = true
const LONG = '어려움이나 충격을 겪은 뒤에도 원래 상태로 빠르게 되돌아오는 힘이 있는, 아주 긴 등록 뜻 설명이 줄바꿈되는지 보는 문장'
const A: MissedWord[] = [
  { word: { id: 'w1', text: 'resilient', meaning: LONG }, kind: 'retried', firstError: 'resilent', vaultSearchHref: '/wordvault/browse?q=resilient' },
  { word: { id: 'w2', text: 'cherish', meaning: '소중히 여기다' }, kind: 'skipped' },
  { word: { id: 'w3', text: 'blank', meaning: ' ' }, kind: 'skipped' },
]
const startedAt = new Date(Date.now() - 120000)
let ctl: { setMisses: (m: MissedWord[]) => void; setKey: (k: string) => void; setAvail: (a: boolean) => void; bump: () => void } | null = null
function App() {
  const [misses, setMisses] = useState(A)
  const [key, setKey] = useState('session-a')
  const [avail, setAvail] = useState(true)
  const [, setN] = useState(0)
  ctl = { setMisses, setKey, setAvail, bump: () => setN((n) => n + 1) }
  const session = { key, available: avail, canRetype: (k: string) => window.__allow && k === key }
  return <SpellForgeCompletion totalWords={5} correctCount={3} startedAt={startedAt} backHref="/text/t1?mode=read" viewerId="u-1" missedWords={misses} retypeSession={session} />
}
window.__h = {
  rerenderSame: () => flushSync(() => ctl!.bump()),
  copyMisses: () => flushSync(() => ctl!.setMisses(A.map((m) => ({ ...m, word: { ...m.word } })))),
  reviseFirst: () => flushSync(() => ctl!.setMisses([{ ...A[0], word: { ...A[0].word, meaning: '회복력 있는' } }, A[1], A[2]])),
  newKey: () => flushSync(() => ctl!.setKey('session-b')),
  keyA: () => flushSync(() => ctl!.setKey('session-a')),
  availOff: () => flushSync(() => ctl!.setAvail(false)),
  availOn: () => flushSync(() => ctl!.setAvail(true)),
  revoke: () => { window.__allow = false },
  restore: () => { window.__allow = true; flushSync(() => ctl!.bump()) },
}
createRoot(document.getElementById('root')!).render(<App />)
