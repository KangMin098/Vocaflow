// output/claude-team/dictation-one-missed-retry/harness/entry.tsx
// 실제 DictationResultsClient 전체(실제 인증 guard · 결과 세대 · 계정 봉투)를 대역 기록·인증 위에 마운트한다.
import { createRoot } from 'react-dom/client'
import { DictationResultsClient } from '@/components/dictation/DictationResultsClient'
import { readMissedRetry } from '@/lib/dictation/retry-missed'
declare global { interface Window { __writes: string[]; __nav: string[]; __detail: unknown; __user: string; __failStorage: boolean; __readRetry: typeof readMissedRetry } }
window.__writes = []; window.__nav = []; window.__user = 'actor-a'; window.__failStorage = false
window.__readRetry = readMissedRetry
const realSet = Storage.prototype.setItem
Storage.prototype.setItem = function (k: string, v: string) { if (window.__failStorage) throw new Error('QuotaExceededError'); return realSet.call(this, k, v) }
const base = { hintsUsed: 0, replayCount: 0, targetWords: [], targetHits: [], errorTags: [] }
window.__detail = {
  session: { id: 'session-a', userId: 'actor-a', title: 'Controlled story', sourceKind: 'custom', avgAccuracy: 54, completedItems: 3, totalItems: 3,
    completedAt: '2026-11-02T00:00:00Z', startedAt: '2026-11-02T00:00:00Z', totalHints: 1, durationMs: 95000, longestPerfectWords: 3, textId: null, sharedSetId: null, chapterIdx: null },
  attempts: [
    { ...base, itemIdx: 0, expected: 'The sun rose.', userInput: 'The sun rose.', accuracy: 100, skipped: false, wordResults: [] },
    { ...base, itemIdx: 1, expected: 'She opened the door. Then she waited, quietly.', userInput: 'She open the door then she waited', accuracy: 62, skipped: false,
      wordResults: [{ expected: 'opened', actual: 'open', status: 'misspelled', similarity: 0.8 }, { expected: 'quietly', actual: '', status: 'missing', similarity: 0 }], errorTags: ['inflection'] },
    { ...base, itemIdx: 2, expected: 'Birds sang loudly.', userInput: '', accuracy: 0, skipped: true, wordResults: [] },
  ],
}
createRoot(document.getElementById('root')!).render(<DictationResultsClient />)
