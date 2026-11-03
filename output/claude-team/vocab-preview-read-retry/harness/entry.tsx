// output/claude-team/vocab-preview-read-retry/harness/entry.tsx
// 실제 VocabSetPreviewModal(실제 Dialog · 실제 읽기 효과)을 연다. 첫 읽기 실패 → 다시 불러오기(실패 한 번 더) → 성공.
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { VocabSetPreviewModal } from '@/components/library/vocab/VocabSetPreviewModal'
import type { PublishedVocabSet } from '@/lib/library/vocab/queries'
const fail = { data: null, error: { message: 'synthetic transient' } }
const row = (word: string, meaning_ko: string) => ({ word, meaning_ko, part_of_speech: 'n', cefr_level: 'A2', korean_learner_note: null })
window.__reads = 0
// 첫 열기: 챕터 감지 실패 / 1차 재시도: 챕터 감지 성공(없음) → 미리보기 실패(느리게) / 2차 재시도: 성공
window.__script = [fail, { data: [], error: null }, { ...fail, delay: 600 }, { data: [], error: null }, { data: [row('harbor', '항구'), row('lantern', '등불'), row('meadow', '초원')], error: null }]
const set = { id: 'set-synthetic', title: '합성 주제 단어장', description: '하네스 전용 합성 세트', category: 'theme', categoryNode: null, additionalCategoryIds: [], cefrLevel: 'A2', coverEmoji: '📘', sortOrder: 1, wordCount: 3, subscriberCount: 0, createdAt: '2026-11-02T00:00:00Z', kind: null, coverImageUrl: null } as unknown as PublishedVocabSet
function App() {
  const [open, setOpen] = useState<PublishedVocabSet | null>(set)
  return <main className="p-6"><button type="button" onClick={() => setOpen(set)}>세트 열기</button><VocabSetPreviewModal set={open} isSubscribed={false} isPending={false} onToggle={() => {}} onClose={() => setOpen(null)} /></main>
}
createRoot(document.getElementById('root')!).render(<App />)
