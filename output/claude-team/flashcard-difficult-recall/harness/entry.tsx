// output/claude-team/flashcard-difficult-recall/harness/entry.tsx
// 실제 CompletionState → DifficultWordRecall 하네스. 결과 객체 교체(같은 단어 / 다른 단어)를 버튼으로 일으킨다.
import { useState } from 'react'
import { createRoot } from 'react-dom/client'

import { CompletionState } from '@/components/flashcard/CompletionState'
import type { SessionStats } from '@/types/flashcard'

function word(id: string, text: string, meaning: string): SessionStats['difficultWords'][number]['word'] {
  return {
    id, text, meaning, pronunciation: '', pos: 'n.', exampleSentence: '', exampleSentenceWithBlank: '',
    textId: 't', textTitle: 'Controlled', textChapter: '',
    srs: { easinessFactor: 2.5, interval: 0, repetitions: 0, nextReviewAt: new Date('2026-11-01T00:00:00Z'), lapses: 0 },
  }
}
function make(words: Array<[string, string, string]>): SessionStats {
  return {
    totalCards: 4, studiedCards: 4, startTime: new Date('2026-11-01T00:00:00Z'), durationSeconds: 180,
    ratingCounts: { again: 2, hard: 1, good: 1, easy: 0 },
    difficultWords: words.map(([id, text, meaning], i) => ({ word: word(id, text, meaning), attemptCount: i + 1 })),
    honestyScore: 0,
  }
}
const A: Array<[string, string, string]> = [['w1', 'resilient', '회복력 있는'], ['w2', 'void', ''], ['w3', 'context', '맥락']]
const B: Array<[string, string, string]> = [['w9', 'ephemeral', '덧없는'], ['w3', 'context', '문맥']]

function App() {
  const [value, setValue] = useState(() => make(A))
  return (
    <div>
      <div style={{ position: 'fixed', bottom: 0, right: 0, opacity: 0.01 }}>
        <button id="h-same" onClick={() => setValue((v) => ({ ...v }))}>same-words-new-object</button>
        <button id="h-rerender" onClick={() => setValue((v) => v)}>unchanged</button>
        <button id="h-other" onClick={() => setValue(make(B))}>other-words</button>
      </div>
      <CompletionState stats={value} backHref="/text/T?mode=read#s3" onRestart={() => { window.__restarts = (window.__restarts ?? 0) + 1 }} />
    </div>
  )
}
declare global { interface Window { __restarts?: number } }
window.__scoreCalls = []
createRoot(document.getElementById('root')!).render(<App />)
