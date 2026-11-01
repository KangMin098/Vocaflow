// output/claude-team/accepted-product-integration/entry.tsx
// T-0328 묶음 스모크 — 후보 소스의 DcpPlayer · PairFlipResultsGate(PairFlipPairsList) · ClaimPractice 를 ?c= 로 하나씩 마운트한다. 대역만 사용.
import { createRoot } from 'react-dom/client'
import type { DcpGradeResult, DcpItem } from '@/lib/learner/dcp'
import { DcpPlayer } from '@/components/practice/DcpPlayer'
import { PairFlipResultsGate, type StoredResult } from '@/components/pairflip/PairFlipResultsGate'
import type { StoryAuthSource } from '@/components/library/story/use-story-auth-guard'
import { ClaimPractice } from '@/components/knowledge/ClaimPractice'

window.__saves = []
const c = new URLSearchParams(location.search).get('c')
const dcpItems: DcpItem[] = [{
  id: 'insert-1', type: 'insert', paragraphIdx: 0,
  payload: { remaining: ['The archive opened in 1921 with only three rooms.', 'Notwithstanding its size, the committee reconsidered its plans.', 'Today it welcomes thousands of visitors every year.'], insert_sentence: 'Over the following decades, however, donations steadily filled every shelf.', gap_count: 4 },
}]
const grade = async (): Promise<DcpGradeResult> => ({ ok: true, correct: false, attemptId: null, answerKey: { position: 2 } })
const auth: StoryAuthSource = { subscribe: () => () => {}, currentUserId: () => Promise.resolve('u-1'), testOnlyKnownUserId: () => 'u-1' }
const stored = {
  level: 'normal', mode: 'word_meaning', totalPairs: 2, matchedPairs: 2, totalAttempts: 5, score: 900, maxCombo: 2, durationMs: 61000, hintsUsed: 0, owner: 'u-1',
  pairResults: [['p1', 'cherish', '소중히 여기다', 3], ['p2', 'apple', '사과', 2]].map(([pairId, word, meaning, attempts]) => ({ pairId, word, meaning, attempts, matchedAt: 0, fsrsRating: 3 })),
} as unknown as StoredResult

function App() {
  if (c === 'dcp') return <main style={{ maxWidth: 720, margin: '24px auto', padding: '0 16px' }}><DcpPlayer items={dcpItems} grade={grade} recordCause={async () => ({ ok: true }) as never} /></main>
  if (c === 'pairflip') return <PairFlipResultsGate stored={stored} authSource={auth} />
  return (
    <ClaimPractice preview judgement={{ state: 'unconfirmed', n: 2, hits: 1, message: '아직 2번 해 봤어요.' }} pool={[]} initialItemId={null} recommendedItemId={null}
      history={[{ phase: 'practice', claimHit: true, helpLevel: 'independent' }, { phase: 'transfer', claimHit: false, helpLevel: 'independent' }, { phase: 'practice', claimHit: null, helpLevel: 'viewed_first' }]} />
  )
}
createRoot(document.getElementById('root')!).render(<App />)
